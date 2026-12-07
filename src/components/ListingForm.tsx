import { buttonClass, Field, inputClass } from "@/components/ui";
import { GenrePicker } from "@/components/GenrePicker";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Tables } from "@/lib/supabase/database.types";

const text = (description: unknown, lang: string) =>
  description && typeof description === "object" && lang in description
    ? String((description as Record<string, unknown>)[lang] ?? "")
    : "";

/** Admin form for a club listing: create (no venue) or edit. */
export function ListingForm({
  action,
  t,
  venue,
}: {
  action: (form: FormData) => Promise<void>;
  t: Dictionary;
  venue?: Tables<"venues">;
}) {
  const f = t.listingForm;
  return (
    <form action={action} className="space-y-5">
      <Field label={f.name}>
        <input name="name" required maxLength={120} defaultValue={venue?.name} className={inputClass} />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label={f.address}>
          <input name="address" maxLength={200} defaultValue={venue?.address ?? ""} className={inputClass} />
        </Field>
        <Field label={f.district}>
          <input name="district" maxLength={80} defaultValue={venue?.district ?? ""} className={inputClass} />
        </Field>
      </div>
      <GenrePicker t={t} legend={f.genres} selected={venue?.genres} />
      {(["es", "it", "en"] as const).map((lang) => (
        <Field key={lang} label={f[`description${lang === "es" ? "Es" : lang === "it" ? "It" : "En"}`]}>
          <textarea
            name={`description_${lang}`}
            rows={2}
            maxLength={1000}
            defaultValue={text(venue?.description, lang)}
            className={inputClass}
          />
        </Field>
      ))}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label={f.website}>
          <input name="website" type="url" placeholder="https://" defaultValue={venue?.website ?? ""} className={inputClass} />
        </Field>
        <Field label={f.instagram}>
          <input name="instagram" maxLength={60} placeholder="@" defaultValue={venue?.instagram ?? ""} className={inputClass} />
        </Field>
      </div>
      <button type="submit" className={buttonClass}>{venue ? f.save : f.create}</button>
    </form>
  );
}
