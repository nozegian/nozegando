"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

/** Marks every notification of the logged-in user as read. */
export async function markAllRead() {
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_notifications_read");
  if (error) console.error("mark_notifications_read failed", error.message);
}

const subscriptionSchema = z.object({
  endpoint: z.string().startsWith("https://").max(2000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

/** Saves this browser's push subscription for the logged-in user. */
export async function savePushSubscription(input: unknown) {
  const parsed = subscriptionSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const { endpoint, keys } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: endpoint,
    p_p256dh: keys.p256dh,
    p_auth: keys.auth,
  });
  if (error) {
    console.error("save_push_subscription failed", error.message);
    return { ok: false };
  }
  return { ok: true };
}

/** Forgets this browser's push subscription. */
export async function deletePushSubscription(endpoint: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_push_subscription", { p_endpoint: String(endpoint) });
  if (error) console.error("delete_push_subscription failed", error.message);
}
