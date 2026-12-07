"use server";

import { redirect } from "next/navigation";
import { isGenre } from "@/lib/genres";
import { eurosToCents } from "@/lib/money";
import { checkLocale, str } from "@/lib/page";
import { createClient } from "@/lib/supabase/server";
import { nightRange } from "@/lib/time";

async function client(lang: string) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect(`/${lang}/login`);
  return supabase;
}

function readNight(form: FormData) {
  const name = str(form, "name");
  const range = nightRange(str(form, "date"), str(form, "start"), str(form, "end"));
  if (!name || !range) return null;
  const photo = str(form, "photo_url");
  return {
    name,
    starts_at: range.startsAt.toISOString(),
    ends_at: range.endsAt.toISOString(),
    genres: form.getAll("genres").map(String).filter(isGenre),
    lineup: str(form, "lineup") || null,
    dress_code: str(form, "dress_code") || null,
    photo_url: /^https:\/\//.test(photo) ? photo : null,
  };
}

export async function createNight(langArg: string, venueId: string, form: FormData) {
  const lang = checkLocale(langArg);
  const night = readNight(form);
  if (!night) redirect(`/${lang}/venues/${venueId}/nights/new?error=required`);

  const supabase = await client(lang);
  const { data, error } = await supabase
    .from("events")
    .insert({ ...night, venue_id: venueId })
    .select("id")
    .single();
  if (error || !data) {
    console.error("night insert failed", error?.message);
    redirect(`/${lang}/venues/${venueId}/nights/new?error=save`);
  }
  redirect(`/${lang}/venues/${venueId}/nights/${data.id}?saved=1`);
}

export async function updateNight(langArg: string, venueId: string, eventId: string, form: FormData) {
  const lang = checkLocale(langArg);
  const back = `/${lang}/venues/${venueId}/nights/${eventId}`;
  const night = readNight(form);
  if (!night) redirect(`${back}?error=required`);

  const supabase = await client(lang);
  const { error } = await supabase.from("events").update(night).eq("id", eventId).eq("venue_id", venueId);
  if (error) {
    console.error("night update failed", error.message);
    redirect(`${back}?error=save`);
  }
  redirect(`${back}?saved=1`);
}

export async function setNightPublished(langArg: string, venueId: string, eventId: string, form: FormData) {
  const lang = checkLocale(langArg);
  const back = `/${lang}/venues/${venueId}/nights/${eventId}`;
  const publish = str(form, "publish") === "1";
  const supabase = await client(lang);

  if (publish) {
    const { count } = await supabase
      .from("table_types")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId);
    if (!count) redirect(`${back}?error=tables`);
  }
  const { error } = await supabase.from("events").update({ published: publish }).eq("id", eventId).eq("venue_id", venueId);
  if (error) redirect(`${back}?error=save`);
  redirect(`${back}?saved=1`);
}

export async function deleteNight(langArg: string, venueId: string, eventId: string) {
  const lang = checkLocale(langArg);
  const supabase = await client(lang);
  const { error } = await supabase.from("events").delete().eq("id", eventId).eq("venue_id", venueId);
  if (error) redirect(`/${lang}/venues/${venueId}/nights/${eventId}?error=save`);
  redirect(`/${lang}/venues/${venueId}?updated=1`);
}

function readTable(form: FormData) {
  const name = str(form, "name");
  const minGuests = Number.parseInt(str(form, "min_guests"), 10);
  const maxGuests = Number.parseInt(str(form, "max_guests"), 10);
  const quantity = Number.parseInt(str(form, "quantity"), 10);
  const price = eurosToCents(str(form, "price"));
  const minSpend = str(form, "min_spend") ? eurosToCents(str(form, "min_spend")) : 0;
  const valid =
    name &&
    Number.isInteger(minGuests) && minGuests > 0 &&
    Number.isInteger(maxGuests) && maxGuests >= minGuests && maxGuests <= 100 &&
    Number.isInteger(quantity) && quantity >= 0 && quantity <= 500 &&
    price !== null && minSpend !== null;
  if (!valid) return null;
  return {
    name,
    min_guests: minGuests,
    max_guests: maxGuests,
    quantity,
    price_cents: price,
    min_spend_cents: minSpend,
    includes: str(form, "includes") || null,
  };
}

export async function addTable(langArg: string, venueId: string, eventId: string, form: FormData) {
  const lang = checkLocale(langArg);
  const back = `/${lang}/venues/${venueId}/nights/${eventId}`;
  const table = readTable(form);
  if (!table) redirect(`${back}?error=table#tables`);

  const supabase = await client(lang);
  const { error } = await supabase.from("table_types").insert({ ...table, event_id: eventId });
  if (error) {
    console.error("table insert failed", error.message);
    redirect(`${back}?error=table#tables`);
  }
  redirect(`${back}?added=1#tables`);
}

export async function updateTable(langArg: string, venueId: string, eventId: string, form: FormData) {
  const lang = checkLocale(langArg);
  const back = `/${lang}/venues/${venueId}/nights/${eventId}`;
  const tableId = str(form, "table_id");
  const supabase = await client(lang);

  if (str(form, "action") === "remove") {
    const { error } = await supabase.from("table_types").delete().eq("id", tableId).eq("event_id", eventId);
    if (error) redirect(`${back}?error=save#tables`);
    redirect(`${back}?saved=1#tables`);
  }

  const table = readTable(form);
  if (!table) redirect(`${back}?error=table#tables`);
  const { error } = await supabase.from("table_types").update(table).eq("id", tableId).eq("event_id", eventId);
  if (error) redirect(`${back}?error=table#tables`);
  redirect(`${back}?saved=1#tables`);
}
