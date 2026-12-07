import { buttonClass, Field, inputClass, secondaryButtonClass } from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatEuros } from "@/lib/money";
import { formatDay, formatTime } from "@/lib/time";

export const INQUIRY_FIELDS = `
  id, status, night_date, guests, budget_cents, arrival_time, contact_name, contact_phone, notes,
  offer_message, offer_price_cents, expires_at, created_at, promoter_id,
  venue:venues(id, name)
`;

export type InquiryRow = {
  id: string;
  night_date: string;
  guests: number;
  budget_cents: number | null;
  arrival_time: string | null;
  contact_name: string;
  contact_phone: string;
  notes: string | null;
  expires_at: string | null;
  venue: { id: string; name: string } | null;
};

export const whatsappLink = (phone: string) => `https://wa.me/${phone.replace(/[^\d]/g, "")}`;

/** A pending general table request, with the offer / "not available" forms. */
export function InquiryCard({
  inquiry: r,
  action,
  lang,
  t,
}: {
  inquiry: InquiryRow;
  action: (form: FormData) => Promise<void>;
  lang: string;
  t: Dictionary;
}) {
  const p = t.prPanel;
  return (
    <article className="space-y-4 rounded-2xl border border-accent/40 bg-night-soft p-5">
      <header className="space-y-1">
        <p className="text-sm text-muted">{r.venue?.name} · {formatDay(r.night_date, lang)}</p>
        <h3 className="text-lg font-semibold">
          {r.guests} {p.guests} · {p.budget}: {r.budget_cents != null ? formatEuros(r.budget_cents, lang) : p.noBudget}
        </h3>
        {r.expires_at && <p className="text-sm text-accent">{p.expiresIn} {formatTime(r.expires_at, lang)}</p>}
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
      <form action={action} className="space-y-3">
        <input type="hidden" name="inquiry_id" value={r.id} />
        <Field label={p.offerMessage}>
          <textarea name="message" rows={2} maxLength={500} className={inputClass} />
        </Field>
        <Field label={p.offerPrice}>
          <input name="price" inputMode="decimal" maxLength={10} className={inputClass} />
        </Field>
        <div className="flex flex-wrap gap-2">
          <button name="action" value="offer" className={buttonClass}>{p.offer}</button>
          <button name="action" value="reject" formNoValidate className={secondaryButtonClass}>{p.rejectInquiry}</button>
        </div>
      </form>
    </article>
  );
}
