import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { locales } from "@/i18n/config";
import { contextMessage, SYSTEM_PROMPT } from "@/lib/chat/prompt";
import { runTool, TOOLS } from "@/lib/chat/tools";
import { CHAT_LIMITS, type ChatEvent } from "@/lib/chat/types";
import { createClient } from "@/lib/supabase/server";
import { requestTime } from "@/lib/time";

export const maxDuration = 120;

const MODEL = "claude-opus-5-5";
/** Search → show → answer needs 3 turns; the cap stops a loop that keeps calling tools. */
const MAX_TURNS = 6;

const Body = z.object({
  lang: z.enum(locales),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().trim().min(1).max(CHAT_LIMITS.chars * 4) }))
    .min(1)
    .max(CHAT_LIMITS.turns),
});

const line = (event: ChatEvent) => JSON.stringify(event) + "\n";
const reply = (event: ChatEvent, status: number) =>
  new Response(line(event), { status, headers: { "content-type": "application/x-ndjson; charset=utf-8" } });

export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  const last = parsed.success ? parsed.data.messages.at(-1) : undefined;
  if (!parsed.success || last?.role !== "user" || last.text.length > CHAT_LIMITS.chars) {
    return reply({ type: "error", code: "input" }, 400);
  }
  const { lang, messages: turns } = parsed.data;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return reply({ type: "error", code: "auth" }, 401);
  const { data: allowed } = await supabase.rpc("consume_chat_quota");
  if (!allowed) return reply({ type: "error", code: "quota" }, 429);

  const now = await requestTime();
  // Earlier turns go back as plain text: only this turn's tool calls and thinking are replayed.
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    ...turns.map((turn) => ({ role: turn.role, content: turn.text })),
    { role: "system", content: contextMessage(lang, now) },
  ];
  const client = new Anthropic();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      const send = (event: ChatEvent) => controller.enqueue(encoder.encode(line(event)));
      try {
        for (let turn = 0; turn < MAX_TURNS; turn++) {
          const response = client.beta.messages.stream(
            {
              model: MODEL,
              max_tokens: 16000,
              betas: ["server-side-fallback-2026-07-01"],
              fallbacks: "default",
              output_config: { effort: "low" },
              cache_control: { type: "ephemeral" },
              system: SYSTEM_PROMPT,
              tools: TOOLS,
              messages,
            },
            { signal: request.signal },
          );
          response.on("text", (text) => send({ type: "text", text }));
          const message = await response.finalMessage();

          if (message.stop_reason === "refusal") {
            send({ type: "error", code: "refusal" });
            break;
          }
          const calls = message.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
          // A tool input cut off by max_tokens may still parse: never run it.
          if (calls.length === 0 || message.stop_reason === "max_tokens") break;

          send({ type: "searching" });
          messages.push({ role: "assistant", content: message.content });
          const results = await Promise.all(
            calls.map(async (call): Promise<Anthropic.Beta.BetaToolResultBlockParam> => {
              try {
                const outcome = await runTool(call.name, call.input, { supabase, lang, now });
                if (outcome.cards?.length) send({ type: "cards", cards: outcome.cards });
                return { type: "tool_result", tool_use_id: call.id, content: outcome.result, is_error: outcome.error };
              } catch (error) {
                console.error("chat tool failed", call.name, error);
                return { type: "tool_result", tool_use_id: call.id, content: "The search failed. Tell the user to try again.", is_error: true };
              }
            }),
          );
          messages.push({ role: "user", content: results });
        }
        send({ type: "done" });
      } catch (error) {
        if (!request.signal.aborted) {
          if (error instanceof Anthropic.APIError) console.error("claude api error", error.status, error.message);
          else console.error("chat failed", error);
          send({ type: "error", code: "ai" });
        }
      } finally {
        try {
          controller.close();
        } catch {
          // The browser already went away.
        }
      }
    },
  });

  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
