import { NextResponse, type NextRequest } from "next/server";
import { hasLocale, LOCALE_COOKIE } from "@/i18n/config";
import { negotiateLocale } from "@/i18n/negotiate";

const ONE_YEAR = 60 * 60 * 24 * 365;

/**
 * Sends every page request without a language prefix to /es, /it or /en,
 * and remembers the language of the last page visited.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const firstSegment = pathname.split("/")[1] ?? "";

  if (hasLocale(firstSegment)) {
    if (request.cookies.get(LOCALE_COOKIE)?.value === firstSegment) return;
    const response = NextResponse.next();
    response.cookies.set(LOCALE_COOKIE, firstSegment, { path: "/", maxAge: ONE_YEAR, sameSite: "lax" });
    return response;
  }

  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  const locale =
    saved && hasLocale(saved)
      ? saved
      : negotiateLocale(request.headers.get("accept-language"));

  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Skip Next.js internals, API routes and files with an extension (images, icons…).
  matcher: ["/((?!_next|api|.*\\..*).*)"],
};
