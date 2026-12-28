import { createFileRoute, notFound } from "@tanstack/react-router";
import {
  AboutPage,
  ContactPage,
  FeaturesPage,
  GeometryPage,
  GraphsPage,
  GuidesPage,
  NumioPage,
  PrivacyPage,
  SoftwarePage,
  TeachingPage,
  ThreeDPage,
} from "../../components/Pages";
import { copyFor } from "../../lib/copy";
import {
  breadcrumbJsonLd,
  faqJsonLd,
  orgJsonLd,
  seoHead,
  softwareJsonLd,
} from "../../lib/seo";
import { SITE, isLocale, type Locale } from "../../lib/site";

const PAGES = [
  "software",
  "numio",
  "numio/features",
  "numio/geometry",
  "numio/graphs",
  "numio/3d",
  "numio/teaching",
  "guides",
  "about",
  "contact",
  "privacy",
] as const;

type PageKey = (typeof PAGES)[number];

function normalize(splat: string | undefined): PageKey | null {
  const clean = (splat ?? "").replace(/^\/+|\/+$/g, "");
  return (PAGES as readonly string[]).includes(clean) ? (clean as PageKey) : null;
}

function metaFor(locale: Locale, key: PageKey) {
  const copy = copyFor(locale);
  const path = `/${key}/`;
  const crumbs = breadcrumbJsonLd([
    { name: "Eduars", url: `${SITE}/${locale}/` },
    { name: key, url: `${SITE}/${locale}${path}` },
  ]);
  switch (key) {
    case "software":
      return seoHead({ locale, path, title: copy.software.title, description: copy.software.description, jsonLd: [orgJsonLd(), crumbs] });
    case "numio":
      return seoHead({
        locale,
        path,
        title: copy.numio.title,
        description: copy.numio.description,
        image: `${SITE}/brand/og-numio.png`,
        jsonLd: [orgJsonLd(), softwareJsonLd(locale, copy.numio.description), crumbs, faqJsonLd(copy.numio.faqs)],
      });
    case "numio/features":
      return seoHead({ locale, path, title: copy.features.title, description: copy.features.description, image: `${SITE}/brand/og-numio.png`, jsonLd: [softwareJsonLd(locale, copy.features.description), crumbs] });
    case "numio/geometry":
      return seoHead({ locale, path, title: copy.geometry.title, description: copy.geometry.description, image: `${SITE}/brand/og-numio.png`, jsonLd: [crumbs] });
    case "numio/graphs":
      return seoHead({ locale, path, title: copy.graphs.title, description: copy.graphs.description, image: `${SITE}/brand/og-numio.png`, jsonLd: [crumbs] });
    case "numio/3d":
      return seoHead({ locale, path, title: copy.threeD.title, description: copy.threeD.description, image: `${SITE}/brand/og-numio.png`, jsonLd: [crumbs] });
    case "numio/teaching":
      return seoHead({ locale, path, title: copy.teaching.title, description: copy.teaching.description, image: `${SITE}/brand/og-numio.png`, jsonLd: [crumbs] });
    case "guides":
      return seoHead({ locale, path, title: copy.guides.title, description: copy.guides.description, jsonLd: [crumbs] });
    case "about":
      return seoHead({ locale, path, title: copy.about.title, description: copy.about.description, jsonLd: [orgJsonLd(), crumbs] });
    case "contact":
      return seoHead({ locale, path, title: copy.contact.title, description: copy.contact.description, jsonLd: [orgJsonLd(), crumbs] });
    case "privacy":
      return seoHead({ locale, path, title: copy.privacy.title, description: copy.privacy.description, jsonLd: [orgJsonLd(), crumbs] });
  }
}

export const Route = createFileRoute("/$locale/$")({
  beforeLoad: ({ params }) => {
    if (!isLocale(params.locale) || !normalize(params._splat)) throw notFound();
  },
  head: ({ params }) => {
    const locale = params.locale as Locale;
    const key = normalize(params._splat)!;
    return metaFor(locale, key);
  },
  component: function Page() {
    const { locale, _splat } = Route.useParams();
    const key = normalize(_splat)!;
    const loc = locale as Locale;
    switch (key) {
      case "software":
        return <SoftwarePage locale={loc} />;
      case "numio":
        return <NumioPage locale={loc} />;
      case "numio/features":
        return <FeaturesPage locale={loc} />;
      case "numio/geometry":
        return <GeometryPage locale={loc} />;
      case "numio/graphs":
        return <GraphsPage locale={loc} />;
      case "numio/3d":
        return <ThreeDPage locale={loc} />;
      case "numio/teaching":
        return <TeachingPage locale={loc} />;
      case "guides":
        return <GuidesPage locale={loc} />;
      case "about":
        return <AboutPage locale={loc} />;
      case "contact":
        return <ContactPage locale={loc} />;
      case "privacy":
        return <PrivacyPage locale={loc} />;
    }
  },
});
