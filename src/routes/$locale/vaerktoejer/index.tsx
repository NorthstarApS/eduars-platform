import { Link, createFileRoute } from "@tanstack/react-router";
import { Shell } from "../../../components/Shell";
import { landingsFor, toolLandingIndex } from "../../../lib/classroom/landings";
import { breadcrumbJsonLd, seoHead } from "../../../lib/seo";
import { SITE, isLocale, localePath, type Locale } from "../../../lib/site";

export const Route = createFileRoute("/$locale/vaerktoejer/")({
  head: ({ params }) => {
    const locale = (isLocale(params.locale) ? params.locale : "da-dk") as Locale;
    const index = toolLandingIndex(locale);
    return seoHead({
      locale,
      path: "/vaerktoejer/",
      title: index.title,
      description: index.description,
      jsonLd: [breadcrumbJsonLd([{ name: "Eduars", url: `${SITE}/${locale}/` }, { name: index.breadcrumb, url: `${SITE}/${locale}/vaerktoejer/` }])],
    });
  },
  component: function Page() {
    const { locale } = Route.useParams();
    const loc = (isLocale(locale) ? locale : "da-dk") as Locale;
    const index = toolLandingIndex(loc);
    return (
      <Shell locale={loc} current="/vaerktoejer/">
        <div className="wrap">
          <section className="hero">
            <div>
              <p className="kicker">Eduars</p>
              <h1>{index.h1}</h1>
              <p className="lead">{index.lead}</p>
            </div>
          </section>
          <section className="section">
            <ul>
              {landingsFor(loc).map((item) => (
                <li key={item.slug}>
                  <Link to={localePath(loc, `/vaerktoejer/${item.slug}/`)}>{item.h1}</Link>
                </li>
              ))}
            </ul>
            <p className="note">{index.note}</p>
          </section>
        </div>
      </Shell>
    );
  },
});
