import { buttonClass, Field, inputClass } from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries";
import { GenrePicker } from "@/components/GenrePicker";
import type { Tables } from "@/lib/supabase/database.types";
import { dateToMadrid } from "@/lib/time";

/** Create / edit form for a night. Times are Madrid local time. */
export function NightForm({
  action,
  t,
  night,
}: {
  action: (form: FormData) => Promise<void>;
  t: Dictionary;
  night?: Tables<"events">;
}) {
  const f = t.eventForm;
  const start = night ? dateToMadrid(night.starts_at) : null;
  const end = night ? dateToMadrid(night.ends_at) : null;

  return (
    <form action={action} className="space-y-5">
      <Field label={f.name}>
        <input name="name" required maxLength={120} defaultValue={night?.name} className={inputClass} />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label={f.date}>
          <input name="date" type="date" required defaultValue={start?.date} className={inputClass} />
        </Field>
        <Field label={f.start}>
          <input name="start" type="time" required defaultValue={start?.time ?? "23:30"} className={inputClass} />
        </Field>
        <Field label={f.end}>
          <input name="end" type="time" required defaultValue={end?.time ?? "06:00"} className={inputClass} />
        </Field>
      </div>
      <p className="-mt-2 text-sm text-muted">{f.endHelp}</p>
      <GenrePicker t={t} legend={f.genres} selected={night?.genres} />
      <Field label={f.lineup}>
        <input name="lineup" maxLength={300} defaultValue={night?.lineup ?? ""} className={inputClass} />
      </Field>
      <Field label={f.dressCode}>
        <input name="dress_code" maxLength={200} defaultValue={night?.dress_code ?? ""} className={inputClass} />
      </Field>
      <Field label={f.photo}>
        <input name="photo_url" type="url" placeholder="https://" defaultValue={night?.photo_url ?? ""} className={inputClass} />
      </Field>
      <button type="submit" className={buttonClass}>{f.save}</button>
    </form>
  );
}
