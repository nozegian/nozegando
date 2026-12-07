/** Data the chat sends to the browser. Everything here comes from the database, never from the model. */

export type ChatTable = {
  id: string;
  name: string;
  minGuests: number;
  maxGuests: number;
  priceCents: number;
  minSpendCents: number;
  includes: string | null;
  available: number;
};

export type NightCard = {
  kind: "night";
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
  genres: string[];
  dressCode: string | null;
  lineup: string | null;
  club: { id: string; name: string; district: string | null; address: string | null };
  tables: ChatTable[];
};

export type ClubCard = {
  kind: "club";
  id: string;
  name: string;
  district: string | null;
  address: string | null;
  genres: string[];
  description: string | null;
  website: string | null;
  instagram: string | null;
};

export type Card = NightCard | ClubCard;

/** One line of the streamed chat response (newline-delimited JSON). */
export type ChatEvent =
  | { type: "text"; text: string }
  | { type: "cards"; cards: Card[] }
  | { type: "searching" }
  | { type: "done" }
  | { type: "error"; code: "auth" | "quota" | "input" | "ai" | "refusal" };

export type ChatTurn = { role: "user" | "assistant"; text: string };

export const CHAT_LIMITS = { turns: 30, chars: 1500 } as const;
