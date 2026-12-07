import { NextResponse, type NextRequest } from "next/server";
import { hasLocale, LOCALE_COOKIE } from "@/i18n/config";
import { negotiateLocale } from "@/i18n/negotiate";
import { refreshSession } from "@/lib/supabase/proxy";

const ONE_YEAR = 60 * 60 * 24 * 365;

/**
 * - Sends page requests without a language prefix to /es, /it or /en.
 * - Remembers the language of the last page visited.
 * - Keeps the Supabase login session fresh.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const firstSegment = pathname.split("/")[1] ?? "";

  if (!hasLocale(firstSegment)) {
    const saved = request.cookies.get(LOCALE_COOKIE)?.value;
    const locale =
      saved && hasLocale(saved) ? saved : negotiateLocale(request.headers.get("accept-language"));
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  const response = await refreshSession(request);
  if (request.cookies.get(LOCALE_COOKIE)?.value !== firstSegment) {
    response.cookies.set(LOCALE_COOKIE, firstSegment, { path: "/", maxAge: ONE_YEAR, sameSite: "lax" });
  }
  return response;
}

export const config = {
  // Skip Next.js internals, API routes and files with an extension (images, icons…).
  matcher: ["/((?!_next|api|.*\\..*).*)"],
};
