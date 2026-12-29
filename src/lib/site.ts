export const SITE = "https://eduars.com";

/** All URL locales. URL language is authoritative for studio, account and marketing routes. */
export const LOCALES = ["da-dk", "en-gb", "de-de", "sv-se", "nb-no"] as const;
export type Locale = (typeof LOCALES)[number];

/**
 * Marketing landings stay Danish, English and German.
 * sv-se and nb-no are studio UI languages, not new marketing landings.
 */
export const MARKETING_LOCALES = ["da-dk", "en-gb", "de-de"] as const;
export type MarketingLocale = (typeof MARKETING_LOCALES)[number];

export const HREFLANG: Record<Locale, string> = {
  "da-dk": "da-DK",
  "en-gb": "en-GB",
  "de-de": "de-DE",
  "sv-se": "sv-SE",
  "nb-no": "nb-NO",
};

export const NUMIO_APP_PATH = "/numio/";

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export function isMarketingLocale(value: string): value is MarketingLocale {
  return (MARKETING_LOCALES as readonly string[]).includes(value);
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
