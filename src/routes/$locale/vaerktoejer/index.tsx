import { Link, createFileRoute } from "@tanstack/react-router";
import { Shell } from "../../../components/Shell";
import { TOOL_LANDINGS } from "../../../lib/classroom/landings";
import { breadcrumbJsonLd, seoHead } from "../../../lib/seo";
import { SITE, isLocale, localePath, type Locale } from "../../../lib/site";

export const Route = createFileRoute("/$locale/vaerktoejer/")({
  head: ({ params }) => {
    const locale = (isLocale(params.locale) ? params.locale : "da-dk") as Locale;
    return seoHead({
      locale,
      path: "/vaerktoejer/",
      title: "Klasseværktøjer | Eduars",
      description: "Offentlige sider om Eduars klasseværktøjer. Teksten er på dansk. Der oplyses ingen søgevolumener.",
      jsonLd: [breadcrumbJsonLd([{ name: "Eduars", url: `${SITE}/${locale}/` }, { name: "Værktøjer", url: `${SITE}/${locale}/vaerktoejer/` }])],
    });
  },
  component: function Page() {
    const { locale } = Route.useParams();
    const loc = (isLocale(locale) ? locale : "da-dk") as Locale;
    return (
      <Shell locale={loc} current="/vaerktoejer/">
        <div className="wrap">
          <section className="hero">
            <div>
              <p className="kicker">Eduars</p>
              <h1>Klasseværktøjer</h1>
              <p className="lead">Korte danske sider om de værktøjer, der har deres egen søgeintention. Selve rummene ligger bag login-fri, lokal klasse-app og er noindex.</p>
            </div>
          </section>
          <section className="section">
            <ul>
              {TOOL_LANDINGS.map((item) => (
                <li key={item.slug}>
                  <Link to={localePath(loc, `/vaerktoejer/${item.slug}/`)}>{item.h1}</Link>
                </li>
              ))}
            </ul>
            <p className="note">Søgevolumener er ikke oplyst. Numio beholder sine eksisterende adresser, blandt andet /numio/.</p>
          </section>
        </div>
      </Shell>
    );
  },
});
