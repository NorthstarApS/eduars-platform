export type ToolLanding = {
  slug: string;
  toolPath: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  body: string[];
  cta: string;
};

export const TOOL_LANDINGS: ToolLanding[] = [
  {
    slug: "tidstager",
    toolPath: "/klasse/tidstager/",
    title: "Tidstager til undervisning | Eduars",
    description: "En tidstager til klassen med nedtælling, stationer og dagsplan. Kører lokalt i browseren.",
    h1: "Tidstager til klassen",
    lead: "Hold styr på tiden, når klassen arbejder, skifter station eller skal nå en fælles afslutning.",
    body: [
      "Tidstageren kan køre nedtælling, stationer, dagsplan, stopur og interval. Læreren ser tiden stort på tavlen.",
      "Værktøjet gemmer ikke elevdata på en server. Det er et lokalt klasseværktøj.",
    ],
    cta: "Åbn tidstageren",
  },
  {
    slug: "navnehjul",
    toolPath: "/klasse/navnehjul/",
    title: "Navnehjul til klassen | Eduars",
    description: "Drej et navnehjul og træk en elev. Navnene kommer fra klasselisten i browseren.",
    h1: "Navnehjul",
    lead: "Når klassen skal have en tilfældig tur, kan læreren dreje hjulet med elevernes navne.",
    body: [
      "Hjulet bruger den lokale klasseliste. Trukne navne kan udelades, indtil læreren nulstiller.",
      "Der oprettes ingen elevkonto.",
    ],
    cta: "Åbn navnehjulet",
  },
  {
    slug: "grupper",
    toolPath: "/klasse/grupper/",
    title: "Gruppedeling i klassen | Eduars",
    description: "Del elever i tilfældige grupper med regler for hvem der må være sammen eller hver for sig.",
    h1: "Grupper i klassen",
    lead: "Lav grupper efter størrelse eller antal, og lås de grupper, der skal blive.",
    body: [
      "Hvis reglerne ikke kan lade sig gøre, forklarer værktøjet hvorfor i stedet for at gætte.",
      "Grupperne kan vises på tavlen og udskrives.",
    ],
    cta: "Åbn grupper",
  },
  {
    slug: "pladsplan",
    toolPath: "/klasse/pladsplan/",
    title: "Pladsplan til klasseværelset | Eduars",
    description: "Lav en pladsplan med borde, sæt elever på plads og udskriv planen.",
    h1: "Pladsplan",
    lead: "Fordel pladserne i rummet, så læreren kan se, hvem der sidder hvor.",
    body: [
      "Læreren kan lave et gitter, tilføje borde og flytte dem. Planen gemmes i browseren.",
      "Udskrift viser selve planen uden klasseværktøjets menuer.",
    ],
    cta: "Åbn pladsplanen",
  },
  {
    slug: "klassequiz",
    toolPath: "/klasse/klassequiz/",
    title: "Klassequiz med kode | Eduars",
    description: "Lav en quiz, vis en kode, og lad eleverne svare fra deres egne enheder.",
    h1: "Klassequiz",
    lead: "Stil spørgsmål på tavlen. Eleverne deltager med en kort kode uden at oprette en konto.",
    body: [
      "Læreren kan bruge færdige quizzer eller gemme sine egne i browseren og spille dem igen.",
      "Live-rummet ligger lokalt på den maskine, der kører appen, og udløber af sig selv.",
    ],
    cta: "Åbn klassequiz",
  },
  {
    slug: "normalsider",
    toolPath: "/klasse/normalsider/",
    title: "Normalsider og bogstavtælling | Eduars",
    description: "Tæl bogstaver i tekst, PDF og Word. 1 normalside er 1.300 bogstaver.",
    h1: "Normalsider",
    lead: "Se hvor mange normalsider en tekst fylder, når alle bogstaver tæller, også æ, ø og å.",
    body: [
      "Mellemrum, tal og tegn tæller ikke. Tekster lægges sammen, før der afrundes.",
      "Filer bliver på lærerens enhed.",
    ],
    cta: "Åbn normalsider",
  },
  {
    slug: "dansk-ordklasser",
    toolPath: "/klasse/dansk/",
    title: "Ordklasser og stavning i dansk | Eduars",
    description: "Øv navneord, udsagnsord og stavning på tavlen sammen med klassen.",
    h1: "Dansk: ordklasser og stavning",
    lead: "Vis en sætning, lad klassen finde ordklassen, eller vælg den rigtige stavemåde.",
    body: [
      "Øvelserne er lavet til en fælles gennemgang i timen, ikke til en elevkonto.",
      "Matematik ligger i Numio. Dansk-rummet erstatter ikke Numio.",
    ],
    cta: "Åbn dansk",
  },
  {
    slug: "historie-tidslinje",
    toolPath: "/klasse/historie/",
    title: "Historisk tidslinje til klassen | Eduars",
    description: "Sæt danske historiske begivenheder i rækkefølge på en tidslinje.",
    h1: "Tidslinje i historie",
    lead: "Klassen kan flytte begivenheder, indtil rækkefølgen passer, og derefter tjekke årstallene.",
    body: [
      "Tidslinjen dækker udvalgte begivenheder fra vikingetid til befrielsen.",
      "Det er et tavleværktøj til fælles samtale.",
    ],
    cta: "Åbn tidslinjen",
  },
];

export function landingBySlug(slug: string): ToolLanding | undefined {
  return TOOL_LANDINGS.find((item) => item.slug === slug);
}
