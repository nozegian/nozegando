"use server";

import { redirect } from "next/navigation";
import { checkLocale, str } from "@/lib/page";
import { createClient } from "@/lib/supabase/server";

/** Approve or reject a venue or promoter. The database only lets admins change the status. */
export async function setApproval(langArg: string, form: FormData) {
  const lang = checkLocale(langArg);
  const kind = str(form, "kind");
  const id = str(form, "id");
  const decision = str(form, "decision");
  if ((kind !== "venues" && kind !== "promoters") || (decision !== "approved" && decision !== "rejected")) {
    redirect(`/${lang}/admin`);
  }

  const supabase = await createClient();
  const { error } = await supabase.from(kind).update({ status: decision }).eq("id", id);
  if (error) console.error("approval failed", error.message);
  redirect(`/${lang}/admin?done=1`);
}
