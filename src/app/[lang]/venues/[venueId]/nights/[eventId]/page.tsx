import Link from "next/link";
import { Suspense } from "react";
import { NightForm } from "@/components/NightForm";
import { PageFrame, PageLoading } from "@/components/PageFrame";
import { buttonClass, Field, inputClass, Notice, PageShell, secondaryButtonClass } from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatEuros } from "@/lib/money";
import { requireUser } from "@/lib/page";
import type { Tables } from "@/lib/supabase/database.types";
import { getManagedEvent } from "@/lib/venues";
import { addTable, deleteNight, setNightPublished, updateNight, updateTable } from "../actions";

const euros = (cents: number) => (cents / 100).toString();

function TableFields({ t, table }: { t: Dictionary; table?: Tables<"table_types"> }) {
  const f = t.tables;
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="col-span-2">
        <Field label={f.name}>
          <input name="name" required maxLength={60} placeholder={f.namePlaceholder} defaultValue={table?.name} className={inputClass} />
        </Field>
      </div>
      <Field label={f.minGuests}>
        <input name="min_guests" type="number" min={1} max={100} required defaultValue={table?.min_guests ?? 2} className={inputClass} />
      </Field>
      <Field label={f.maxGuests}>
        <input name="max_guests" type="number" min={1} max={100} required defaultValue={table?.max_guests ?? 6} className={inputClass} />
      </Field>
      <Field label={f.price}>
        <input name="price" inputMode="decimal" required pattern="\d+([.,]\d{1,2})?" defaultValue={table ? euros(table.price_cents) : ""} className={inputClass} />
      </Field>
      <Field label={f.minSpend}>
        <input name="min_spend" inputMode="decimal" pattern="\d+([.,]\d{1,2})?" defaultValue={table ? euros(table.min_spend_cents) : ""} className={inputClass} />
      </Field>
      <Field label={f.quantity}>
        <input name="quantity" type="number" min={0} max={500} required defaultValue={table?.quantity ?? 1} className={inputClass} />
      </Field>
      <Field label={f.includes}>
        <input name="includes" maxLength={120} placeholder={f.includesPlaceholder} defaultValue={table?.includes ?? ""} className={inputClass} />
      </Field>
    </div>
  );
}

async function NightContent({ params, searchParams }: PageProps<"/[lang]/venues/[venueId]/nights/[eventId]">) {
  const { venueId, eventId } = await params;
  const { lang, t, supabase, user } = await requireUser(params, `/venues/${venueId}/nights/${eventId}`);
  const { venue, event } = await getManagedEvent(supabase, user.id, venueId, eventId);
  const query = await searchParams;
  const f = t.eventForm;

  const { data: tables } = await supabase.from("table_types").select("*").eq("event_id", event.id).order("price_cents");
  const availability = await Promise.all(
    (tables ?? []).map(async (table) => (await supabase.rpc("tables_available", { target: table.id })).data ?? 0),
  );

  const args = [lang, venue.id, event.id] as const;

  return (
    <PageShell title={event.name}>
      <Link href={`/${lang}/venues/${venue.id}`} className="text-sm text-muted hover:text-ink">← {venue.name}</Link>
      {query.saved && <Notice tone="ok">{f.saved}</Notice>}
      {query.error === "required" && <Notice tone="error">{f.errorRequired}</Notice>}
      {query.error === "save" && <Notice tone="error">{f.errorSave}</Notice>}
      {query.error === "tables" && <Notice tone="error">{f.publishNeedsTables}</Notice>}

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-night-soft p-5">
        <div>
          <p className="font-medium">{event.published ? f.isPublished : f.isDraft}</p>
          <p className="text-sm text-muted">{f.publishHelp}</p>
        </div>
        <form action={setNightPublished.bind(null, ...args)}>
          <input type="hidden" name="publish" value={event.published ? "0" : "1"} />
          <button type="submit" className={event.published ? secondaryButtonClass : buttonClass}>
            {event.published ? f.unpublish : f.publish}
          </button>
        </form>
      </section>

      <section id="tables" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-semibold">{t.tables.title}</h2>
        {query.added && <Notice tone="ok">{t.tables.added}</Notice>}
        {query.error === "table" && <Notice tone="error">{t.tables.errorTable}</Notice>}
        {!tables?.length && <p className="text-muted">{t.tables.none}</p>}
        {tables?.map((table, i) => (
          <details key={table.id} className="rounded-2xl border border-line">
            <summary className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3">
              <span>
                <span className="block font-medium">{table.name}</span>
                <span className="block text-sm text-muted">
                  {table.min_guests}–{table.max_guests} {t.tables.guests.toLowerCase()} · {formatEuros(table.price_cents, lang)}
                  {table.min_spend_cents > 0 && ` · min. ${formatEuros(table.min_spend_cents, lang)}`}
                </span>
              </span>
              <span className="shrink-0 text-sm text-muted">
                {availability[i]}/{table.quantity} {t.tables.available}
              </span>
            </summary>
            <form action={updateTable.bind(null, ...args)} className="space-y-4 border-t border-line p-4">
              <input type="hidden" name="table_id" value={table.id} />
              <TableFields t={t} table={table} />
              <div className="flex gap-3">
                <button name="action" value="save" className={secondaryButtonClass}>{t.tables.save}</button>
                <button name="action" value="remove" formNoValidate className="px-2 text-sm text-muted underline hover:text-ink">
                  {t.tables.remove}
                </button>
              </div>
            </form>
          </details>
        ))}
        <form action={addTable.bind(null, ...args)} className="space-y-4 rounded-2xl border border-line bg-night-soft p-5">
          <h3 className="font-semibold">{t.tables.add}</h3>
          <TableFields t={t} />
          <button type="submit" className={secondaryButtonClass}>{t.tables.add}</button>
        </form>
      </section>

      <section className="space-y-4 border-t border-line pt-8">
        <h2 className="text-xl font-semibold">{f.editTitle}</h2>
        <NightForm action={updateNight.bind(null, ...args)} t={t} night={event} />
      </section>

      <details className="border-t border-line pt-8 text-sm">
        <summary className="cursor-pointer text-muted">{f.delete}</summary>
        <form action={deleteNight.bind(null, ...args)} className="mt-3">
          <button type="submit" className="rounded-full border border-rose-500/50 px-5 py-2.5 text-rose-300 hover:bg-rose-500/10">
            {f.deleteConfirm}
          </button>
        </form>
      </details>
    </PageShell>
  );
}

export default function NightPage(props: PageProps<"/[lang]/venues/[venueId]/nights/[eventId]">) {
  return (
    <PageFrame>
      <Suspense fallback={<PageLoading />}>
        <NightContent {...props} />
      </Suspense>
    </PageFrame>
  );
}
