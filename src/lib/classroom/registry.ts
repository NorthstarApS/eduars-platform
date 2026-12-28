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
  { id: "tidstager", illustration: "/illustrations/v2/tidstager.svg", tint: "#fce3da", status: "tested", kind: "app" },
  { id: "brainbreak", illustration: "/illustrations/v2/brainbreak.svg", tint: "#f7e1ef", status: "tested", kind: "app" },
  { id: "grupper", illustration: "/illustrations/v2/grupper.svg", tint: "#daf1e7", status: "tested", kind: "app" },
  { id: "pladsplan", illustration: "/illustrations/v2/pladsplan.svg", tint: "#fbf0cf", status: "tested", kind: "app" },
  { id: "boghylden", illustration: "/illustrations/v2/boghylden.svg", tint: "#fbf0cf", status: "tested", kind: "app" },
  { id: "skriveraes", illustration: "/illustrations/v2/skriveraes.svg", tint: "#dcecf9", status: "tested", kind: "app" },
  { id: "videovisning", illustration: "/illustrations/v2/videovisning.svg", tint: "#f7e1ef", status: "tested", kind: "app" },
  { id: "navnehjul", illustration: "/illustrations/v2/navnehjul.svg", tint: "#e9e4fb", status: "tested", kind: "app" },
  { id: "tavle", illustration: "/illustrations/v2/tavle.svg", tint: "#daf1e7", status: "tested", kind: "app" },
  { id: "klassequiz", illustration: "/illustrations/v2/klassequiz.svg", tint: "#fbf0cf", status: "tested", kind: "app" },
  { id: "klassevaeg", illustration: "/illustrations/v2/klassevaeg.svg", tint: "#fce3da", status: "tested", kind: "app" },
  { id: "normalsider", illustration: "/illustrations/v2/normalsider.svg", tint: "#dcecf9", status: "tested", kind: "app" },
  { id: "numio", illustration: "/illustrations/numio-mark.png", tint: "#e9e4fb", status: "tested", kind: "external", href: "/numio/" },
  { id: "lektionsflow", illustration: "/illustrations/v2/lektionsflow.svg", tint: "#e9e4fb", status: "tested", kind: "app" },
  { id: "lydmaaler", illustration: "/illustrations/v2/lydmaaler.svg", tint: "#fce3da", status: "functionally-implemented", kind: "app" },
  { id: "trafiklys", illustration: "/illustrations/v2/trafiklys.svg", tint: "#daf1e7", status: "tested", kind: "app" },
  { id: "tjekliste", illustration: "/illustrations/v2/tjekliste.svg", tint: "#fbf0cf", status: "tested", kind: "app" },
  { id: "taleliste", illustration: "/illustrations/v2/taleliste.svg", tint: "#dcecf9", status: "tested", kind: "app" },
  { id: "afstemning", illustration: "/illustrations/v2/afstemning.svg", tint: "#fce3da", status: "tested", kind: "app" },
  { id: "ordsky", illustration: "/illustrations/v2/ordsky.svg", tint: "#e9e4fb", status: "tested", kind: "app" },
  { id: "exitticket", illustration: "/illustrations/v2/exitticket.svg", tint: "#dcecf9", status: "tested", kind: "app" },
  { id: "terninger", illustration: "/illustrations/v2/terninger.svg", tint: "#f7e1ef", status: "tested", kind: "app" },
  { id: "dansk", illustration: "/illustrations/v2/dansk.svg", tint: "#dcecf9", status: "tested", kind: "app" },
  { id: "sprog", illustration: "/illustrations/v2/sprog.svg", tint: "#e9e4fb", status: "tested", kind: "app" },
  { id: "historie", illustration: "/illustrations/v2/historie.svg", tint: "#fbf0cf", status: "tested", kind: "app" },
  { id: "naturfag", illustration: "/illustrations/v2/naturfag.svg", tint: "#daf1e7", status: "tested", kind: "app" },
  { id: "geografi", illustration: "/illustrations/v2/geografi.svg", tint: "#dcecf9", status: "tested", kind: "app" },
  { id: "musik", illustration: "/illustrations/v2/musik.svg", tint: "#e9e4fb", status: "tested", kind: "app" },
  { id: "skrivevaerksted", illustration: "/illustrations/v2/skrivevaerksted.svg", tint: "#fce3da", status: "tested", kind: "app" },
  { id: "ugeplan", illustration: "/illustrations/v2/ugeplan.svg", tint: "#fbf0cf", status: "tested", kind: "app" },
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
