import { createFileRoute } from "@tanstack/react-router";
import { ClassroomShell } from "../../../components/classroom/ClassroomShell";
import { TeacherRemote } from "../../../components/classroom/TeacherRemote";
import { isLocale, type Locale } from "../../../lib/site";

export const Route = createFileRoute("/$locale/klasse/fjern")({
  component: function Page() {
    const { locale } = Route.useParams();
    const loc = (isLocale(locale) ? locale : "da-dk") as Locale;
    return (
      <ClassroomShell locale={loc}>
        <TeacherRemote locale={loc} />
      </ClassroomShell>
    );
  },
});
