export const locales = ["es", "it", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "es";

export const localeNames: Record<Locale, string> = {
  es: "Español",
  it: "Italiano",
  en: "English",
};

export const hasLocale = (value: string): value is Locale =>
  (locales as readonly string[]).includes(value);

/** Cookie that remembers the language the user picked. */
export const LOCALE_COOKIE = "NEXT_LOCALE";
