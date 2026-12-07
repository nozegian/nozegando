"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { checkLocale, str } from "@/lib/page";
import { safeNextPath } from "@/lib/paths";
import { createClient } from "@/lib/supabase/server";

export async function sendLoginLink(langArg: string, form: FormData) {
  const lang = checkLocale(langArg);
  const email = str(form, "email").toLowerCase();
  const next = safeNextPath(str(form, "next"), `/${lang}/account`);
  const back = `/${lang}/login?next=${encodeURIComponent(next)}`;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect(`${back}&error=email`);

  const h = await headers();
  const origin = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${origin}/${lang}/auth/confirm?next=${encodeURIComponent(next)}`,
      data: { locale: lang },
    },
  });

  if (error) {
    console.error("signInWithOtp failed", error.code, error.message);
    const rateLimited = error.status === 429 || error.code?.startsWith("over_");
    redirect(`${back}&error=${rateLimited ? "rate" : "send"}`);
  }
  redirect(`${back}&sent=1`);
}

export async function signOut(langArg: string) {
  const lang = checkLocale(langArg);
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(`/${lang}`);
}
