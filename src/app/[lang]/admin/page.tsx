import { Suspense } from "react";
import { PageFrame, PageLoading } from "@/components/PageFrame";
import { notFound } from "next/navigation";
import { Notice, PageShell, secondaryButtonClass } from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/lib/page";
import { setApproval } from "./actions";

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

  const [{ data: venues }, { data: promoters }] = await Promise.all([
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
  ]);
  const action = setApproval.bind(null, lang);

  return (
      <PageShell title={t.admin.title}>
        {query.done && <Notice tone="ok">{t.admin.done}</Notice>}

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
      </PageShell>
  );
}

export default function AdminPage(props: PageProps<"/[lang]/admin">) {
  return (
    <PageFrame params={props.params}>
      <Suspense fallback={<PageLoading />}>
        <AdminPageContent {...props} />
      </Suspense>
    </PageFrame>
  );
}
