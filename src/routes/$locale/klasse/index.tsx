import { createFileRoute } from "@tanstack/react-router";
import { ClassroomShell } from "../../../components/classroom/ClassroomShell";
import { TeacherDashboard } from "../../../components/classroom/TeacherDashboard";
import { isLocale, type Locale } from "../../../lib/site";

export const Route = createFileRoute("/$locale/klasse/")({
  component: function Page() {
    const { locale } = Route.useParams();
    const loc = (isLocale(locale) ? locale : "da-dk") as Locale;
    return (
      <ClassroomShell locale={loc}>
        <TeacherDashboard locale={loc} />
      </ClassroomShell>
    );
  },
});
