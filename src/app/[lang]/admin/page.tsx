import { Suspense } from "react";
import { PageFrame, PageLoading } from "@/components/PageFrame";
import { notFound } from "next/navigation";
import { Notice, PageShell, secondaryButtonClass } from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/lib/page";
import Link from "next/link";
import { INQUIRY_FIELDS, InquiryCard } from "@/components/InquiryCard";
import { ListingForm } from "@/components/ListingForm";
import { formatEuros } from "@/lib/money";
import { formatNight, formatTime, requestTime } from "@/lib/time";
import { respondToInquiry, respondToRequest } from "../pr/actions";
import { createListing, setApproval } from "./actions";

function Decision({ action, kind, id, t }: { action: (form: FormData) => Promise<void>; kind: string; id: string; t: Dictionary }) {
  return (
    <form action={action} className="flex gap-2">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <button name="decision" value="approved" className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-night">
        {t.admin.approve}
      </button>
      <button name="decision" value="rejected" className={`${secondaryButtonClass} text-sm`}>
        {t.admin.reject}
      </button>
    </form>
  );
}

async function AdminPageContent({ params, searchParams }: PageProps<"/[lang]/admin">) {
  const { lang, t, supabase, user } = await requireUser(params, "/admin");
  const { data: me } = await supabase.from("profiles").select("is_admin").eq("id", user.id).single();
  if (!me?.is_admin) notFound();
  const query = await searchParams;

  const [{ data: venues }, { data: promoters }, { data: allVenues }, { data: unassigned }, { data: unassignedBookings }] = await Promise.all([
    supabase
      .from("venues")
      .select("id, name, district, address, owner:profiles(full_name, phone)")
      .eq("status", "pending")
      .order("created_at"),
    supabase
      .from("promoters")
      .select("id, display_name, phone")
      .eq("status", "pending")
      .order("created_at"),
    supabase.from("venues").select("id, name, district, status, owner_id").order("name"),
    supabase
      .from("table_inquiries")
      .select(INQUIRY_FIELDS)
      .is("promoter_id", null)
      .eq("status", "pending")
      .order("expires_at"),
    supabase
      .from("booking_requests")
      .select(
        "id, guests, arrival_time, contact_name, contact_phone, notes, expires_at, event:events(name, starts_at, venue:venues(name)), table:table_types!booking_requests_table_type_id_fkey(name, price_cents)",
      )
      .is("promoter_id", null)
      .eq("status", "pending")
      .order("expires_at"),
  ]);
  const now = await requestTime();
  const openUnassigned = (unassigned ?? []).filter((r) => r.expires_at && Date.parse(r.expires_at) > now);
  const openBookings = (unassignedBookings ?? []).filter((r) => r.expires_at && Date.parse(r.expires_at) > now && r.event && r.table);
  const statusLabel = { approved: t.admin.visible, rejected: t.admin.hidden, pending: t.admin.pendingStatus };
  const action = setApproval.bind(null, lang);

  return (
      <PageShell title={t.admin.title}>
        {query.done && <Notice tone="ok">{t.admin.done}</Notice>}
        {query.error && <Notice tone="error">{query.error === "name" ? t.listingForm.errorName : t.listingForm.errorSave}</Notice>}

        <section id="inquiries" className="scroll-mt-8 space-y-3">
          <h2 className="text-xl font-semibold">{t.admin.unassigned}</h2>
          <p className="text-sm text-muted">{t.admin.unassignedHelp}</p>
          {openUnassigned.length === 0 && openBookings.length === 0 && <p className="text-muted">{t.admin.noUnassigned}</p>}
          {openBookings.map((r) => (
            <article key={r.id} className="space-y-3 rounded-2xl border border-accent/40 bg-night-soft p-5">
              <p className="text-sm text-muted">{r.event!.venue?.name} · {r.event!.name} · {formatNight(r.event!.starts_at, lang)}</p>
              <h3 className="text-lg font-semibold">
                {r.table!.name} · {r.guests} {t.prPanel.guests} · {formatEuros(r.table!.price_cents, lang)}
              </h3>
              <p className="text-sm">
                {r.contact_name} · {r.contact_phone}
                {r.arrival_time && ` · ${r.arrival_time.slice(0, 5)}`}
                {r.notes && ` · ${r.notes}`}
              </p>
              <p className="text-sm text-accent">{t.prPanel.expiresIn} {formatTime(r.expires_at!, lang)}</p>
              <form action={respondToRequest.bind(null, lang, "admin")} className="flex flex-wrap gap-2">
                <input type="hidden" name="request_id" value={r.id} />
                <button name="action" value="confirm" className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-night">{t.prPanel.confirm}</button>
                <button name="action" value="reject" className={`${secondaryButtonClass} text-sm`}>{t.prPanel.reject}</button>
              </form>
            </article>
          ))}
          {openUnassigned.map((r) => (
            <InquiryCard key={r.id} inquiry={r} action={respondToInquiry.bind(null, lang, "admin")} lang={lang} t={t} />
          ))}
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">{t.admin.pendingVenues}</h2>
          {!venues?.length && <p className="text-muted">{t.admin.none}</p>}
          {venues?.map((venue) => (
            <article key={venue.id} className="space-y-3 rounded-2xl border border-line bg-night-soft p-5">
              <h3 className="font-semibold">{venue.name}</h3>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-muted">{t.admin.district}</dt>
                <dd>{[venue.district, venue.address].filter(Boolean).join(" · ") || "—"}</dd>
                <dt className="text-muted">{t.admin.owner}</dt>
                <dd>{[venue.owner?.full_name, venue.owner?.phone].filter(Boolean).join(" · ") || "—"}</dd>
              </dl>
              <Decision action={action} kind="venues" id={venue.id} t={t} />
            </article>
          ))}
        </section>

        <section className="space-y-3 border-t border-line pt-8">
          <h2 className="text-xl font-semibold">{t.admin.pendingPromoters}</h2>
          {!promoters?.length && <p className="text-muted">{t.admin.none}</p>}
          {promoters?.map((promoter) => (
            <article key={promoter.id} className="space-y-3 rounded-2xl border border-line bg-night-soft p-5">
              <h3 className="font-semibold">{promoter.display_name}</h3>
              <p className="text-sm"><span className="text-muted">{t.admin.phone}: </span>{promoter.phone ?? "—"}</p>
              <Decision action={action} kind="promoters" id={promoter.id} t={t} />
            </article>
          ))}
        </section>

        <section className="space-y-3 border-t border-line pt-8">
          <h2 className="text-xl font-semibold">{t.admin.venues} ({allVenues?.length ?? 0})</h2>
          <p className="text-sm text-muted">{t.admin.venuesHelp}</p>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {allVenues?.map((venue) => (
              <li key={venue.id}>
                <Link
                  href={`/${lang}/venues/${venue.id}`}
                  className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-night-soft"
                >
                  <span>
                    <span className="block font-medium">{venue.name}</span>
                    <span className="block text-sm text-muted">
                      {[venue.district, venue.owner_id ? t.admin.owned : t.admin.managed].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className={`shrink-0 text-sm ${venue.status === "approved" ? "text-accent" : "text-muted"}`}>
                    {statusLabel[venue.status]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section id="add" className="scroll-mt-8 space-y-4 border-t border-line pt-8">
          <h2 className="text-xl font-semibold">{t.admin.addVenue}</h2>
          <ListingForm action={createListing.bind(null, lang)} t={t} />
        </section>
      </PageShell>
  );
}

export default function AdminPage(props: PageProps<"/[lang]/admin">) {
  return (
    <PageFrame>
      <Suspense fallback={<PageLoading />}>
        <AdminPageContent {...props} />
      </Suspense>
    </PageFrame>
  );
}
