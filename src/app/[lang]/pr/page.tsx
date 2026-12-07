import Link from "next/link";
import { Suspense } from "react";
import { PageFrame, PageLoading } from "@/components/PageFrame";
import { buttonClass, Field, inputClass, Notice, PageShell, secondaryButtonClass } from "@/components/ui";
import { formatEuros } from "@/lib/money";
import { requireUser } from "@/lib/page";
import { formatDay, formatNight, formatTime, madridToday, requestTime, splitByNow } from "@/lib/time";
import { INQUIRY_FIELDS, InquiryCard, whatsappLink } from "@/components/InquiryCard";
import { respondToInquiry, respondToRequest } from "./actions";

const BOOKING_FIELDS = `
  id, status, guests, arrival_time, contact_name, contact_phone, notes, expires_at, created_at, promoter_message,
  event:events(id, name, starts_at, ends_at, venue:venues(name)),
  table:table_types!booking_requests_table_type_id_fkey(id, name, price_cents, min_spend_cents),
  alternative:table_types!booking_requests_alternative_table_type_id_fkey(name, price_cents)
`;


async function PromoterContent({ params, searchParams }: PageProps<"/[lang]/pr">) {
  const { lang, t, supabase, user } = await requireUser(params, "/pr");
  const query = await searchParams;
  const p = t.prPanel;

  const { data: promoter } = await supabase
    .from("promoters")
    .select("id, display_name, status")
    .eq("profile_id", user.id)
    .maybeSingle();

  if (!promoter) {
    return (
      <PageShell title={p.title}>
        <p className="text-muted">{p.notPromoter}</p>
        <Link href={`/${lang}/promoter/new`} className={secondaryButtonClass}>{t.account.promoterCta}</Link>
      </PageShell>
    );
  }
  if (promoter.status !== "approved") {
    return (
      <PageShell title={p.title}>
        <Notice tone="ok">{p.notApproved}</Notice>
      </PageShell>
    );
  }

  const [{ data: requests }, { data: inquiries }, { data: links }] = await Promise.all([
    supabase
      .from("booking_requests")
      .select(BOOKING_FIELDS)
      .eq("promoter_id", promoter.id)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("table_inquiries")
      .select(INQUIRY_FIELDS)
      .eq("promoter_id", promoter.id)
      .in("status", ["pending", "accepted"])
      .order("night_date")
      .limit(200),
    supabase
      .from("venue_promoters")
      .select("venue:venues(id, name, owner_id)")
      .eq("promoter_id", promoter.id)
      .eq("active", true),
  ]);
  // Clubs that have not signed up yet: this promoter may add their nights and tables.
  const managedVenues = (links ?? []).flatMap((l) => (l.venue && l.venue.owner_id === null ? [l.venue] : []));
  const all = (requests ?? []).filter((r) => r.event && r.table);
  const now = await requestTime();

  // Requests still waiting for an answer, oldest deadline first.
  const { upcoming: openRequests } = splitByNow(
    all.filter((r) => r.status === "pending" && r.expires_at).map((r) => ({ ...r, ends_at: r.expires_at! })),
    now,
  );
  const incoming = openRequests.sort((a, b) => Date.parse(a.ends_at) - Date.parse(b.ends_at));

  // Tables of those nights that are still free, for "propose an alternative".
  const eventIds = [...new Set(incoming.map((r) => r.event!.id))];
  const { data: tablesOfNights } = eventIds.length
    ? await supabase.from("table_types").select("id, event_id, name, price_cents, min_guests, max_guests").in("event_id", eventIds).order("price_cents")
    : { data: [] };
  const free = await Promise.all(
    (tablesOfNights ?? []).map(async (tt) => ((await supabase.rpc("tables_available", { target: tt.id })).data ?? 0) > 0),
  );
  const nightTables = (tablesOfNights ?? []).filter((_, i) => free[i]);

  // Confirmed bookings for nights that are not over, grouped by night.
  const booked = all.filter((r) => r.status === "confirmed" || r.status === "accepted");
  const { upcoming: bookedUpcoming } = splitByNow(booked.map((r) => ({ ...r, ends_at: r.event!.ends_at })), now);
  const byNight = new Map<string, typeof bookedUpcoming>();
  for (const r of bookedUpcoming.sort((a, b) => Date.parse(a.event!.starts_at) - Date.parse(b.event!.starts_at))) {
    byNight.set(r.event!.id, [...(byNight.get(r.event!.id) ?? []), r]);
  }

  const shown = new Set([...incoming.map((r) => r.id), ...bookedUpcoming.map((r) => r.id)]);
  const history = all.filter((r) => !shown.has(r.id)).slice(0, 20);
  const respond = respondToRequest.bind(null, lang, "pr");
  const today = madridToday(now);
  const openInquiries = (inquiries ?? []).filter(
    (r) => r.status === "pending" && r.expires_at && Date.parse(r.expires_at) > now,
  );
  const acceptedInquiries = (inquiries ?? []).filter((r) => r.status === "accepted" && r.night_date >= today);

  return (
    <PageShell title={p.title}>
      {query.done && <Notice tone="ok">{p.done}</Notice>}
      {query.error && <Notice tone="error">{p.error}</Notice>}

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">{p.incoming}</h2>
        {incoming.length === 0 && <p className="text-muted">{p.noIncoming}</p>}
        {incoming.map((r) => {
          const alternatives = nightTables.filter((tt) => tt.event_id === r.event!.id && tt.id !== r.table!.id);
          return (
            <article key={r.id} className="space-y-4 rounded-2xl border border-accent/40 bg-night-soft p-5">
              <header className="space-y-1">
                <p className="text-sm text-muted">{r.event!.venue?.name} · {formatNight(r.event!.starts_at, lang)}</p>
                <h3 className="text-lg font-semibold">
                  {r.table!.name} · {r.guests} {p.guests} · {formatEuros(r.table!.price_cents, lang)}
                </h3>
                <p className="text-sm text-accent">{p.expiresIn} {formatTime(r.ends_at, lang)}</p>
              </header>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-muted">{t.account.fullName}</dt>
                <dd>{r.contact_name}</dd>
                <dt className="text-muted">{t.account.phone}</dt>
                <dd>
                  <a href={whatsappLink(r.contact_phone)} className="underline" target="_blank" rel="noreferrer">
                    {r.contact_phone}
                  </a>
                </dd>
                {r.arrival_time && (<><dt className="text-muted">{p.arrival}</dt><dd>{r.arrival_time.slice(0, 5)}</dd></>)}
                {r.notes && (<><dt className="text-muted">{p.notes}</dt><dd>{r.notes}</dd></>)}
              </dl>
              <form action={respond} className="flex flex-wrap gap-2">
                <input type="hidden" name="request_id" value={r.id} />
                <button name="action" value="confirm" className={buttonClass}>{p.confirm}</button>
                <button name="action" value="reject" className={secondaryButtonClass}>{p.reject}</button>
              </form>
              {alternatives.length > 0 && (
                <details>
                  <summary className="cursor-pointer text-sm text-muted">{p.propose}</summary>
                  <form action={respond} className="mt-3 space-y-3">
                    <input type="hidden" name="request_id" value={r.id} />
                    <input type="hidden" name="action" value="propose" />
                    <Field label={p.alternative}>
                      <select name="alternative" required className={inputClass}>
                        {alternatives.map((tt) => (
                          <option key={tt.id} value={tt.id}>
                            {tt.name} · {tt.min_guests}–{tt.max_guests} · {formatEuros(tt.price_cents, lang)}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label={p.message}>
                      <input name="message" maxLength={300} className={inputClass} />
                    </Field>
                    <button type="submit" className={secondaryButtonClass}>{p.send}</button>
                  </form>
                </details>
              )}
            </article>
          );
        })}
      </section>

      <section id="inquiries" className="scroll-mt-8 space-y-4 border-t border-line pt-8">
        <h2 className="text-xl font-semibold">{p.inquiries}</h2>
        <p className="text-sm text-muted">{p.inquiriesHelp}</p>
        {openInquiries.length === 0 && <p className="text-muted">{p.noInquiries}</p>}
        {openInquiries.map((r) => (
          <InquiryCard key={r.id} inquiry={r} action={respondToInquiry.bind(null, lang, "pr")} lang={lang} t={t} />
        ))}
        {acceptedInquiries.length > 0 && (
          <div className="space-y-2">
            <h3 className="font-medium">{p.acceptedInquiries}</h3>
            <ul className="divide-y divide-line rounded-xl border border-line">
              {acceptedInquiries.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                  <span>
                    {formatDay(r.night_date, lang)} · {r.venue?.name} · <span className="font-medium">{r.contact_name}</span> ·{" "}
                    {r.guests} {p.guests}
                    {r.offer_price_cents != null && ` · ${formatEuros(r.offer_price_cents, lang)}`}
                  </span>
                  <a href={whatsappLink(r.contact_phone)} className="text-muted underline" target="_blank" rel="noreferrer">
                    {r.contact_phone}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="space-y-4 border-t border-line pt-8">
        <h2 className="text-xl font-semibold">{p.confirmed}</h2>
        {byNight.size === 0 && <p className="text-muted">{p.noConfirmed}</p>}
        {[...byNight.values()].map((rows) => (
          <div key={rows[0].event!.id} className="space-y-2">
            <h3 className="font-medium">
              {rows[0].event!.venue?.name} · {rows[0].event!.name} · {formatNight(rows[0].event!.starts_at, lang)}
            </h3>
            <ul className="divide-y divide-line rounded-xl border border-line">
              {rows.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                  <span>
                    <span className="font-medium">{r.contact_name}</span> · {r.guests} {p.guests} ·{" "}
                    {r.status === "accepted" && r.alternative ? r.alternative.name : r.table!.name}
                    {r.arrival_time && ` · ${r.arrival_time.slice(0, 5)}`}
                  </span>
                  <a href={whatsappLink(r.contact_phone)} className="text-muted underline" target="_blank" rel="noreferrer">
                    {r.contact_phone}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {managedVenues.length > 0 && (
        <section className="space-y-3 border-t border-line pt-8">
          <h2 className="text-xl font-semibold">{p.managedVenues}</h2>
          <p className="text-sm text-muted">{p.managedVenuesHelp}</p>
          <ul className="flex flex-wrap gap-2">
            {managedVenues.map((v) => (
              <li key={v.id}>
                <Link href={`/${lang}/venues/${v.id}`} className={`${secondaryButtonClass} text-sm`}>{v.name}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {history.length > 0 && (
        <details className="border-t border-line pt-8">
          <summary className="cursor-pointer text-muted">{p.history}</summary>
          <ul className="mt-3 space-y-1 text-sm">
            {history.map((r) => (
              <li key={r.id} className="flex justify-between gap-3">
                <span>{formatNight(r.event!.starts_at, lang)} · {r.contact_name} · {r.table!.name}</span>
                <span className="text-muted">{p.status[r.status]}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </PageShell>
  );
}

export default function PromoterPanelPage(props: PageProps<"/[lang]/pr">) {
  return (
    <PageFrame>
      <Suspense fallback={<PageLoading />}>
        <PromoterContent {...props} />
      </Suspense>
    </PageFrame>
  );
}
