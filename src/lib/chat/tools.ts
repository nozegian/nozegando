import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { GENRES } from "@/lib/genres";
import type { Database } from "@/lib/supabase/database.types";
import { dateToMadrid, madridToDate } from "@/lib/time";
import type { Card, ClubCard, NightCard } from "./types";

type Db = SupabaseClient<Database>;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const genre = z.enum(GENRES);

/** The tools Claude may call. All of them read only public data through the visitor's own session. */
export const TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: "search_nights",
    description:
      "Search published club nights in Madrid with their bookable tables (price, capacity, how many are still free). " +
      "A night belongs to the date it starts (a night starting at 00:30 on Sunday counts as Saturday night). " +
      "Use it whenever the user wants to go out on a date. Results contain only real data from the database.",
    eager_input_streaming: true,
    input_schema: {
      type: "object",
      properties: {
        date_from: { type: "string", description: "First night to search, YYYY-MM-DD (Madrid)." },
        date_to: { type: "string", description: "Last night to search, YYYY-MM-DD; at most 14 days after date_from. Omit for one night." },
        guests: { type: "integer", minimum: 1, maximum: 50, description: "Group size, to keep only tables that fit." },
        max_budget_eur: { type: "number", minimum: 0, description: "Maximum the group wants to spend on the table, in euros." },
        genres: { type: "array", items: { type: "string", enum: [...GENRES] }, description: "Wanted music styles." },
        club_name: { type: "string", description: "Part of a club's name, if the user asked for a specific club." },
      },
      required: ["date_from"],
      additionalProperties: false,
    },
  },
  {
    name: "search_clubs",
    description:
      "Search the directory of Madrid clubs (name, area, music, description). Use it when the user asks about clubs " +
      "rather than a date, or when search_nights finds nothing: for a club without published nights the user can " +
      "send a general table request, which a promoter answers with an offer.",
    eager_input_streaming: true,
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string", description: "Part of the club's name." },
        district: { type: "string", description: "Area of Madrid, e.g. Salamanca, Malasaña, Sol." },
        genres: { type: "array", items: { type: "string", enum: [...GENRES] } },
      },
      additionalProperties: false,
    },
  },
  {
    name: "show_options",
    description:
      "Show the user cards for the nights and/or clubs you recommend, with buttons to request a table. " +
      "Call it once per answer with at most 3 ids taken from search results, best first, before you write your reply.",
    eager_input_streaming: true,
    input_schema: {
      type: "object",
      properties: {
        night_ids: { type: "array", items: { type: "string" }, maxItems: 3 },
        club_ids: { type: "array", items: { type: "string" }, maxItems: 3 },
      },
      additionalProperties: false,
    },
  },
];

const SearchNights = z.object({
  date_from: isoDate,
  date_to: isoDate.optional(),
  guests: z.number().int().min(1).max(50).optional(),
  max_budget_eur: z.number().min(0).optional(),
  genres: z.array(genre).max(11).optional(),
  club_name: z.string().max(80).optional(),
});
const SearchClubs = z.object({
  name: z.string().max(80).optional(),
  district: z.string().max(80).optional(),
  genres: z.array(genre).max(11).optional(),
});
const ShowOptions = z.object({
  night_ids: z.array(z.guid()).max(3).optional(),
  club_ids: z.array(z.guid()).max(3).optional(),
});

const NIGHT_FIELDS = `
  id, name, starts_at, ends_at, genres, dress_code, lineup,
  venue:venues!inner(id, name, district, address, status),
  table_types(id, name, min_guests, max_guests, price_cents, min_spend_cents, includes)
`;

