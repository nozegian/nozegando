import "server-only";
import { notFound } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID.test(value);

/**
 * How the current user manages a venue: the club's own account, an admin, or a promoter
 * of a listing that no club has claimed yet (owner_id is null).
 */
export type VenueRole = "owner" | "admin" | "promoter";

/** The venue and the user's role on it, if they may manage it; otherwise a 404. */
export async function getManagedVenue(supabase: SupabaseClient<Database>, userId: string, venueId: string) {
  if (!isUuid(venueId)) notFound();
  const [{ data: venue }, { data: allowed }] = await Promise.all([
    supabase.from("venues").select("*").eq("id", venueId).maybeSingle(),
    supabase.rpc("can_manage_venue", { target: venueId }),
  ]);
  if (!venue || !allowed) notFound();

  let role: VenueRole = "promoter";
  if (venue.owner_id === userId) role = "owner";
  else if ((await supabase.from("profiles").select("is_admin").eq("id", userId).single()).data?.is_admin) role = "admin";
  return { venue, role };
}

/** The night if it belongs to a venue the current user may manage; otherwise a 404. */
export async function getManagedEvent(
  supabase: SupabaseClient<Database>,
  userId: string,
  venueId: string,
  eventId: string,
) {
  const { venue, role } = await getManagedVenue(supabase, userId, venueId);
  if (!isUuid(eventId)) notFound();
  const { data: event } = await supabase
    .from("events")
    .select("*")
    .eq("id", eventId)
    .eq("venue_id", venue.id)
    .maybeSingle();
  if (!event) notFound();
  return { venue, event, role };
}
