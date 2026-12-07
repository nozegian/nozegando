import { notFound } from "next/navigation";
import { lang as rootLang } from "next/root-params";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

/**
 * Static header around a page whose content depends on the logged-in user.
 * Reads only the language (a root parameter known at build time), so the
 * header is part of the prerendered shell even on pages with dynamic ids.
 */
export async function PageFrame({ children }: { params?: unknown; children: ReactNode }) {
  const lang = await rootLang();
  if (!hasLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <>
      <SiteHeader lang={lang} t={t} />
      {children}
    </>
  );
}

export function PageLoading() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10" aria-busy="true">
      <div className="h-9 w-48 animate-pulse rounded-lg bg-night-soft" />
      <div className="mt-8 h-40 animate-pulse rounded-2xl bg-night-soft" />
    </main>
  );
}
