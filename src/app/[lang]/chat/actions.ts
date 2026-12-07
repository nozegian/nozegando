"use server";

import { eurosToCents } from "@/lib/money";
import { str } from "@/lib/page";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/venues";

export type RequestResult = { ok: true } | { ok: false; error: "auth" | "age" | "soldout" | "guests" | "date" | "closed" | "save" };

/** The database explains why it refused; map it to a message the user understands. */
function reason(message: string): Exclude<RequestResult, { ok: true }>["error"] {
  if (message.includes("18 or older")) return "age";
  if (message.includes("No tables")) return "soldout";
  if (message.includes("This table is for")) return "guests";
  if (message.includes("90 days")) return "date";
  if (message.includes("not open for bookings") || message.includes("not available")) return "closed";
  return "save";
}

const arrival = (form: FormData) => (/^\d{2}:\d{2}$/.test(str(form, "arrival")) ? str(form, "arrival") : null);
const guests = (form: FormData) => Number.parseInt(str(form, "guests"), 10);

/** A table request for a published night. The database checks age, capacity and availability. */
export async function requestTable(_prev: RequestResult | null, form: FormData): Promise<RequestResult> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "auth" };
  const eventId = str(form, "event_id");
  const tableId = str(form, "table_id");
  if (!isUuid(eventId) || !isUuid(tableId) || !Number.isInteger(guests(form))) return { ok: false, error: "save" };

  const { error } = await supabase.from("booking_requests").insert({
    user_id: auth.user.id,
    event_id: eventId,
    table_type_id: tableId,
    guests: guests(form),
    arrival_time: arrival(form),
    contact_name: str(form, "name").slice(0, 120),
    contact_phone: str(form, "phone").slice(0, 40),
    notes: str(form, "notes").slice(0, 500) || null,
  });
  if (error) {
    console.error("booking request failed", error.message);
    return { ok: false, error: reason(error.message) };
  }
  return { ok: true };
}

/** A general table request for a club on a date; a promoter (or the admin) answers with an offer. */
export async function requestGeneral(_prev: RequestResult | null, form: FormData): Promise<RequestResult> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "auth" };
  const venueId = str(form, "venue_id");
  const date = str(form, "date");
  if (!isUuid(venueId) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: "date" };
  if (!Number.isInteger(guests(form)) || guests(form) < 1 || guests(form) > 50) return { ok: false, error: "guests" };

  const { error } = await supabase.from("table_inquiries").insert({
    user_id: auth.user.id,
    venue_id: venueId,
    night_date: date,
    guests: guests(form),
    budget_cents: str(form, "budget") ? eurosToCents(str(form, "budget")) : null,
    arrival_time: arrival(form),
    contact_name: str(form, "name").slice(0, 120),
    contact_phone: str(form, "phone").slice(0, 40),
    notes: str(form, "notes").slice(0, 500) || null,
  });
  if (error) {
    console.error("general request failed", error.message);
    return { ok: false, error: reason(error.message) };
  }
  return { ok: true };
}
