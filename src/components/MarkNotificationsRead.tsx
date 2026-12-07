"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { markAllRead } from "@/app/[lang]/notifications/actions";

/** Once the list has been seen, marks everything read and refreshes the bell. */
export function MarkNotificationsRead() {
  const router = useRouter();
  useEffect(() => {
    markAllRead().then(() => router.refresh());
  }, [router]);
  return null;
}
