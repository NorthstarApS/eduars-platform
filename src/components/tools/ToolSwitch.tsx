import type { ToolId } from "../../lib/classroom/registry";
import type { Locale } from "../../lib/site";
import { BoardTool } from "./BoardTool";
import { CoreTool } from "./CoreTool";
import { LessonFlowTool } from "./LessonFlowTool";

export function ToolSwitch({ toolId, locale }: { toolId: ToolId; locale: Locale }) {
  if (toolId === "lektionsflow") return <LessonFlowTool locale={locale} />;
  if (toolId === "tavle") return <BoardTool />;
  return <CoreTool toolId={toolId} locale={locale} />;
}
