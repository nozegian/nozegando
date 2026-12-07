"use server";

import { redirect } from "next/navigation";
import { eurosToCents } from "@/lib/money";
import { checkLocale, str } from "@/lib/page";
import { createClient } from "@/lib/supabase/server";

/** Promoter answers a request: confirm, reject or propose another table of the same night. */
export async function respondToRequest(langArg: string, from: "pr" | "admin", form: FormData) {
  const lang = checkLocale(langArg);
  const back = `/${lang}/${from === "admin" ? "admin" : "pr"}`;
  const action = str(form, "action");
  if (!["confirm", "reject", "propose"].includes(action)) redirect(back);

  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_to_booking", {
    request_id: str(form, "request_id"),
    action,
    alternative: action === "propose" ? str(form, "alternative") || undefined : undefined,
    message: str(form, "message") || undefined,
  });
  if (error) {
    console.error("respond_to_booking failed", error.message);
    redirect(`${back}?error=1`);
  }
  redirect(`${back}?done=1`);
}

/** Promoter (or admin) answers a general table request: an offer, or "not available". */
export async function respondToInquiry(langArg: string, from: "pr" | "admin", form: FormData) {
  const lang = checkLocale(langArg);
  const back = `/${lang}/${from === "admin" ? "admin" : "pr"}`;
  const action = str(form, "action");
  if (action !== "offer" && action !== "reject") redirect(back);

  const price = action === "offer" && str(form, "price") ? eurosToCents(str(form, "price")) : null;
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_to_inquiry", {
    inquiry_id: str(form, "inquiry_id"),
    action,
    message: str(form, "message") || undefined,
    price_cents: price ?? undefined,
  });
  if (error) {
    console.error("respond_to_inquiry failed", error.message);
    redirect(`${back}?error=1#inquiries`);
  }
  redirect(`${back}?done=1#inquiries`);
}
