import { io } from "next/cache";

/** All nights happen in Madrid: dates and times are entered and shown in this zone. */
export const VENUE_TIME_ZONE = "Europe/Madrid";

const pad = (n: number) => String(n).padStart(2, "0");

/** Madrid wall-clock parts of an instant. */
function madridParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: VENUE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") };
}

/** "2026-12-12" + "23:30" in Madrid time → Date (UTC instant). Returns null for invalid input. */
export function madridToDate(date: string, time: string): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) return null;
  const [y, mo, da, h, mi] = [d[1], d[2], d[3], t[1], t[2]].map(Number);
  const wanted = Date.UTC(y, mo - 1, da, h, mi);
  // Guess the instant as if Madrid were UTC, then correct by the real offset (twice, for DST edges).
  let instant = wanted;
  for (let i = 0; i < 2; i++) {
    const p = madridParts(new Date(instant));
    const shown = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    instant += wanted - shown;
  }
  return new Date(instant);
}

/** Date (UTC instant) → { date: "YYYY-MM-DD", time: "HH:mm" } in Madrid time, for form fields. */
export function dateToMadrid(iso: string) {
  const p = madridParts(new Date(iso));
  return { date: `${p.year}-${pad(p.month)}-${pad(p.day)}`, time: `${pad(p.hour)}:${pad(p.minute)}` };
}

/**
 * Start and end of a night from a date and two times. A closing time at or before
 * the opening time means the night ends the next day (e.g. 23:30 → 06:00).
 */
export function nightRange(date: string, start: string, end: string) {
  const startsAt = madridToDate(date, start);
  const endsSameDay = madridToDate(date, end);
  if (!startsAt || !endsSameDay) return null;
  const endsAt = endsSameDay <= startsAt ? madridToDate(nextDay(date), end) : endsSameDay;
  return endsAt ? { startsAt, endsAt } : null;
}

function nextDay(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
}

/** e.g. "sáb 12 dic, 23:30" in the page language, Madrid time. */
export function formatNight(iso: string, lang: string) {
  return new Intl.DateTimeFormat(lang, {
    timeZone: VENUE_TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatTime(iso: string, lang: string) {
  return new Intl.DateTimeFormat(lang, { timeZone: VENUE_TIME_ZONE, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

/**
 * The current time, read at request time. `io()` tells Next.js that what follows
 * depends on the moment of the request, so it is never frozen into a prerender.
 */
export async function requestTime() {
  await io();
  return Date.now();
}

/** Splits nights into those not yet over (soonest first) and past ones (latest first). */
export function splitByNow<T extends { ends_at: string }>(nights: T[], now: number) {
  return {
    upcoming: nights.filter((n) => Date.parse(n.ends_at) > now),
    past: nights.filter((n) => Date.parse(n.ends_at) <= now).reverse(),
  };
}

/** "2026-12-12" (a Madrid calendar date) → e.g. "sáb 12 dic" in the page language. */
export function formatDay(date: string, lang: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(lang, { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

/** Today's date in Madrid as "YYYY-MM-DD". */
export function madridToday(now: number) {
  return dateToMadrid(new Date(now).toISOString()).date;
}