function addDays(date: string, days: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Escapes % and _ so the user's text matches literally in ilike. */
const likeText = (value: string) => `%${value.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

function describe(description: unknown, lang: Locale): string | null {
  if (!description || typeof description !== "object") return null;
  const texts = description as Record<string, unknown>;
  const text = texts[lang] ?? texts.es ?? texts.en ?? texts.it;
  return typeof text === "string" && text ? text : null;
}

async function loadNights(supabase: Db, now: number, filter: (q: ReturnType<typeof nightQuery>) => ReturnType<typeof nightQuery>) {
  const { data, error } = await filter(nightQuery(supabase)).gt("ends_at", new Date(now).toISOString()).order("starts_at").limit(25);
  if (error) throw new Error(error.message);
  const nights = await Promise.all(
    (data ?? []).map(async (e): Promise<NightCard> => {
      const tables = await Promise.all(
        e.table_types.map(async (tt) => ({
          id: tt.id,
          name: tt.name,
          minGuests: tt.min_guests,
          maxGuests: tt.max_guests,
          priceCents: tt.price_cents,
          minSpendCents: tt.min_spend_cents,
          includes: tt.includes,
          available: (await supabase.rpc("tables_available", { target: tt.id })).data ?? 0,
        })),
      );
      return {
        kind: "night",
        id: e.id,
        name: e.name,
        startsAt: e.starts_at,
        endsAt: e.ends_at,
        genres: e.genres,
        dressCode: e.dress_code,
        lineup: e.lineup,
        club: { id: e.venue.id, name: e.venue.name, district: e.venue.district, address: e.venue.address },
        tables: tables.sort((a, b) => a.priceCents - b.priceCents),
      };
    }),
  );
  return nights;
}

const nightQuery = (supabase: Db) => supabase.from("events").select(NIGHT_FIELDS).eq("published", true).eq("venue.status", "approved");

async function loadClubs(supabase: Db, lang: Locale, filter: (q: ReturnType<typeof clubQuery>) => ReturnType<typeof clubQuery>) {
  const { data, error } = await filter(clubQuery(supabase)).order("name").limit(20);
  if (error) throw new Error(error.message);
  return (data ?? []).map(
    (v): ClubCard => ({
      kind: "club",
      id: v.id,
      name: v.name,
      district: v.district,
      address: v.address,
      genres: v.genres,
      description: describe(v.description, lang),
      website: v.website,
      instagram: v.instagram,
    }),
  );
}

const clubQuery = (supabase: Db) =>
  supabase.from("venues").select("id, name, district, address, genres, description, website, instagram").eq("status", "approved");

/** A night as Claude sees it: Madrid local times, euros, only what helps it choose. */
function nightForModel(night: NightCard, guests?: number, budgetCents?: number) {
  const fits = night.tables.filter(
    (t) =>
      (guests === undefined || (guests >= t.minGuests && guests <= t.maxGuests)) &&
      (budgetCents === undefined || Math.max(t.priceCents, t.minSpendCents) <= budgetCents),
  );
  const start = dateToMadrid(night.startsAt);
  return {
    night_id: night.id,
    night: night.name,
    club: night.club.name,
    club_id: night.club.id,
    area: night.club.district,
    starts: `${start.date} ${start.time}`,
    ends: dateToMadrid(night.endsAt).time,
    music: night.genres,
    dress_code: night.dressCode,
    lineup: night.lineup,
    tables: fits.map((t) => ({
      table: t.name,
      people: `${t.minGuests}-${t.maxGuests}`,
      price_eur: t.priceCents / 100,
      min_spend_eur: t.minSpendCents ? t.minSpendCents / 100 : undefined,
      includes: t.includes ?? undefined,
      still_free: t.available,
    })),
    other_tables_not_matching_filters: night.tables.length - fits.length,
  };
}

export type ToolContext = { supabase: Db; lang: Locale; now: number };

/** Runs one tool call. Returns the text for Claude and, for show_options, the cards for the user. */
export async function runTool(name: string, input: unknown, ctx: ToolContext): Promise<{ result: string; cards?: Card[]; error?: boolean }> {
  if (name === "search_nights") {
    const parsed = SearchNights.safeParse(input);
    if (!parsed.success) return { result: `Invalid input: ${parsed.error.message}`, error: true };
    const { date_from, guests, max_budget_eur, genres, club_name } = parsed.data;
    const dateTo = parsed.data.date_to && parsed.data.date_to >= date_from ? parsed.data.date_to : date_from;
    if (dateTo > addDays(date_from, 14)) return { result: "Search at most 14 days at a time.", error: true };
    // A night "of" a date starts between noon that day and 08:00 the next morning.
    const from = madridToDate(date_from, "12:00");
    const to = madridToDate(addDays(dateTo, 1), "08:00");
    if (!from || !to) return { result: "Invalid date.", error: true };

    const nights = await loadNights(ctx.supabase, ctx.now, (q) => {
      let query = q.gte("starts_at", from.toISOString()).lt("starts_at", to.toISOString());
      if (genres?.length) query = query.overlaps("genres", genres);
      if (club_name) query = query.ilike("venue.name", likeText(club_name));
      return query;
    });
    const budgetCents = max_budget_eur === undefined ? undefined : Math.round(max_budget_eur * 100);
    const result = nights.slice(0, 10).map((n) => nightForModel(n, guests, budgetCents));
    return {
      result: JSON.stringify(
        result.length
          ? { nights: result }
          : { nights: [], note: "No published nights match. Consider search_clubs and a general table request." },
      ),
    };
  }

  if (name === "search_clubs") {
    const parsed = SearchClubs.safeParse(input);
    if (!parsed.success) return { result: `Invalid input: ${parsed.error.message}`, error: true };
    const { name: clubName, district, genres } = parsed.data;
    const clubs = await loadClubs(ctx.supabase, ctx.lang, (q) => {
      let query = q;
      if (clubName) query = query.ilike("name", likeText(clubName));
      if (district) query = query.ilike("district", likeText(district));
      if (genres?.length) query = query.overlaps("genres", genres);
      return query;
    });
    return {
      result: JSON.stringify({
        clubs: clubs.map((c) => ({
          club_id: c.id,
          club: c.name,
          area: c.district,
          address: c.address,
          music: c.genres,
          about: c.description,
        })),
        note: clubs.length ? undefined : "No clubs match these filters.",
      }),
    };
  }

  if (name === "show_options") {
    const parsed = ShowOptions.safeParse(input);
    if (!parsed.success) return { result: `Invalid input: ${parsed.error.message}`, error: true };
    const nightIds = parsed.data.night_ids ?? [];
    const clubIds = parsed.data.club_ids ?? [];
    const [nights, clubs] = await Promise.all([
      nightIds.length ? loadNights(ctx.supabase, ctx.now, (q) => q.in("id", nightIds)) : [],
      clubIds.length ? loadClubs(ctx.supabase, ctx.lang, (q) => q.in("id", clubIds)) : [],
    ]);
    // Keep the order Claude chose.
    const cards: Card[] = [
      ...nightIds.flatMap((id) => nights.filter((n) => n.id === id)),
      ...clubIds.flatMap((id) => clubs.filter((c) => c.id === id)),
    ];
    const missing = nightIds.length + clubIds.length - cards.length;
    return {
      cards,
      result: missing
        ? `Shown ${cards.length} cards; ${missing} id(s) were not found and were not shown.`
        : `Shown ${cards.length} cards to the user.`,
    };
  }

  return { result: `Unknown tool ${name}`, error: true };
}
