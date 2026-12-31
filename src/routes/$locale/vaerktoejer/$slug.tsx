import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { Shell } from "../../../components/Shell";
import { landingBySlug, toolLandingIndex } from "../../../lib/classroom/landings";
import { breadcrumbJsonLd, seoHead } from "../../../lib/seo";
import { SITE, isLocale, localePath, type Locale } from "../../../lib/site";

export const Route = createFileRoute("/$locale/vaerktoejer/$slug")({
  beforeLoad: ({ params }) => {
    if (!isLocale(params.locale) || !landingBySlug(params.slug, params.locale as Locale)) throw notFound();
  },
  head: ({ params }) => {
    const locale = (isLocale(params.locale) ? params.locale : "da-dk") as Locale;
    const landing = landingBySlug(params.slug, locale);
    const index = toolLandingIndex(locale);
    if (!landing) return {};
    return seoHead({
      locale,
      path: `/vaerktoejer/${landing.slug}/`,
      title: landing.title,
      description: landing.description,
      jsonLd: [
        breadcrumbJsonLd([
          { name: "Eduars", url: `${SITE}/${locale}/` },
          { name: index.breadcrumb, url: `${SITE}/${locale}/vaerktoejer/` },
          { name: landing.h1, url: `${SITE}/${locale}/vaerktoejer/${landing.slug}/` },
        ]),
      ],
    });
  },
  component: function Page() {
    const { locale, slug } = Route.useParams();
    const loc = (isLocale(locale) ? locale : "da-dk") as Locale;
    const landing = landingBySlug(slug, loc)!;
    const index = toolLandingIndex(loc);
    return (
      <Shell locale={loc} current="/vaerktoejer/">
        <div className="wrap">
          <section className="hero">
            <div>
              <p className="kicker">{index.kicker}</p>
              <h1>{landing.h1}</h1>
              <p className="lead">{landing.lead}</p>
              <div className="actions">
                <Link className="btn" to={localePath(loc, landing.toolPath)}>
                  {landing.cta}
                </Link>
                <Link className="btn quiet" to={localePath(loc, "/klasse/")}>
                  {index.allTools}
                </Link>
              </div>
            </div>
          </section>
          <section className="section">
            {landing.body.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <p className="note">{index.pageNote}</p>
          </section>
        </div>
      </Shell>
    );
  },
});
