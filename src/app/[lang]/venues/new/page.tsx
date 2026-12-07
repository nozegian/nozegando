import { Suspense } from "react";
import { PageFrame, PageLoading } from "@/components/PageFrame";
import { buttonClass, Field, inputClass, Notice, PageShell } from "@/components/ui";
import { requireUser } from "@/lib/page";
import { createVenue } from "./actions";

async function NewVenuePageContent({ params, searchParams }: PageProps<"/[lang]/venues/new">) {
  const { lang, t } = await requireUser(params, "/venues/new");
  const { error } = await searchParams;
  const f = t.venueForm;

  return (
      <PageShell title={f.title}>
        <p className="text-muted">{f.intro}</p>
        {error === "name" && <Notice tone="error">{f.errorName}</Notice>}
        {error === "save" && <Notice tone="error">{f.errorSave}</Notice>}
        <form action={createVenue.bind(null, lang)} className="space-y-5">
          <Field label={f.name}>
            <input name="name" required maxLength={120} className={inputClass} />
          </Field>
          <Field label={f.address}>
            <input name="address" maxLength={200} autoComplete="street-address" className={inputClass} />
          </Field>
          <Field label={f.district} help={f.districtHelp}>
            <input name="district" maxLength={80} className={inputClass} />
          </Field>
          <Field label={f.description} help={f.descriptionHelp}>
            <textarea name="description" rows={4} maxLength={2000} className={inputClass} />
          </Field>
          <button type="submit" className={buttonClass}>{f.submit}</button>
        </form>
      </PageShell>
  );
}

export default function NewVenuePage(props: PageProps<"/[lang]/venues/new">) {
  return (
    <PageFrame params={props.params}>
      <Suspense fallback={<PageLoading />}>
        <NewVenuePageContent {...props} />
      </Suspense>
    </PageFrame>
  );
}
