import Link from "next/link";
import { Suspense } from "react";
import { PageFrame, PageLoading } from "@/components/PageFrame";
import { buttonClass, Field, inputClass, Notice, PageShell, secondaryButtonClass } from "@/components/ui";
import { requireUser } from "@/lib/page";
import { formatNight, requestTime, splitByNow } from "@/lib/time";
import { getManagedVenue } from "@/lib/venues";
import { ListingForm } from "@/components/ListingForm";
import { deleteListing, setListingVisibility, updateListing } from "../../admin/actions";
import { linkPromoter, updatePromoterLink } from "./actions";

async function VenueContent({ params, searchParams }: PageProps<"/[lang]/venues/[venueId]">) {
  const { venueId } = await params;
  const { lang, t, supabase, user } = await requireUser(params, `/venues/${venueId}`);
  const { venue, role } = await getManagedVenue(supabase, user.id, venueId);
  const query = await searchParams;
  const p = t.venuePanel;

  const [{ data: events }, { data: links }] = await Promise.all([
    supabase
      .from("events")
      .select("id, name, starts_at, ends_at, published, table_types(count)")
      .eq("venue_id", venue.id)
      .order("starts_at"),
    supabase
      .from("venue_promoters")
      .select("promoter_id, active, promoter:promoters(display_name, phone, status)")
      .eq("venue_id", venue.id)
      .order("created_at"),
  ]);

  const l = t.listingForm;
  const back =
    role === "admin" ? { href: `/${lang}/admin`, label: p.backAdmin }
    : role === "promoter" ? { href: `/${lang}/pr`, label: p.backPr }
    : { href: `/${lang}/account`, label: p.back };

  const { upcoming, past: allPast } = splitByNow(events ?? [], await requestTime());
  const past = allPast.slice(0, 10);

  return (
    <PageShell title={venue.name}>
      <Link href={back.href} className="text-sm text-muted hover:text-ink">← {back.label}</Link>
      {venue.owner_id === null && <Notice tone="ok">{p.managedNotice}</Notice>}
      {role === "owner" && venue.status === "pending" && <Notice tone="ok">{p.pendingNotice}</Notice>}
      {role === "owner" && venue.status === "rejected" && <Notice tone="error">{p.rejectedNotice}</Notice>}
      {query.updated && <Notice tone="ok">{p.updated}</Notice>}

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold">{p.nights}</h2>
          <Link href={`/${lang}/venues/${venue.id}/nights/new`} className={buttonClass}>{p.newNight}</Link>
        </div>
        {upcoming.length === 0 && <p className="text-muted">{p.noNights}</p>}
        <ul className="space-y-2">
          {upcoming.map((event) => (
            <li key={event.id}>
              <Link
                href={`/${lang}/venues/${venue.id}/nights/${event.id}`}
                className="flex items-center justify-between gap-4 rounded-xl border border-line px-4 py-3 hover:border-ink"
              >
                <span>
                  <span className="block font-medium">{event.name}</span>
                  <span className="block text-sm text-muted">
                    {formatNight(event.starts_at, lang)} · {event.table_types[0]?.count ?? 0} {p.tablesCount}
                  </span>
                </span>
                <span className={`shrink-0 text-sm ${event.published ? "text-accent" : "text-muted"}`}>
                  {event.published ? p.published : p.draft}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {past.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer text-muted">{p.past}</summary>
            <ul className="mt-2 space-y-1">
              {past.map((event) => (
                <li key={event.id}>
                  <Link href={`/${lang}/venues/${venue.id}/nights/${event.id}`} className="text-muted hover:text-ink">
                    {formatNight(event.starts_at, lang)} · {event.name}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      {role !== "promoter" && (
      <section id="promoters" className="scroll-mt-8 space-y-4 border-t border-line pt-8">
        <h2 className="text-xl font-semibold">{p.promoters}</h2>
        {query.linked && <Notice tone="ok">{p.linked}</Notice>}
        {query.error === "code" && <Notice tone="error">{p.errorCode}</Notice>}
        {!links?.length && <p className="text-muted">{p.noPromoters}</p>}
        <ul className="space-y-2">
          {links?.map((link) => (
            <li key={link.promoter_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line px-4 py-3">
              <span>
                <span className="block font-medium">{link.promoter?.display_name}</span>
                <span className="block text-sm text-muted">
                  {link.active ? p.active : p.inactive}
                  {link.promoter?.status !== "approved" && ` · ${p.notApproved}`}
                  {link.promoter?.phone && ` · ${link.promoter.phone}`}
                </span>
              </span>
              <form action={updatePromoterLink.bind(null, lang, venue.id)} className="flex gap-2">
                <input type="hidden" name="promoter_id" value={link.promoter_id} />
                <button name="action" value={link.active ? "pause" : "resume"} className={`${secondaryButtonClass} text-sm`}>
                  {link.active ? p.pause : p.resume}
                </button>
                <button name="action" value="remove" className="px-2 text-sm text-muted underline hover:text-ink">
                  {p.remove}
                </button>
              </form>
            </li>
          ))}
        </ul>
        <form action={linkPromoter.bind(null, lang, venue.id)} className="space-y-3 rounded-2xl border border-line bg-night-soft p-5">
          <h3 className="font-semibold">{p.addPromoter}</h3>
          <Field label={p.prCode} help={p.prCodeHelp}>
            <input name="code" required autoComplete="off" spellCheck={false} className={`${inputClass} font-mono text-sm`} />
          </Field>
          <button type="submit" className={secondaryButtonClass}>{p.add}</button>
        </form>
      </section>
      )}

      {role === "admin" && (
        <section id="listing" className="scroll-mt-8 space-y-6 border-t border-line pt-8">
          <h2 className="text-xl font-semibold">{l.title}</h2>
          {(query.saved || query.created) && <Notice tone="ok">{query.created ? t.admin.venueAdded : l.saved}</Notice>}
          {query.error === "name" && <Notice tone="error">{l.errorName}</Notice>}
          {query.error === "save" && <Notice tone="error">{l.errorSave}</Notice>}
          <ListingForm action={updateListing.bind(null, lang, venue.id)} t={t} venue={venue} />

          <form action={setListingVisibility.bind(null, lang, venue.id)} className="space-y-3 rounded-2xl border border-line bg-night-soft p-5">
            <h3 className="font-semibold">{l.visibility}</h3>
            <p className="text-sm text-muted">{venue.status === "approved" ? l.visibleNow : l.hiddenNow}</p>
            <input type="hidden" name="visible" value={venue.status === "approved" ? "0" : "1"} />
            <button type="submit" className={secondaryButtonClass}>{venue.status === "approved" ? l.hide : l.show}</button>
          </form>

          <form action={deleteListing.bind(null, lang, venue.id)} className="space-y-3 rounded-2xl border border-red-500/40 p-5">
            <h3 className="font-semibold">{l.deleteTitle}</h3>
            <p className="text-sm text-muted">{l.deleteHelp}</p>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="confirm" value="1" required /> {l.deleteConfirm}
            </label>
            <button type="submit" className={secondaryButtonClass}>{l.delete}</button>
          </form>
        </section>
      )}
    </PageShell>
  );
}

export default function VenuePage(props: PageProps<"/[lang]/venues/[venueId]">) {
  return (
    <PageFrame>
      <Suspense fallback={<PageLoading />}>
        <VenueContent {...props} />
      </Suspense>
    </PageFrame>
  );
}
