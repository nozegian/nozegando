import type { ReactNode } from "react";

export const inputClass =
  "w-full rounded-xl border border-line bg-night-soft px-4 py-3 text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none";
export const buttonClass =
  "rounded-full bg-accent px-6 py-3 font-semibold text-night transition-opacity hover:opacity-90 disabled:opacity-50";
export const secondaryButtonClass =
  "rounded-full border border-line px-5 py-2.5 font-medium text-ink transition-colors hover:border-ink";

export function Field({
  label,
  help,
  children,
}: {
  label: string;
  help?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {help && <span className="block text-sm text-muted">{help}</span>}
    </label>
  );
}

export function Notice({ tone, children }: { tone: "ok" | "error"; children: ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-xl border px-4 py-3 text-sm ${
        tone === "ok" ? "border-emerald-500/40 bg-emerald-500/10" : "border-rose-500/40 bg-rose-500/10"
      }`}
    >
      {children}
    </p>
  );
}

export function PageShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <div className="mt-8 space-y-8">{children}</div>
    </main>
  );
}
