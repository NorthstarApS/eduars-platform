import { createFileRoute } from "@tanstack/react-router";
import { PresentationView } from "../../../components/classroom/PresentationView";
import { isLocale, type Locale } from "../../../lib/site";

export const Route = createFileRoute("/$locale/klasse/vis")({
  component: function Page() {
    const { locale } = Route.useParams();
    const loc = (isLocale(locale) ? locale : "da-dk") as Locale;
    return <PresentationView locale={loc} />;
  },
});
