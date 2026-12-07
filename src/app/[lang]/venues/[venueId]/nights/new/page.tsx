import Link from "next/link";
import { Suspense } from "react";
import { NightForm } from "@/components/NightForm";
import { PageFrame, PageLoading } from "@/components/PageFrame";
import { Notice, PageShell } from "@/components/ui";
import { requireUser } from "@/lib/page";
import { getManagedVenue } from "@/lib/venues";
import { createNight } from "../actions";

async function NewNightContent({ params, searchParams }: PageProps<"/[lang]/venues/[venueId]/nights/new">) {
  const { venueId } = await params;
  const { lang, t, supabase, user } = await requireUser(params, `/venues/${venueId}/nights/new`);
  const { venue } = await getManagedVenue(supabase, user.id, venueId);
  const { error } = await searchParams;

  return (
    <PageShell title={t.eventForm.newTitle}>
      <Link href={`/${lang}/venues/${venue.id}`} className="text-sm text-muted hover:text-ink">← {venue.name}</Link>
      {error === "required" && <Notice tone="error">{t.eventForm.errorRequired}</Notice>}
      {error === "save" && <Notice tone="error">{t.eventForm.errorSave}</Notice>}
      <NightForm action={createNight.bind(null, lang, venue.id)} t={t} />
    </PageShell>
  );
}

export default function NewNightPage(props: PageProps<"/[lang]/venues/[venueId]/nights/new">) {
  return (
    <PageFrame>
      <Suspense fallback={<PageLoading />}>
        <NewNightContent {...props} />
      </Suspense>
    </PageFrame>
  );
}
