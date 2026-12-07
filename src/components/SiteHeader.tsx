import Link from "next/link";
import { Suspense } from "react";
import { LanguageLinks } from "@/components/LanguageLinks";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { createClient } from "@/lib/supabase/server";

function BellIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

/** The bell with unread notifications, and "Log in" or "My account" (read at request time). */
async function AccountLinks({ lang, t }: { lang: Locale; t: Dictionary }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) {
    return (
      <Link href={`/${lang}/login`} className="text-sm font-medium text-muted hover:text-ink">
        {t.nav.login}
      </Link>
    );
  }

  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .is("read_at", null);
  const unread = count ?? 0;

  return (
    <>
      <Link
        href={`/${lang}/notifications`}
        aria-label={unread ? `${t.nav.notifications} (${unread} ${t.notifications.unread})` : t.nav.notifications}
        className="relative text-muted hover:text-ink"
      >
        <BellIcon />
        {unread > 0 && (
          <span className="absolute -right-2 -top-1.5 min-w-4 rounded-full bg-accent px-1 text-center text-[10px] font-bold leading-4 text-night">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Link>
      <Link href={`/${lang}/account`} className="text-sm font-medium text-muted hover:text-ink">
        {t.nav.account}
      </Link>
    </>
  );
}

export function SiteHeader({ lang, t }: { lang: Locale; t: Dictionary }) {
  return (
    <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-5 py-5">
      <Link href={`/${lang}`} translate="no" className="text-lg font-semibold tracking-tight">
        Nozegando
      </Link>
      <div className="flex items-center gap-4">
        <Suspense fallback={<span className="text-sm text-muted">{t.nav.login}</span>}>
          <AccountLinks lang={lang} t={t} />
        </Suspense>
        <Suspense fallback={<LanguageLinks current={lang} label={t.nav.language} />}>
          <LanguageSwitcher current={lang} label={t.nav.language} />
        </Suspense>
      </div>
    </header>
  );
}
