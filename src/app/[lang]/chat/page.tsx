import Link from "next/link";
import { Suspense } from "react";
import { Chat } from "@/components/chat/Chat";
import { PageFrame, PageLoading } from "@/components/PageFrame";
import { requireUser } from "@/lib/page";
import { madridToday, requestTime } from "@/lib/time";

async function ChatContent({ params }: PageProps<"/[lang]/chat">) {
  const { lang, t, supabase, user } = await requireUser(params, "/chat");
  const { data: profile } = await supabase.from("profiles").select("full_name, phone").eq("id", user.id).single();
  const today = madridToday(await requestTime());
  const texts = { chat: t.chat, card: t.card, requestForm: t.requestForm, genres: t.genres };

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-5 pt-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">{t.chat.title}</h1>
        <Link href={`/${lang}/my-nights`} className="text-sm text-muted underline hover:text-ink">{t.chat.myNights}</Link>
      </div>
      <Chat lang={lang} t={texts} contact={{ name: profile?.full_name ?? "", phone: profile?.phone ?? "" }} today={today} />
    </main>
  );
}

export default function ChatPage(props: PageProps<"/[lang]/chat">) {
  return (
    <PageFrame>
      <Suspense fallback={<PageLoading />}>
        <ChatContent {...props} />
      </Suspense>
    </PageFrame>
  );
}
