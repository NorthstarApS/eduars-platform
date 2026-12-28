import { createFileRoute, notFound } from "@tanstack/react-router";
import { ClassroomShell } from "../../../components/classroom/ClassroomShell";
import { ToolSwitch } from "../../../components/tools/ToolSwitch";
import { toolById, type ToolId } from "../../../lib/classroom/registry";
import { isLocale, type Locale } from "../../../lib/site";

export const Route = createFileRoute("/$locale/klasse/$tool")({
  beforeLoad: ({ params }) => {
    if (!toolById(params.tool) || toolById(params.tool)?.kind === "external") throw notFound();
  },
  component: function Page() {
    const { locale, tool } = Route.useParams();
    const loc = (isLocale(locale) ? locale : "da-dk") as Locale;
    const toolId = tool as ToolId;
    return (
      <ClassroomShell locale={loc} toolId={toolId}>
        <ToolSwitch toolId={toolId} locale={loc} />
      </ClassroomShell>
    );
  },
});
