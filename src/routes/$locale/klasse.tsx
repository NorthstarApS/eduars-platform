import { Outlet, createFileRoute, notFound } from "@tanstack/react-router";
import { ClassroomProvider } from "../../components/classroom/state";
import { isLocale, type Locale } from "../../lib/site";
import { localeToUiLang } from "../../lib/classroom/themes";
import classroomCss from "../../styles/classroom.css?url";

export const Route = createFileRoute("/$locale/klasse")({
  head: () => ({
    meta: [{ name: "robots", content: "noindex, nofollow" }],
    links: [{ rel: "stylesheet", href: classroomCss }],
  }),
  beforeLoad: ({ params }) => {
    if (!isLocale(params.locale)) throw notFound();
  },
  component: function Layout() {
    const { locale } = Route.useParams();
    return (
      <ClassroomProvider initialLang={localeToUiLang(locale)}>
        <Outlet />
      </ClassroomProvider>
    );
  },
});

export type KlasseLocale = Locale;
