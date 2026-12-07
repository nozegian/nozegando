import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { hasLocale } from "@/i18n/config";
import { safeNextPath } from "@/lib/paths";
import { createClient } from "@/lib/supabase/server";

/** Landing point of the email login link: turns it into a session, then continues. */
export async function GET(request: NextRequest, { params }: RouteContext<"/[lang]/auth/confirm">) {
  const { lang: rawLang } = await params;
  const lang = hasLocale(rawLang) ? rawLang : "es";
  const url = request.nextUrl;
  const next = safeNextPath(url.searchParams.get("next"), `/${lang}/account`);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  const supabase = await createClient();
  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  }

  const target = ok ? next : `/${lang}/login?error=link&next=${encodeURIComponent(next)}`;
  return NextResponse.redirect(new URL(target, url.origin));
}
