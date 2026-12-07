import "server-only";
import { createClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";
import { sendNotification, WebPushError } from "web-push";
import { z } from "zod";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { notificationPath, notificationText } from "@/lib/notifications";
import type { Database } from "@/lib/supabase/database.types";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/config";

/**
 * Called by the database (pg_net, see the notifications migration) for every new
 * notification of a user with push enabled: sends the alert to each of their devices.
 * Authorised by the shared PUSH_WEBHOOK_SECRET, also stored in Supabase Vault.
 */

const bodySchema = z.object({
  notification: z.object({
    id: z.string(),
    kind: z.string(),
    status: z.string(),
    area: z.string(),
    venue_name: z.string().nullable(),
    night_date: z.string().nullable(),
    guests: z.number().nullable(),
  }),
  locale: z.string(),
  subscriptions: z
    .array(z.object({ endpoint: z.string().startsWith("https://"), p256dh: z.string(), auth: z.string() }))
    .max(10),
});

function authorised(request: Request, secret: string) {
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function POST(request: Request) {
  const secret = process.env.PUSH_WEBHOOK_SECRET;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!secret || !privateKey || !publicKey) {
    console.error("push: PUSH_WEBHOOK_SECRET, VAPID_PRIVATE_KEY or NEXT_PUBLIC_VAPID_PUBLIC_KEY is missing");
    return new Response("Not configured", { status: 503 });
  }
  if (!authorised(request, secret)) return new Response("Unauthorized", { status: 401 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response("Bad request", { status: 400 });
  const { notification, locale, subscriptions } = parsed.data;

  const lang = hasLocale(locale) ? locale : "es";
  const t = await getDictionary(lang);
  const payload = JSON.stringify({
    title: "Nozegando",
    body: notificationText(notification, t, lang),
    url: notificationPath({ kind: notification.kind, area: notification.area }, lang),
    tag: notification.id,
  });

  const vapidDetails = {
    subject: process.env.VAPID_SUBJECT ?? "https://nozegando.vercel.app",
    publicKey,
    privateKey,
  };
  const results = await Promise.allSettled(
    subscriptions.map((s) =>
      sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
        vapidDetails,
        TTL: 60 * 60 * 6,
        urgency: "high",
      }),
    ),
  );

  // Devices that no longer accept pushes (app removed, permission revoked) are forgotten.
  const gone = subscriptions
    .filter((_, i) => {
      const r = results[i];
      return r.status === "rejected" && r.reason instanceof WebPushError && [404, 410].includes(r.reason.statusCode);
    })
    .map((s) => s.endpoint);
  if (gone.length) {
    const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false },
    });
    const { error } = await supabase.rpc("remove_push_subscriptions", { endpoints: gone, secret });
    if (error) console.error("push: remove_push_subscriptions failed", error.message);
  }

  results.forEach((r) => {
    if (r.status === "rejected" && !(r.reason instanceof WebPushError && [404, 410].includes(r.reason.statusCode))) {
      console.error("push: send failed", r.reason instanceof WebPushError ? r.reason.statusCode : r.reason);
    }
  });
  const sent = results.filter((r) => r.status === "fulfilled").length;
  return Response.json({ sent, removed: gone.length });
}
