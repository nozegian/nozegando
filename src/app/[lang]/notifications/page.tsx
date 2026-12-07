import Link from "next/link";
import { Suspense } from "react";
import { MarkNotificationsRead } from "@/components/MarkNotificationsRead";
import { PageFrame, PageLoading } from "@/components/PageFrame";
import { PushToggle } from "@/components/PushToggle";
import { PageShell } from "@/components/ui";
import { notificationPath, notificationText } from "@/lib/notifications";
import { requireUser } from "@/lib/page";
import { formatNight } from "@/lib/time";

async function NotificationsContent({ params }: PageProps<"/[lang]/notifications">) {
  const { lang, t, supabase, user } = await requireUser(params, "/notifications");

  const { data } = await supabase
    .from("notifications")
    .select("id, kind, status, area, venue_name, night_date, guests, read_at, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  const items = data ?? [];

  return (
    <PageShell title={t.notifications.title}>
      <PushToggle texts={t.notifications.push} />
      {items.length === 0 ? (
        <p className="text-muted">{t.notifications.empty}</p>
      ) : (
        <ul className="space-y-3">
          {items.map((n) => (
            <li key={n.id}>
              <Link
                href={notificationPath(n, lang)}
                className={`block rounded-2xl border p-4 transition-colors hover:border-ink ${
                  n.read_at ? "border-line" : "border-accent/60 bg-accent/5"
                }`}
              >
                <p>{notificationText(n, t, lang)}</p>
                <p className="mt-1 text-xs text-muted">{formatNight(n.created_at, lang)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {items.some((n) => !n.read_at) && <MarkNotificationsRead />}
    </PageShell>
  );
}

export default function NotificationsPage(props: PageProps<"/[lang]/notifications">) {
  return (
    <PageFrame>
      <Suspense fallback={<PageLoading />}>
        <NotificationsContent {...props} />
      </Suspense>
    </PageFrame>
  );
}
