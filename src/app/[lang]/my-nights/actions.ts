"use server";

import { redirect } from "next/navigation";
import { checkLocale, str } from "@/lib/page";
import { createClient } from "@/lib/supabase/server";

/** The user accepts a proposal or cancels: a table request ("booking") or a general request ("inquiry"). */
export async function updateMyRequest(langArg: string, form: FormData) {
  const lang = checkLocale(langArg);
  const kind = str(form, "kind");
  const action = str(form, "action");
  const id = str(form, "id");
  if ((kind !== "booking" && kind !== "inquiry") || (action !== "accept" && action !== "cancel")) {
    redirect(`/${lang}/my-nights`);
  }

  const supabase = await createClient();
  const { error } =
    kind === "booking"
      ? await supabase.rpc("update_my_booking", { request_id: id, action })
      : await supabase.rpc("update_my_inquiry", { inquiry_id: id, action });
  if (error) {
    console.error("update my request failed", error.message);
    redirect(`/${lang}/my-nights?error=1`);
  }
  redirect(`/${lang}/my-nights?done=1`);
}
