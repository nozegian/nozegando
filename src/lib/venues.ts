import "server-only";
import { notFound } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID.test(value);

/** The venue if the current user owns it; otherwise a 404. */
export async function getOwnedVenue(supabase: SupabaseClient<Database>, userId: string, venueId: string) {
  if (!isUuid(venueId)) notFound();
  const { data: venue } = await supabase.from("venues").select("*").eq("id", venueId).maybeSingle();
  if (!venue || venue.owner_id !== userId) notFound();
  return venue;
}

/** The night if it belongs to the venue the current user owns; otherwise a 404. */
export async function getOwnedEvent(
  supabase: SupabaseClient<Database>,
  userId: string,
  venueId: string,
  eventId: string,
) {
  const venue = await getOwnedVenue(supabase, userId, venueId);
  if (!isUuid(eventId)) notFound();
  const { data: event } = await supabase
    .from("events")
    .select("*")
    .eq("id", eventId)
    .eq("venue_id", venue.id)
    .maybeSingle();
  if (!event) notFound();
  return { venue, event };
}
