import { cookies } from "next/headers";
import { Suspense } from "react";
import { PageFrame, PageLoading } from "@/components/PageFrame";
import { buttonClass, Field, inputClass, Notice, PageShell, secondaryButtonClass } from "@/components/ui";
import { loadLocale } from "@/lib/page";
import { safeNextPath } from "@/lib/paths";
import { restartLogin, sendLoginCode, verifyLoginCode } from "./actions";

async function LoginPageContent({ params, searchParams }: PageProps<"/[lang]/login">) {
  const { lang, t } = await loadLocale(params);
  const query = await searchParams;
  const next = safeNextPath(typeof query.next === "string" ? query.next : null, `/${lang}/account`);
  const error = query.error;
  const email = (await cookies()).get("login_email")?.value;
  const codeStep = query.step === "code" && !!email;
  const a = t.auth;

  return (
    <PageShell title={a.title}>
      {error === "email" && <Notice tone="error">{a.errorEmail}</Notice>}
      {error === "send" && <Notice tone="error">{a.errorSend}</Notice>}
      {error === "rate" && <Notice tone="error">{a.errorRate}</Notice>}
      {error === "link" && <Notice tone="error">{a.errorLink}</Notice>}
      {error === "code" && <Notice tone="error">{a.errorCode}</Notice>}
      {error === "expired" && <Notice tone="error">{a.errorExpired}</Notice>}

      {codeStep ? (
        <>
          <p className="text-muted">
            {a.sentTo} <strong className="text-ink">{email}</strong>
          </p>
          <form action={verifyLoginCode.bind(null, lang)} className="space-y-5">
            <input type="hidden" name="next" value={next} />
            <Field label={a.code} help={a.codeHelp}>
              <input
                name="code"
                required
                autoFocus
                autoComplete="one-time-code"
                inputMode="numeric"
                pattern="[0-9 ]{6,12}"
                maxLength={12}
                className={`${inputClass} text-center font-mono text-2xl tracking-[0.4em]`}
              />
            </Field>
            <button type="submit" className={buttonClass}>{a.verify}</button>
          </form>
          <div className="flex flex-wrap gap-3 border-t border-line pt-6">
            <form action={sendLoginCode.bind(null, lang)}>
              <input type="hidden" name="next" value={next} />
              <input type="hidden" name="email" value={email} />
              <button type="submit" className={`${secondaryButtonClass} text-sm`}>{a.resend}</button>
            </form>
            <form action={restartLogin.bind(null, lang)}>
              <input type="hidden" name="next" value={next} />
              <button type="submit" className="px-2 py-2.5 text-sm text-muted underline hover:text-ink">{a.changeEmail}</button>
            </form>
          </div>
        </>
      ) : (
        <>
          <p className="text-muted">{a.intro}</p>
          <form action={sendLoginCode.bind(null, lang)} className="space-y-5">
            <input type="hidden" name="next" value={next} />
            <Field label={a.email}>
              <input name="email" type="email" required autoComplete="email" inputMode="email" defaultValue={email} className={inputClass} />
            </Field>
            <button type="submit" className={buttonClass}>{a.submit}</button>
          </form>
        </>
      )}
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
