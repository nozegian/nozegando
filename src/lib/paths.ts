/** Returns `next` only if it is a path on this site, otherwise the fallback (prevents open redirects). */
export function safeNextPath(next: string | null | undefined, fallback: string) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}
