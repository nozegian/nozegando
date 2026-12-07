import { Suspense } from "react";
import { PageFrame, PageLoading } from "@/components/PageFrame";
import { buttonClass, Field, inputClass, Notice, PageShell } from "@/components/ui";
import { loadLocale } from "@/lib/page";
import { safeNextPath } from "@/lib/paths";
import { sendLoginLink } from "./actions";

async function LoginPageContent({ params, searchParams }: PageProps<"/[lang]/login">) {
  const { lang, t } = await loadLocale(params);
  const query = await searchParams;
  const next = safeNextPath(typeof query.next === "string" ? query.next : null, `/${lang}/account`);
  const error = query.error;

  return (
      <PageShell title={t.auth.title}>
        <p className="text-muted">{t.auth.intro}</p>
        {query.sent && <Notice tone="ok">{t.auth.sent}</Notice>}
        {error === "email" && <Notice tone="error">{t.auth.errorEmail}</Notice>}
        {error === "send" && <Notice tone="error">{t.auth.errorSend}</Notice>}
        {error === "rate" && <Notice tone="error">{t.auth.errorRate}</Notice>}
        {error === "link" && <Notice tone="error">{t.auth.errorLink}</Notice>}
        <form action={sendLoginLink.bind(null, lang)} className="space-y-5">
          <input type="hidden" name="next" value={next} />
          <Field label={t.auth.email}>
            <input name="email" type="email" required autoComplete="email" inputMode="email" className={inputClass} />
          </Field>
          <button type="submit" className={buttonClass}>{t.auth.submit}</button>
        </form>
      </PageShell>
  );
}

export default function LoginPage(props: PageProps<"/[lang]/login">) {
  return (
    <PageFrame>
      <Suspense fallback={<PageLoading />}>
        <LoginPageContent {...props} />
      </Suspense>
    </PageFrame>
  );
}
