export const SITE = "https://eduars.com";
export const LOCALES = ["da-dk", "en-gb", "de-de"] as const;
export type Locale = (typeof LOCALES)[number];

export const HREFLANG: Record<Locale, string> = {
  "da-dk": "da-DK",
  "en-gb": "en-GB",
  "de-de": "de-DE",
};

export const NUMIO_APP_PATH = "/numio/";

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export function localePath(locale: Locale, path = ""): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  if (clean === "/") return `/${locale}/`;
  return `/${locale}${clean.endsWith("/") ? clean : `${clean}/`}`;
}

export const PAGE_PATHS = [
  "/",
  "/software/",
  "/numio/",
  "/numio/features/",
  "/numio/geometry/",
  "/numio/graphs/",
  "/numio/3d/",
  "/numio/teaching/",
  "/guides/",
  "/about/",
  "/contact/",
  "/privacy/",
] as const;

export type PagePath = (typeof PAGE_PATHS)[number];
