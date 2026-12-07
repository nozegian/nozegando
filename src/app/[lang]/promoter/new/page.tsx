import { Suspense } from "react";
import { PageFrame, PageLoading } from "@/components/PageFrame";
import { buttonClass, Field, inputClass, Notice, PageShell } from "@/components/ui";
import { requireUser } from "@/lib/page";
import { createPromoter } from "./actions";

async function NewPromoterPageContent({ params, searchParams }: PageProps<"/[lang]/promoter/new">) {
  const { lang, t, supabase, user } = await requireUser(params, "/promoter/new");
  const { error } = await searchParams;
  const f = t.promoterForm;
  const { data: existing } = await supabase.from("promoters").select("id").eq("profile_id", user.id).maybeSingle();

  return (
      <PageShell title={f.title}>
        {existing ? (
          <Notice tone="ok">{f.already}</Notice>
        ) : (
          <>
            <p className="text-muted">{f.intro}</p>
            {error === "name" && <Notice tone="error">{f.errorName}</Notice>}
            {error === "save" && <Notice tone="error">{f.errorSave}</Notice>}
            <form action={createPromoter.bind(null, lang)} className="space-y-5">
              <Field label={f.displayName}>
                <input name="display_name" required maxLength={80} autoComplete="name" className={inputClass} />
              </Field>
              <Field label={f.phone}>
                <input name="phone" type="tel" maxLength={30} autoComplete="tel" className={inputClass} />
              </Field>
              <button type="submit" className={buttonClass}>{f.submit}</button>
            </form>
          </>
        )}
      </PageShell>
  );
}

export default function NewPromoterPage(props: PageProps<"/[lang]/promoter/new">) {
  return (
    <PageFrame params={props.params}>
      <Suspense fallback={<PageLoading />}>
        <NewPromoterPageContent {...props} />
      </Suspense>
    </PageFrame>
  );
}
