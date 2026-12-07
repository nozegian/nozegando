import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Tables } from "@/lib/supabase/database.types";
import { formatDay } from "@/lib/time";

export type Notification = Pick<
  Tables<"notifications">,
  "id" | "kind" | "status" | "area" | "venue_name" | "night_date" | "guests" | "read_at" | "created_at"
>;

/** The sentence shown under the bell and in push alerts, in the given language. */
export function notificationText(n: Pick<Notification, "kind" | "status" | "venue_name" | "night_date" | "guests">, t: Dictionary, lang: Locale) {
  const messages: Record<string, string> = t.notifications.messages;
  const template = messages[`${n.kind}.${n.status}`] ?? t.notifications.fallback;
  return template
    .replace("{venue}", n.venue_name ?? "—")
    .replace("{date}", n.night_date ? formatDay(n.night_date, lang) : "")
    .replace("{guests}", String(n.guests ?? ""));
}

/** The page where the recipient handles the request. */
export function notificationPath(n: Pick<Notification, "kind" | "area">, lang: Locale) {
  const hash = n.kind === "inquiry" && n.area !== "my-nights" ? "#inquiries" : "";
  return `/${lang}/${n.area}${hash}`;
}
