import { HREFLANG, MARKETING_LOCALES, SITE, isMarketingLocale, type Locale, type PagePath } from "./site";

export type SeoInput = {
  locale?: Locale;
  path: string;
  title: string;
  description: string;
  image?: string;
  type?: "website" | "article";
  jsonLd?: unknown[];
  robots?: string;
};

export function canonicalFor(locale: Locale | undefined, path: string): string {
  if (!locale) return `${SITE}/`;
  const suffix = path === "/" ? "/" : path.endsWith("/") ? path : `${path}/`;
  return `${SITE}/${locale}${suffix === "/" ? "/" : suffix}`;
}

export function marketingRobots(locale: Locale | undefined): string {
  if (locale && !isMarketingLocale(locale)) return "noindex, nofollow";
  // Classroom German is not reviewed. Keep de-de marketing reachable, but unindexed.
  if (locale === "de-de") return "noindex, nofollow";
  return "index, follow";
}

export function hreflangLinks(path: string) {
  const suffix = path === "/" ? "/" : path.endsWith("/") ? path : `${path}/`;
  const links = MARKETING_LOCALES.map((locale) => ({
    rel: "alternate",
    hrefLang: HREFLANG[locale],
    href: `${SITE}/${locale}${suffix === "/" ? "/" : suffix}`,
  }));
  links.push({
    rel: "alternate",
    hrefLang: "x-default",
    href: `${SITE}/`,
  });
  return links;
}

export function seoHead(input: SeoInput) {
  const canonical = canonicalFor(input.locale, input.path);
  const image = input.image ?? `${SITE}/brand/og-eduars.png`;
  return {
    meta: [
      { title: input.title },
      { name: "description", content: input.description },
      { name: "robots", content: input.robots ?? marketingRobots(input.locale) },
      { property: "og:title", content: input.title },
      { property: "og:description", content: input.description },
      { property: "og:type", content: input.type ?? "website" },
      { property: "og:url", content: canonical },
      { property: "og:image", content: image },
      { property: "og:site_name", content: "Eduars" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: input.title },
      { name: "twitter:description", content: input.description },
      { name: "twitter:image", content: image },
    ],
    links: [
      { rel: "canonical", href: canonical },
      ...(input.locale ? hreflangLinks(input.path) : [
        { rel: "alternate", hrefLang: "x-default", href: `${SITE}/` },
        ...MARKETING_LOCALES.map((locale) => ({
          rel: "alternate",
          hrefLang: HREFLANG[locale],
          href: `${SITE}/${locale}/`,
        })),
      ]),
    ],
    scripts: (input.jsonLd ?? []).map((data) => ({
      type: "application/ld+json",
      children: JSON.stringify(data),
    })),
  };
}

export function orgJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Viniko",
    url: SITE,
    legalName: "Viniko",
    vatID: "DK44072122",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Rundtoften 22",
      postalCode: "5750",
      addressLocality: "Ringe",
      addressCountry: "DK",
    },
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Eduars",
    url: SITE,
    inLanguage: ["da-DK", "en-GB", "de-DE"],
    publisher: { "@type": "Organization", name: "Viniko" },
  };
}

export function softwareJsonLd(locale: Locale, description: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Numio",
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web browser",
    url: `${SITE}/numio/`,
    description,
    inLanguage: HREFLANG[locale],
    publisher: { "@type": "Organization", name: "Viniko" },
    isAccessibleForFree: true,
  };
}

export function breadcrumbJsonLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function faqJsonLd(faqs: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}

export type { PagePath };
