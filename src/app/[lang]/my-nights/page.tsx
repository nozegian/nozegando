import Link from "next/link";
import { Suspense } from "react";
import { PageFrame, PageLoading } from "@/components/PageFrame";
import { buttonClass, Notice, PageShell, secondaryButtonClass } from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatEuros } from "@/lib/money";
import { requireUser } from "@/lib/page";
import { formatDay, formatNight, formatTime, madridToday, requestTime } from "@/lib/time";
import { updateMyRequest } from "./actions";

const BOOKING_FIELDS = `
  id, status, guests, arrival_time, expires_at, created_at, promoter_message,
  event:events(name, starts_at, ends_at, venue:venues(name)),
  table:table_types!booking_requests_table_type_id_fkey(name, price_cents, min_spend_cents),
  alternative:table_types!booking_requests_alternative_table_type_id_fkey(name, price_cents)
`;

function Actions({ action, kind, id, accept, cancel, t }: {
  action: (form: FormData) => Promise<void>; kind: "booking" | "inquiry"; id: string; accept: boolean; cancel: boolean; t: Dictionary;
}) {
  if (!accept && !cancel) return null;
  return (
    <form action={action} className="flex flex-wrap gap-2">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      {accept && <button name="action" value="accept" className={buttonClass}>{t.myNights.accept}</button>}
      {cancel && <button name="action" value="cancel" className={`${secondaryButtonClass} text-sm`}>{t.myNights.cancel}</button>}
    </form>
  );
}

async function MyNightsContent({ params, searchParams }: PageProps<"/[lang]/my-nights">) {
  const { lang, t, supabase, user } = await requireUser(params, "/my-nights");
  const query = await searchParams;
  const m = t.myNights;

  const [{ data: bookings }, { data: inquiries }] = await Promise.all([
    supabase.from("booking_requests").select(BOOKING_FIELDS).eq("user_id", user.id).order("created_at", { ascending: false }).limit(50),
    supabase
      .from("table_inquiries")
      .select("id, status, night_date, guests, budget_cents, expires_at, offer_message, offer_price_cents, venue:venues(name)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  const now = await requestTime();
  const today = madridToday(now);
  const action = updateMyRequest.bind(null, lang);

  const liveBookings = (bookings ?? []).filter((b) => b.event && b.table && Date.parse(b.event.ends_at) > now);
  const pastBookings = (bookings ?? []).filter((b) => b.event && b.table && Date.parse(b.event.ends_at) <= now);
  const liveInquiries = (inquiries ?? []).filter((i) => i.night_date >= today);
  const pastInquiries = (inquiries ?? []).filter((i) => i.night_date < today);
  // A pending request past its deadline is shown as expired even before the job marks it.
  const isOverdue = (status: string, expiresAt: string | null) => status === "pending" && !!expiresAt && Date.parse(expiresAt) <= now;

  return (
    <PageShell title={m.title}>
      {query.done && <Notice tone="ok">{m.done}</Notice>}
      {query.error && <Notice tone="error">{m.error}</Notice>}
      {!bookings?.length && !inquiries?.length && (
        <div className="space-y-4">
          <p className="text-muted">{m.empty}</p>
          <Link href={`/${lang}/chat`} className={buttonClass}>{m.startChat}</Link>
        </div>
      )}

      {liveBookings.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">{m.bookings}</h2>
          {liveBookings.map((b) => {
            const status = isOverdue(b.status, b.expires_at) ? "expired" : b.status;
            return (
              <article key={b.id} className="space-y-2 rounded-2xl border border-line bg-night-soft p-5">
                <p className="text-sm text-muted">{b.event!.venue?.name} · {formatNight(b.event!.starts_at, lang)}</p>
                <h3 className="text-lg font-semibold">{b.event!.name}</h3>
                <p className="text-sm">
                  {(status === "accepted" && b.alternative ? b.alternative : b.table!).name} · {b.guests} {t.prPanel.guests} ·{" "}
                  {formatEuros((status === "accepted" && b.alternative ? b.alternative : b.table!).price_cents, lang)}
                </p>
                <p className={`text-sm font-medium ${status === "confirmed" || status === "accepted" ? "text-accent" : ""}`}>
                  {m.status[status]}
                  {status === "pending" && b.expires_at && ` · ${m.answerBy} ${formatTime(b.expires_at, lang)}`}
                </p>
                {status === "alternative_proposed" && b.alternative && (
                  <p className="text-sm">{m.proposal} {b.alternative.name} · {formatEuros(b.alternative.price_cents, lang)}</p>
                )}
                {b.promoter_message && <p className="text-sm text-muted">“{b.promoter_message}”</p>}
                <Actions
                  action={action}
                  kind="booking"
                  id={b.id}
                  accept={status === "alternative_proposed"}
                  cancel={["pending", "confirmed", "alternative_proposed", "accepted"].includes(status)}
                  t={t}
                />
              </article>
            );
          })}
        </section>
      )}

      {liveInquiries.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">{m.inquiries}</h2>
          {liveInquiries.map((i) => {
            const status = isOverdue(i.status, i.expires_at) ? "expired" : i.status;
            return (
              <article key={i.id} className="space-y-2 rounded-2xl border border-line bg-night-soft p-5">
                <p className="text-sm text-muted">{formatDay(i.night_date, lang)}</p>
                <h3 className="text-lg font-semibold">{i.venue?.name}</h3>
                <p className="text-sm">
                  {i.guests} {t.prPanel.guests}
                  {i.budget_cents != null && ` · ${t.prPanel.budget} ${formatEuros(i.budget_cents, lang)}`}
                </p>
                <p className={`text-sm font-medium ${status === "offered" || status === "accepted" ? "text-accent" : ""}`}>
                  {m.inquiryStatus[status]}
                  {status === "pending" && i.expires_at && ` · ${m.answerBy} ${formatTime(i.expires_at, lang)}`}
                </p>
                {i.offer_message && (
                  <p className="text-sm">
                    {(status === "offered" || status === "accepted") && `${m.offer} `}
                    {i.offer_message}
                    {i.offer_price_cents != null && ` · ${formatEuros(i.offer_price_cents, lang)}`}
                  </p>
                )}
                <Actions
                  action={action}
                  kind="inquiry"
                  id={i.id}
                  accept={status === "offered"}
                  cancel={["pending", "offered", "accepted"].includes(status)}
                  t={t}
                />
              </article>
            );
          })}
        </section>
      )}

      {(pastBookings.length > 0 || pastInquiries.length > 0) && (
        <details className="border-t border-line pt-6">
          <summary className="cursor-pointer text-muted">{m.past}</summary>
          <ul className="mt-3 space-y-1 text-sm">
            {pastBookings.map((b) => (
              <li key={b.id} className="flex justify-between gap-3">
                <span>{formatNight(b.event!.starts_at, lang)} · {b.event!.venue?.name}</span>
                <span className="text-muted">{m.status[b.status]}</span>
              </li>
            ))}
            {pastInquiries.map((i) => (
              <li key={i.id} className="flex justify-between gap-3">
                <span>{formatDay(i.night_date, lang)} · {i.venue?.name}</span>
                <span className="text-muted">{m.inquiryStatus[i.status]}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </PageShell>
  );
}

export default function MyNightsPage(props: PageProps<"/[lang]/my-nights">) {
  return (
    <PageFrame>
      <Suspense fallback={<PageLoading />}>
        <MyNightsContent {...props} />
      </Suspense>
    </PageFrame>
  );
}
