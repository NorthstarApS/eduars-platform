export type ModuleStatus =
  | "not-started"
  | "in-development"
  | "functionally-implemented"
  | "visually-reviewed"
  | "tested"
  | "release-ready";

export type ToolId =
  | "tidstager"
  | "brainbreak"
  | "grupper"
  | "pladsplan"
  | "boghylden"
  | "skriveraes"
  | "videovisning"
  | "navnehjul"
  | "tavle"
  | "klassequiz"
  | "klassevaeg"
  | "normalsider"
  | "numio"
  | "lektionsflow"
  | "lydmaaler"
  | "trafiklys"
  | "tjekliste"
  | "taleliste"
  | "afstemning"
  | "ordsky"
  | "exitticket"
  | "terninger"
  | "dansk"
  | "sprog"
  | "historie"
  | "naturfag"
  | "geografi"
  | "musik"
  | "skrivevaerksted"
  | "ugeplan";

export type ToolDef = {
  id: ToolId;
  illustration: string;
  tint: string;
  status: ModuleStatus;
  kind: "app" | "external";
  href?: string;
};

export const TOOLS: ToolDef[] = [
  { id: "tidstager", illustration: "/illustrations/timer.jpg", tint: "#ffdcd0", status: "tested", kind: "app" },
  { id: "brainbreak", illustration: "/illustrations/brain.jpg", tint: "#dcd4fa", status: "tested", kind: "app" },
  { id: "grupper", illustration: "/illustrations/groups.jpg", tint: "#cdefe2", status: "tested", kind: "app" },
  { id: "pladsplan", illustration: "/illustrations/seating.jpg", tint: "#fff1c7", status: "tested", kind: "app" },
  { id: "boghylden", illustration: "/illustrations/books.jpg", tint: "#fff1c7", status: "tested", kind: "app" },
  { id: "skriveraes", illustration: "/illustrations/plane.jpg", tint: "#d4e9fa", status: "tested", kind: "app" },
  { id: "videovisning", illustration: "/illustrations/video.jpg", tint: "#f4d9eb", status: "tested", kind: "app" },
  { id: "navnehjul", illustration: "/illustrations/wheel.jpg", tint: "#dcd4fa", status: "tested", kind: "app" },
  { id: "tavle", illustration: "/illustrations/board.jpg", tint: "#cdefe2", status: "tested", kind: "app" },
  { id: "klassequiz", illustration: "/illustrations/quiz.jpg", tint: "#ffdcd0", status: "tested", kind: "app" },
  { id: "klassevaeg", illustration: "/illustrations/wall.jpg", tint: "#f4d9eb", status: "tested", kind: "app" },
  { id: "normalsider", illustration: "/illustrations/pages.jpg", tint: "#d4e9fa", status: "tested", kind: "app" },
  { id: "numio", illustration: "/illustrations/numio.png", tint: "#dcd4fa", status: "tested", kind: "external", href: "/numio/" },
  { id: "lektionsflow", illustration: "/illustrations/lektion.jpg", tint: "#d4e9fa", status: "tested", kind: "app" },
  { id: "lydmaaler", illustration: "/illustrations/noise.jpg", tint: "#ffdcd0", status: "functionally-implemented", kind: "app" },
  { id: "trafiklys", illustration: "/illustrations/traffic.jpg", tint: "#cdefe2", status: "tested", kind: "app" },
  { id: "tjekliste", illustration: "/illustrations/checklist.jpg", tint: "#fff1c7", status: "tested", kind: "app" },
  { id: "taleliste", illustration: "/illustrations/talk.jpg", tint: "#dcd4fa", status: "tested", kind: "app" },
  { id: "afstemning", illustration: "/illustrations/poll.jpg", tint: "#ffdcd0", status: "tested", kind: "app" },
  { id: "ordsky", illustration: "/illustrations/cloud.jpg", tint: "#dcd4fa", status: "tested", kind: "app" },
  { id: "exitticket", illustration: "/illustrations/exit.jpg", tint: "#d4e9fa", status: "tested", kind: "app" },
  { id: "terninger", illustration: "/illustrations/dice.jpg", tint: "#f4d9eb", status: "tested", kind: "app" },
  { id: "dansk", illustration: "/illustrations/dansk.jpg", tint: "#d4e9fa", status: "tested", kind: "app" },
  { id: "sprog", illustration: "/illustrations/sprog.jpg", tint: "#f4d9eb", status: "tested", kind: "app" },
  { id: "historie", illustration: "/illustrations/historie.jpg", tint: "#fff1c7", status: "tested", kind: "app" },
  { id: "naturfag", illustration: "/illustrations/naturfag.jpg", tint: "#cdefe2", status: "tested", kind: "app" },
  { id: "geografi", illustration: "/illustrations/geografi.jpg", tint: "#d4e9fa", status: "tested", kind: "app" },
  { id: "musik", illustration: "/illustrations/musik.jpg", tint: "#dcd4fa", status: "tested", kind: "app" },
  { id: "skrivevaerksted", illustration: "/illustrations/skriv.jpg", tint: "#ffdcd0", status: "tested", kind: "app" },
  { id: "ugeplan", illustration: "/illustrations/ugeplan.jpg", tint: "#fff1c7", status: "tested", kind: "app" },
];

export function toolById(id: string): ToolDef | undefined {
  return TOOLS.find((t) => t.id === id);
}

export const CORE_TWELVE: ToolId[] = [
  "tidstager",
  "brainbreak",
  "grupper",
  "pladsplan",
  "boghylden",
  "skriveraes",
  "videovisning",
  "navnehjul",
  "tavle",
  "klassequiz",
  "klassevaeg",
  "normalsider",
];

export const EXTRA_TOOLS: ToolId[] = [
  "lydmaaler",
  "trafiklys",
  "tjekliste",
  "taleliste",
  "afstemning",
  "ordsky",
  "exitticket",
  "terninger",
];

export const SUBJECT_TOOLS: ToolId[] = ["dansk", "sprog", "historie", "naturfag", "geografi", "musik", "skrivevaerksted"];

export const LESSON_TOOLS: ToolId[] = [...CORE_TWELVE, ...EXTRA_TOOLS, ...SUBJECT_TOOLS, "numio"];

export const PREP_TOOLS: ToolId[] = ["lektionsflow", "ugeplan", "numio"];

export type HubCategory = "core" | "class" | "subjects" | "prep";

export function hubCategory(id: ToolId): HubCategory {
  if ((CORE_TWELVE as ToolId[]).includes(id)) return "core";
  if ((SUBJECT_TOOLS as ToolId[]).includes(id)) return "subjects";
  if ((PREP_TOOLS as ToolId[]).includes(id)) return "prep";
  return "class";
}
