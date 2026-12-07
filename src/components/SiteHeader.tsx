import Link from "next/link";
import { Suspense } from "react";
import { LanguageLinks } from "@/components/LanguageLinks";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { getUser } from "@/lib/supabase/server";

/** "Log in" or "My account", depending on the session (read at request time). */
async function AccountLink({ lang, t }: { lang: Locale; t: Dictionary }) {
  const user = await getUser();
  return (
    <Link
      href={user ? `/${lang}/account` : `/${lang}/login`}
      className="text-sm font-medium text-muted hover:text-ink"
    >
      {user ? t.nav.account : t.nav.login}
    </Link>
  );
}

export function SiteHeader({ lang, t }: { lang: Locale; t: Dictionary }) {
  return (
    <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-5 py-5">
      <Link href={`/${lang}`} translate="no" className="text-lg font-semibold tracking-tight">
        Nozegando
      </Link>
      <div className="flex items-center gap-3">
        <Suspense fallback={<span className="text-sm text-muted">{t.nav.login}</span>}>
          <AccountLink lang={lang} t={t} />
        </Suspense>
        <Suspense fallback={<LanguageLinks current={lang} label={t.nav.language} />}>
          <LanguageSwitcher current={lang} label={t.nav.language} />
        </Suspense>
      </div>
    </header>
  );
}
