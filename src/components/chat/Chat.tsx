"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { buttonClass, inputClass, Notice, secondaryButtonClass } from "@/components/ui";
import { CHAT_LIMITS, type Card, type ChatEvent, type ChatTurn } from "@/lib/chat/types";
import { ClubCardView, NightCardView, type CardTexts, type Contact } from "./Cards";

type Entry = { role: "user" | "assistant"; text: string; cards: Card[] };
type ErrorCode = Extract<ChatEvent, { type: "error" }>["code"] | "network";

/** What Claude should remember of an earlier answer: its text plus which cards it showed. */
function historyText(entry: Entry) {
  if (entry.role === "user" || entry.cards.length === 0) return entry.text;
  const shown = entry.cards
    .map((c) => (c.kind === "night" ? `night "${c.name}" at ${c.club.name} (night_id ${c.id})` : `club ${c.name} (club_id ${c.id})`))
    .join("; ");
  return `${entry.text}\n[Cards shown: ${shown}]`.trim();
}

/** Light clean-up of the model's text: we show plain text, so drop markdown emphasis markers. */
const plain = (text: string) => text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/^#+\s*/gm, "");

export function Chat({ lang, t, contact, today }: { lang: string; t: CardTexts; contact: Contact; today: string }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<"idle" | "writing" | "searching">("idle");
  const [error, setError] = useState<ErrorCode | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const c = t.chat;

  const updateLast = (change: (entry: Entry) => Entry) =>
    setEntries((list) => [...list.slice(0, -1), change(list[list.length - 1])]);

  async function send(text: string) {
    const message = text.trim().slice(0, CHAT_LIMITS.chars);
    if (!message || status !== "idle") return;
    const history: ChatTurn[] = [...entries, { role: "user" as const, text: message, cards: [] }]
      .map((e) => ({ role: e.role, text: historyText(e) }))
      .filter((turn) => turn.text)
      .slice(-CHAT_LIMITS.turns);
    while (history.length && history[0].role !== "user") history.shift();

    setEntries((list) => [...list, { role: "user", text: message, cards: [] }, { role: "assistant", text: "", cards: [] }]);
    setInput("");
    setError(null);
    setStatus("writing");
    requestAnimationFrame(() => bottom.current?.scrollIntoView({ behavior: "smooth" }));

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lang, messages: history }),
      });
      if (!response.body) throw new Error("no body");
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as ChatEvent;
          if (event.type === "text") {
            setStatus("writing");
            updateLast((e) => ({ ...e, text: e.text + event.text }));
          } else if (event.type === "cards") {
            updateLast((e) => ({ ...e, cards: [...e.cards, ...event.cards] }));
          } else if (event.type === "searching") {
            setStatus("searching");
          } else if (event.type === "error") {
            setError(event.code);
          }
        }
      }
    } catch {
      setError("network");
    } finally {
      setStatus("idle");
      // An answer that produced nothing is removed so it isn't sent back as history.
      setEntries((list) => {
        const last = list[list.length - 1];
        return last && last.role === "assistant" && !last.text && last.cards.length === 0 ? list.slice(0, -1) : list;
      });
    }
  }

  const busy = status !== "idle";
  return (
    <div className="flex flex-1 flex-col gap-4">
      {entries.length === 0 && (
        <div className="space-y-4">
          <p className="text-muted">{c.intro}</p>
          <div className="flex flex-wrap gap-2">
            {c.examples.map((example) => (
              <button key={example} type="button" onClick={() => send(example)} className={`${secondaryButtonClass} text-sm`}>
                {example}
              </button>
            ))}
          </div>
        </div>
      )}

      <ol className="space-y-4" aria-live="polite">
        {entries.map((entry, i) => (
          <li key={i} className={entry.role === "user" ? "flex justify-end" : "space-y-3"}>
            {entry.role === "user" ? (
              <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-accent px-4 py-2.5 text-night">{entry.text}</p>
            ) : (
              <>
                {entry.cards.map((card) =>
                  card.kind === "night" ? (
                    <NightCardView key={card.id} night={card} contact={contact} lang={lang} t={t} />
                  ) : (
                    <ClubCardView key={card.id} club={card} contact={contact} today={today} lang={lang} t={t} />
                  ),
                )}
                {entry.text && <p className="whitespace-pre-wrap leading-relaxed">{plain(entry.text)}</p>}
              </>
            )}
          </li>
        ))}
      </ol>

      {busy && <p className="animate-pulse text-sm text-muted">{status === "searching" ? c.searching : c.writing}</p>}
      {error && (
        <Notice tone="error">
          {error === "auth" ? <Link href={`/${lang}/login?next=/${lang}/chat`} className="underline">{c.errors.auth}</Link> : c.errors[error]}
        </Notice>
      )}
      <div ref={bottom} />

      <form
        onSubmit={(event) => {
          event.preventDefault();
          send(input);
        }}
        className="sticky bottom-0 -mx-5 mt-auto flex gap-2 border-t border-line bg-night px-5 py-3"
      >
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          maxLength={CHAT_LIMITS.chars}
          placeholder={c.placeholder}
          aria-label={c.placeholder}
          className={inputClass}
        />
        <button type="submit" disabled={busy || !input.trim()} className={`${buttonClass} shrink-0`}>
          {c.send}
        </button>
      </form>
      {entries.length > 0 && !busy && (
        <button type="button" onClick={() => { setEntries([]); setError(null); }} className="self-center text-sm text-muted underline">
          {c.newChat}
        </button>
      )}
    </div>
  );
}
