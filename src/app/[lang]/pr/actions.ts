"use server";

import { redirect } from "next/navigation";
import { checkLocale, str } from "@/lib/page";
import { createClient } from "@/lib/supabase/server";

/** Promoter answers a request: confirm, reject or propose another table of the same night. */
export async function respondToRequest(langArg: string, form: FormData) {
  const lang = checkLocale(langArg);
  const action = str(form, "action");
  if (!["confirm", "reject", "propose"].includes(action)) redirect(`/${lang}/pr`);

  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_to_booking", {
    request_id: str(form, "request_id"),
    action,
    alternative: action === "propose" ? str(form, "alternative") || undefined : undefined,
    message: str(form, "message") || undefined,
  });
  if (error) {
    console.error("respond_to_booking failed", error.message);
    redirect(`/${lang}/pr?error=1`);
  }
  redirect(`/${lang}/pr?done=1`);
}
