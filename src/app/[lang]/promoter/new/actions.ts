"use server";

import { redirect } from "next/navigation";
import { checkLocale, str } from "@/lib/page";
import { createClient } from "@/lib/supabase/server";

export async function createPromoter(langArg: string, form: FormData) {
  const lang = checkLocale(langArg);
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/${lang}/login`);

  const displayName = str(form, "display_name");
  if (!displayName) redirect(`/${lang}/promoter/new?error=name`);

  const { error } = await supabase.from("promoters").insert({
    profile_id: auth.user.id,
    display_name: displayName,
    phone: str(form, "phone") || null,
  });

  if (error) {
    console.error("promoter insert failed", error.message);
    redirect(`/${lang}/promoter/new?error=save`);
  }
  redirect(`/${lang}/account?promoter=sent`);
}
