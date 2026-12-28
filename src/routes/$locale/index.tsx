import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "../../components/Pages";
import { copyFor } from "../../lib/copy";
import { breadcrumbJsonLd, orgJsonLd, seoHead, websiteJsonLd } from "../../lib/seo";
import { SITE, isLocale, type Locale } from "../../lib/site";

export const Route = createFileRoute("/$locale/")({
  head: ({ params }) => {
    const locale = (isLocale(params.locale) ? params.locale : "en-gb") as Locale;
    const copy = copyFor(locale);
    return seoHead({
      locale,
      path: "/",
      title: copy.home.title,
      description: copy.home.description,
      jsonLd: [
        orgJsonLd(),
        websiteJsonLd(),
        breadcrumbJsonLd([{ name: "Eduars", url: `${SITE}/${locale}/` }]),
      ],
    });
  },
  component: function Page() {
    const { locale } = Route.useParams();
    return <HomePage locale={locale as Locale} />;
  },
});
