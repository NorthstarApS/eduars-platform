import { createFileRoute } from "@tanstack/react-router";
import { StudentJoin } from "../../components/classroom/StudentJoin";
import classroomCss from "../../styles/classroom.css?url";

export const Route = createFileRoute("/deltag/$code")({
  head: () => ({
    meta: [{ name: "robots", content: "noindex, nofollow" }],
    links: [{ rel: "stylesheet", href: classroomCss }],
  }),
  component: function Page() {
    const { code } = Route.useParams();
    return <StudentJoin code={code.toUpperCase()} />;
  },
});
