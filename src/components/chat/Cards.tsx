"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { requestGeneral, requestTable, type RequestResult } from "@/app/[lang]/chat/actions";
import { buttonClass, Field, inputClass, Notice, secondaryButtonClass } from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries";
import type { ChatTable, ClubCard, NightCard } from "@/lib/chat/types";

export type CardTexts = Pick<Dictionary, "card" | "requestForm" | "genres" | "chat">;
export type Contact = { name: string; phone: string };

const ZONE = "Europe/Madrid";

function euros(cents: number, lang: string) {
  return new Intl.NumberFormat(lang, { style: "currency", currency: "EUR", maximumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
}

function nightWhen(night: NightCard, lang: string) {
  const day = new Intl.DateTimeFormat(lang, { timeZone: ZONE, weekday: "long", day: "numeric", month: "long" }).format(new Date(night.startsAt));
  const time = (iso: string) => new Intl.DateTimeFormat(lang, { timeZone: ZONE, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  return `${day} · ${time(night.startsAt)}–${time(night.endsAt)}`;
}

const genreLabel = (genres: string[], t: CardTexts) =>
  genres.map((g) => (t.genres as Record<string, string>)[g] ?? g).join(" · ");

function Sent({ lang, t }: { lang: string; t: CardTexts }) {
  return (
    <Notice tone="ok">
      {t.requestForm.sent}{" "}
      <Link href={`/${lang}/my-nights`} className="underline">{t.requestForm.seeStatus}</Link>
    </Notice>
  );
}

function ResultError({ state, lang, t }: { state: RequestResult | null; lang: string; t: CardTexts }) {
  if (!state || state.ok) return null;
  if (state.error === "auth") return <Notice tone="error"><Link href={`/${lang}/login`} className="underline">{t.chat.errors.auth}</Link></Notice>;
  return (
    <Notice tone="error">
      {t.requestForm.errors[state.error]}
      {state.error === "age" && <> <Link href={`/${lang}/account`} className="underline">→</Link></>}
    </Notice>
  );
}

function ContactFields({ contact, t }: { contact: Contact; t: CardTexts }) {
  const f = t.requestForm;
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Field label={f.name}>
          <input name="name" required maxLength={120} defaultValue={contact.name} autoComplete="name" className={inputClass} />
        </Field>
        <Field label={f.phone}>
          <input name="phone" required maxLength={40} type="tel" defaultValue={contact.phone} autoComplete="tel" className={inputClass} />
        </Field>
      </div>
      <Field label={f.arrival}>
        <input name="arrival" type="time" className={inputClass} />
      </Field>
      <Field label={f.notes}>
        <input name="notes" maxLength={500} className={inputClass} />
      </Field>
    </>
  );
}

function TableForm({ night, table, contact, onCancel, lang, t }: {
  night: NightCard; table: ChatTable; contact: Contact; onCancel: () => void; lang: string; t: CardTexts;
}) {
  const [state, action, pending] = useActionState(requestTable, null);
  if (state?.ok) return <Sent lang={lang} t={t} />;
  const f = t.requestForm;
  return (
    <form action={action} className="space-y-3 rounded-xl border border-line p-4">
      <p className="font-medium">{table.name} · {euros(table.priceCents, lang)}</p>
      <input type="hidden" name="event_id" value={night.id} />
      <input type="hidden" name="table_id" value={table.id} />
      <Field label={`${f.guests} (${table.minGuests}–${table.maxGuests})`}>
        <input name="guests" type="number" required min={table.minGuests} max={table.maxGuests} defaultValue={table.minGuests} className={inputClass} />
      </Field>
      <ContactFields contact={contact} t={t} />
      <ResultError state={state} lang={lang} t={t} />
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className={buttonClass}>{f.submit}</button>
        <button type="button" onClick={onCancel} className={secondaryButtonClass}>{f.cancel}</button>
      </div>
    </form>
  );
}

export function NightCardView({ night, contact, lang, t }: { night: NightCard; contact: Contact; lang: string; t: CardTexts }) {
  const [open, setOpen] = useState<string | null>(null);
  const c = t.card;
  const table = night.tables.find((tt) => tt.id === open);
  return (
    <article className="space-y-3 rounded-2xl border border-line bg-night-soft p-4">
      <header>
        <p className="text-sm text-muted">{[night.club.name, night.club.district].filter(Boolean).join(" · ")}</p>
        <h3 className="text-lg font-semibold">{night.name}</h3>
        <p className="text-sm first-letter:uppercase">{nightWhen(night, lang)}</p>
        {night.genres.length > 0 && <p className="text-sm text-accent">{genreLabel(night.genres, t)}</p>}
        {night.lineup && <p className="text-sm text-muted">{night.lineup}</p>}
        {night.dressCode && <p className="text-sm text-muted">{c.dressCode}: {night.dressCode}</p>}
      </header>
      {night.tables.length === 0 && <p className="text-sm text-muted">{c.noTables}</p>}
      {!table && night.tables.length > 0 && (
        <ul className="space-y-2">
          {night.tables.map((tt) => (
            <li key={tt.id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2">
              <span className="text-sm">
                <span className="block font-medium">{tt.name} · {euros(tt.priceCents, lang)}</span>
                <span className="block text-muted">
                  {tt.minGuests}–{tt.maxGuests} {c.people}
                  {tt.minSpendCents > 0 && ` · ${c.minSpend} ${euros(tt.minSpendCents, lang)}`}
                  {tt.includes && ` · ${tt.includes}`}
                </span>
                <span className={`block ${tt.available > 0 ? "text-accent" : "text-muted"}`}>
                  {tt.available > 0 ? `${c.free}: ${tt.available}` : c.soldOut}
                </span>
              </span>
              {tt.available > 0 && (
                <button type="button" onClick={() => setOpen(tt.id)} className="shrink-0 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-night">
                  {c.request}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {table && <TableForm night={night} table={table} contact={contact} onCancel={() => setOpen(null)} lang={lang} t={t} />}
    </article>
  );
}

function GeneralForm({ club, contact, today, onCancel, lang, t }: {
  club: ClubCard; contact: Contact; today: string; onCancel: () => void; lang: string; t: CardTexts;
}) {
  const [state, action, pending] = useActionState(requestGeneral, null);
  if (state?.ok) return <Sent lang={lang} t={t} />;
  const f = t.requestForm;
  return (
    <form action={action} className="space-y-3 rounded-xl border border-line p-4">
      <input type="hidden" name="venue_id" value={club.id} />
      <div className="grid grid-cols-2 gap-3">
        <Field label={f.date}>
          <input name="date" type="date" required min={today} defaultValue={today} className={inputClass} />
        </Field>
        <Field label={f.guests}>
          <input name="guests" type="number" required min={1} max={50} defaultValue={4} className={inputClass} />
        </Field>
      </div>
      <Field label={f.budget}>
        <input name="budget" inputMode="decimal" maxLength={8} className={inputClass} />
      </Field>
      <ContactFields contact={contact} t={t} />
      <ResultError state={state} lang={lang} t={t} />
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className={buttonClass}>{f.submit}</button>
        <button type="button" onClick={onCancel} className={secondaryButtonClass}>{f.cancel}</button>
      </div>
    </form>
  );
}

export function ClubCardView({ club, contact, today, lang, t }: { club: ClubCard; contact: Contact; today: string; lang: string; t: CardTexts }) {
  const [open, setOpen] = useState(false);
  const instagram = club.instagram ? `https://instagram.com/${club.instagram}` : null;
  return (
    <article className="space-y-3 rounded-2xl border border-line bg-night-soft p-4">
      <header>
        <h3 className="text-lg font-semibold">{club.name}</h3>
        <p className="text-sm text-muted">{[club.district, club.address].filter(Boolean).join(" · ")}</p>
        {club.genres.length > 0 && <p className="text-sm text-accent">{genreLabel(club.genres, t)}</p>}
        {club.description && <p className="mt-1 text-sm">{club.description}</p>}
        {(club.website || instagram) && (
          <p className="mt-1 flex gap-3 text-sm">
            {club.website && <a href={club.website} target="_blank" rel="noreferrer" className="text-muted underline">Web</a>}
            {instagram && <a href={instagram} target="_blank" rel="noreferrer" className="text-muted underline">Instagram</a>}
          </p>
        )}
      </header>
      {open ? (
        <GeneralForm club={club} contact={contact} today={today} onCancel={() => setOpen(false)} lang={lang} t={t} />
      ) : (
        <div className="space-y-2">
          <p className="text-sm text-muted">{t.card.generalHelp}</p>
          <button type="button" onClick={() => setOpen(true)} className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-night">
            {t.card.requestGeneral}
          </button>
        </div>
      )}
    </article>
  );
}
