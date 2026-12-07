"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { checkLocale, str } from "@/lib/page";
import { safeNextPath } from "@/lib/paths";
import { createClient } from "@/lib/supabase/server";

/** Remembers which address the code was sent to, so the user only types the code. */
const EMAIL_COOKIE = "login_email";

function loginPath(lang: string, next: string, extra: string) {
  return `/${lang}/login?next=${encodeURIComponent(next)}&${extra}`;
}

/** Step 1: email a 6-digit code (the email also carries a link, as a fallback). */
export async function sendLoginCode(langArg: string, form: FormData) {
  const lang = checkLocale(langArg);
  const email = str(form, "email").toLowerCase();
  const next = safeNextPath(str(form, "next"), `/${lang}/account`);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect(loginPath(lang, next, "error=email"));

  const h = await headers();
  const origin = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      // Used by the link in the email ({{ .ConfirmationURL }}); the code works without it.
      emailRedirectTo: `${origin}/${lang}/auth/confirm?next=${encodeURIComponent(next)}`,
      data: { locale: lang },
    },
  });

  if (error) {
    console.error("signInWithOtp failed", error.code, error.message);
    const rateLimited = error.status === 429 || error.code?.startsWith("over_");
    redirect(loginPath(lang, next, `error=${rateLimited ? "rate" : "send"}`));
  }

  (await cookies()).set(EMAIL_COOKIE, email, { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 60 * 60 });
  redirect(loginPath(lang, next, "step=code"));
}

/** Step 2: check the code and open the session on this device. */
export async function verifyLoginCode(langArg: string, form: FormData) {
  const lang = checkLocale(langArg);
  const next = safeNextPath(str(form, "next"), `/${lang}/account`);
  const store = await cookies();
  const email = store.get(EMAIL_COOKIE)?.value;
  const token = str(form, "code").replace(/\D/g, "");

  if (!email) redirect(loginPath(lang, next, "error=expired"));
  if (token.length < 6 || token.length > 10) redirect(loginPath(lang, next, "step=code&error=code"));

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) {
    console.error("verifyOtp failed", error.code, error.message);
    const rateLimited = error.status === 429 || error.code?.startsWith("over_");
    redirect(loginPath(lang, next, `step=code&error=${rateLimited ? "rate" : "code"}`));
  }

  store.delete(EMAIL_COOKIE);
  redirect(next);
}

/** "Use another email": forget the address and start again. */
export async function restartLogin(langArg: string, form: FormData) {
  const lang = checkLocale(langArg);
  const next = safeNextPath(str(form, "next"), `/${lang}/account`);
  (await cookies()).delete(EMAIL_COOKIE);
  redirect(`/${lang}/login?next=${encodeURIComponent(next)}`);
}

export async function signOut(langArg: string) {
  const lang = checkLocale(langArg);
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(`/${lang}`);
}
