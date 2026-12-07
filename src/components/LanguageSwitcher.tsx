"use client";

import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { LanguageLinks } from "./LanguageLinks";

/** Links to the same page in the other languages (the proxy remembers the choice). */
export function LanguageSwitcher({ current, label }: { current: Locale; label: string }) {
  const rest = usePathname().split("/").slice(2).join("/");
  return <LanguageLinks current={current} label={label} rest={rest} />;
}
