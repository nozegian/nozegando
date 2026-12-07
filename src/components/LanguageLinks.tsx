import Link from "next/link";
import { localeNames, locales, type Locale } from "@/i18n/config";

/** Language buttons. `rest` is the page path after the language segment. */
export function LanguageLinks({ current, label, rest = "" }: { current: Locale; label: string; rest?: string }) {
  return (
    <nav aria-label={label} className="flex gap-1 text-sm">
      {locales.map((locale) => (
        <Link
          key={locale}
          href={`/${locale}${rest ? `/${rest}` : ""}`}
          hrefLang={locale}
          lang={locale}
          aria-current={locale === current ? "true" : undefined}
          title={localeNames[locale]}
          translate="no"
          className={`rounded-full px-3 py-1.5 uppercase tracking-wide transition-colors ${
            locale === current ? "bg-ink text-night" : "text-muted hover:text-ink"
          }`}
        >
          {locale}
        </Link>
      ))}
    </nav>
  );
}
