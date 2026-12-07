"use server";

import { redirect } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { isAdult } from "@/lib/age";
import { checkLocale, str } from "@/lib/page";
import { createClient } from "@/lib/supabase/server";

export async function updateProfile(langArg: string, form: FormData) {
  const lang = checkLocale(langArg);
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/${lang}/login`);

  const birthDate = str(form, "birth_date");
  if (birthDate && !isAdult(birthDate)) redirect(`/${lang}/account?error=age`);

  const locale = str(form, "locale");
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: str(form, "full_name") || null,
      phone: str(form, "phone") || null,
      birth_date: birthDate || null,
      locale: hasLocale(locale) ? locale : lang,
    })
    .eq("id", auth.user.id);

  if (error) {
    console.error("profile update failed", error.message);
    redirect(`/${lang}/account?error=save`);
  }
  redirect(`/${lang}/account?saved=1`);
}
