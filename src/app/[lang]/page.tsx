import { notFound } from "next/navigation";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = await getDictionary(lang);

  return (
    <>
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5">
        <span className="text-lg font-semibold tracking-tight">Nozegando</span>
        <LanguageSwitcher current={lang} label={t.nav.language} />
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-5">
        <section className="py-16 sm:py-24">
          <p className="text-sm font-medium uppercase tracking-widest text-accent">{t.hero.eyebrow}</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
            {t.hero.title}
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-muted">{t.hero.subtitle}</p>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <a
              href="#how"
              className="rounded-full bg-accent px-6 py-3 font-semibold text-night transition-opacity hover:opacity-90"
            >
              {t.hero.cta}
            </a>
            <span className="text-sm text-muted">{t.hero.soon}</span>
          </div>
        </section>

        <section id="how" className="scroll-mt-8 border-t border-line py-16">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t.how.title}</h2>
          <ol className="mt-8 grid gap-4 sm:grid-cols-3">
            {t.how.steps.map((step, i) => (
              <li key={step.title} className="rounded-2xl border border-line bg-night-soft p-6">
                <span className="text-sm font-semibold text-accent">{i + 1}</span>
                <h3 className="mt-2 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-t border-line py-16">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t.features.title}</h2>
          <ul className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2">
            {t.features.items.map((item) => (
              <li key={item.title}>
                <h3 className="font-semibold">{item.title}</h3>
                <p className="mt-1 text-muted">{item.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="venues" className="border-t border-line py-16">
          <div className="rounded-3xl border border-line bg-night-soft p-8 sm:p-10">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t.venues.title}</h2>
            <p className="mt-4 max-w-2xl text-muted">{t.venues.text}</p>
            <ul className="mt-6 space-y-2">
              {t.venues.points.map((point) => (
                <li key={point} className="flex gap-3">
                  <span aria-hidden className="text-accent">✓</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-sm text-muted">{t.venues.soon}</p>
          </div>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-5xl border-t border-line px-5 py-8 text-sm text-muted">
        <p>{t.footer.tagline}</p>
        <p className="mt-1">{t.footer.age}</p>
      </footer>
    </>
  );
}
