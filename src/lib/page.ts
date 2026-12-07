import "server-only";
import { notFound, redirect } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { createClient } from "@/lib/supabase/server";

/** Validates the language segment and loads its texts. */
export async function loadLocale(params: Promise<{ lang: string }>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return { lang, t: await getDictionary(lang) };
}

/** Like loadLocale, but sends visitors who are not logged in to the login page. */
export async function requireUser(params: Promise<{ lang: string }>, nextPath: string) {
  const { lang, t } = await loadLocale(params);
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect(`/${lang}/login?next=${encodeURIComponent(`/${lang}${nextPath}`)}`);
  return { lang, t, supabase, user: data.user };
}

/** For Server Actions: checks the language argument they were bound to. */
export function checkLocale(lang: string): Locale {
  if (!hasLocale(lang)) throw new Error("Unsupported language");
  return lang;
}

export const str = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
