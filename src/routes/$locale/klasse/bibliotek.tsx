import { createFileRoute } from "@tanstack/react-router";
import { ClassroomShell } from "../../../components/classroom/ClassroomShell";
import { ToolHub } from "../../../components/classroom/ToolHub";
import { isLocale, type Locale } from "../../../lib/site";

export const Route = createFileRoute("/$locale/klasse/bibliotek")({
  component: function Page() {
    const { locale } = Route.useParams();
    const loc = (isLocale(locale) ? locale : "da-dk") as Locale;
    return (
      <ClassroomShell locale={loc}>
        <ToolHub locale={loc} />
      </ClassroomShell>
    );
  },
});
