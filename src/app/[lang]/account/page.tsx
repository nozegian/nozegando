import { Suspense } from "react";
import { PageFrame, PageLoading } from "@/components/PageFrame";
import Link from "next/link";
import { buttonClass, Field, inputClass, Notice, PageShell, secondaryButtonClass } from "@/components/ui";
import { localeNames, locales } from "@/i18n/config";
import { requireUser } from "@/lib/page";
import { signOut } from "../login/actions";
import { updateProfile } from "./actions";

async function AccountPageContent({ params, searchParams }: PageProps<"/[lang]/account">) {
  const { lang, t, supabase, user } = await requireUser(params, "/account");
  const query = await searchParams;

  const [{ data: profile }, { data: venues }, { data: promoter }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("venues").select("id, name, status").eq("owner_id", user.id).order("created_at"),
    supabase.from("promoters").select("id, display_name, status").eq("profile_id", user.id).maybeSingle(),
  ]);

  return (
      <PageShell title={t.account.title}>
        {query.saved && <Notice tone="ok">{t.account.saved}</Notice>}
        {query.venue === "sent" && <Notice tone="ok">{t.account.venueSent}</Notice>}
        {query.promoter === "sent" && <Notice tone="ok">{t.account.promoterSent}</Notice>}
        {query.error === "age" && <Notice tone="error">{t.account.errorAge}</Notice>}
        <div className="flex flex-wrap gap-2">
          <Link href={`/${lang}/chat`} className={buttonClass}>{t.account.chat}</Link>
          <Link href={`/${lang}/my-nights`} className={secondaryButtonClass}>{t.account.myNights}</Link>
        </div>
        {query.error === "save" && <Notice tone="error">{t.account.errorSave}</Notice>}

        <section className="space-y-5">
          <h2 className="text-xl font-semibold">{t.account.profile}</h2>
          <p className="text-sm text-muted">{user.email}</p>
          <form action={updateProfile.bind(null, lang)} className="space-y-5">
            <Field label={t.account.fullName}>
              <input name="full_name" defaultValue={profile?.full_name ?? ""} autoComplete="name" className={inputClass} />
            </Field>
            <Field label={t.account.phone}>
              <input name="phone" type="tel" defaultValue={profile?.phone ?? ""} autoComplete="tel" className={inputClass} />
            </Field>
            <Field label={t.account.birthDate} help={t.account.birthHelp}>
              <input name="birth_date" type="date" defaultValue={profile?.birth_date ?? ""} autoComplete="bday" className={inputClass} />
            </Field>
            <Field label={t.account.language}>
              <select name="locale" defaultValue={profile?.locale ?? lang} className={inputClass}>
                {locales.map((l) => (
                  <option key={l} value={l}>{localeNames[l]}</option>
                ))}
              </select>
            </Field>
            <button type="submit" className={buttonClass}>{t.account.save}</button>
          </form>
        </section>

        <section className="space-y-4 border-t border-line pt-8">
          <h2 className="text-xl font-semibold">{t.account.business}</h2>

          {venues && venues.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-muted">{t.account.myVenues}</h3>
              <ul className="space-y-2">
                {venues.map((venue) => (
                  <li key={venue.id}>
                    <Link
                      href={`/${lang}/venues/${venue.id}`}
                      className="flex items-center justify-between gap-4 rounded-xl border border-line px-4 py-3 hover:border-ink"
                    >
                      <span>
                        <span className="block">{venue.name}</span>
                        <span className="block text-sm text-muted">{t.account.status[venue.status]}</span>
                      </span>
                      <span className="text-sm font-medium text-accent">{t.account.manage} →</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {promoter && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-muted">{t.account.myPromoter}</h3>
              <div className="space-y-3 rounded-xl border border-line px-4 py-3">
                <p className="flex items-center justify-between gap-4">
                  <span>{promoter.display_name}</span>
                  <span className="text-sm text-muted">{t.account.status[promoter.status]}</span>
                </p>
                <div className="space-y-1">
                  <p className="text-sm font-medium">{t.account.prCode}</p>
                  <code className="block select-all break-all rounded-lg bg-night-soft px-3 py-2 text-sm">{promoter.id}</code>
                  <p className="text-sm text-muted">{t.account.prCodeHelp}</p>
                </div>
                {promoter.status === "approved" && (
                  <Link href={`/${lang}/pr`} className={`${secondaryButtonClass} inline-block text-sm`}>{t.account.prPanel}</Link>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <Link href={`/${lang}/venues/new`} className={secondaryButtonClass}>{t.account.venueCta}</Link>
            {!promoter && (
              <Link href={`/${lang}/promoter/new`} className={secondaryButtonClass}>{t.account.promoterCta}</Link>
            )}
            {profile?.is_admin && (
              <Link href={`/${lang}/admin`} className={secondaryButtonClass}>{t.account.admin}</Link>
            )}
          </div>
        </section>

        <form action={signOut.bind(null, lang)} className="border-t border-line pt-8">
          <button type="submit" className="text-sm text-muted underline hover:text-ink">{t.nav.logout}</button>
        </form>
      </PageShell>
  );
}

export default function AccountPage(props: PageProps<"/[lang]/account">) {
  return (
    <PageFrame>
      <Suspense fallback={<PageLoading />}>
        <AccountPageContent {...props} />
      </Suspense>
    </PageFrame>
  );
}
