import type { ToolId } from "../../lib/classroom/registry";
import type { Locale } from "../../lib/site";
import { BookshelfTool } from "./BookshelfTool";
import { BrainBreakTool } from "./BrainBreakTool";
import { GroupsTool } from "./GroupsTool";
import { NameWheelTool } from "./NameWheelTool";
import { NormalPagesTool } from "./NormalPagesTool";
import { QuizTool } from "./QuizTool";
import { SeatingTool } from "./SeatingTool";
import {
  ChecklistTool,
  DiceTool,
  ExitTicketTool,
  NoiseTool,
  PollTool,
  TalkListTool,
  TrafficTool,
  WordCloudTool,
} from "./StudioExtras";
import { TimerStudio } from "./TimerStudio";
import { TypingRaceTool } from "./TypingRaceTool";
import { VideoTool } from "./VideoTool";
import { WallTool } from "./WallTool";
import { DanishTool, GeographyTool, HistoryTool, LanguageTool, MusicTool, ScienceTool, WritingTool } from "./SubjectTools";
import { WeekPlanTool } from "./WeekPlanTool";

export function CoreTool({ toolId, locale }: { toolId: ToolId; locale: Locale }) {
  switch (toolId) {
    case "tidstager":
      return <TimerStudio />;
    case "brainbreak":
      return <BrainBreakTool />;
    case "grupper":
      return <GroupsTool />;
    case "pladsplan":
      return <SeatingTool />;
    case "boghylden":
      return <BookshelfTool />;
    case "skriveraes":
      return <TypingRaceTool />;
    case "videovisning":
      return <VideoTool />;
    case "navnehjul":
      return <NameWheelTool />;
    case "klassequiz":
      return <QuizTool />;
    case "klassevaeg":
      return <WallTool />;
    case "normalsider":
      return <NormalPagesTool />;
    case "lydmaaler":
      return <NoiseTool />;
    case "trafiklys":
      return <TrafficTool />;
    case "tjekliste":
      return <ChecklistTool />;
    case "taleliste":
      return <TalkListTool />;
    case "afstemning":
      return <PollTool />;
    case "ordsky":
      return <WordCloudTool />;
    case "exitticket":
      return <ExitTicketTool />;
    case "terninger":
      return <DiceTool />;
    case "dansk":
      return <DanishTool />;
    case "sprog":
      return <LanguageTool />;
    case "historie":
      return <HistoryTool />;
    case "naturfag":
      return <ScienceTool />;
    case "geografi":
      return <GeographyTool />;
    case "musik":
      return <MusicTool />;
    case "skrivevaerksted":
      return <WritingTool />;
    case "ugeplan":
      return <WeekPlanTool locale={locale} />;
    default:
      return null;
  }
}
