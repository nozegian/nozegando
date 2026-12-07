import type { ReactNode } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { loadLocale } from "@/lib/page";

/** Static header around a page whose content depends on the logged-in user. */
export async function PageFrame({ params, children }: { params: Promise<{ lang: string }>; children: ReactNode }) {
  const { lang, t } = await loadLocale(params);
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
