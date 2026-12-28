export type Passage = { id: string; title: string; text: string; level: "short" | "medium" | "long" };

export const PASSAGES: Passage[] = [
  {
    id: "broen",
    title: "Broen over åen",
    level: "short",
    text: "Ænderne sover under broen. Børnene rører ved det kolde gelænder og tæller bølgerne. En måge skriger højt.",
  },
  {
    id: "groed",
    title: "Rødgrød med fløde",
    level: "short",
    text: "Rødgrød med fløde smager sødt. Søren øser forsigtigt, så saften ikke løber over kanten. Alle griner, da skeen rammer gulvet.",
  },
  {
    id: "skoven",
    title: "Morgenskov",
    level: "medium",
    text: "Lyset falder mellem bøgene. Vi følger stien, hvor rødderne ligger som små broer. En spætte banker et sted over os, og luften lugter af vådt løv og jord.",
  },
  {
    id: "vaerksted",
    title: "Værkstedet",
    level: "medium",
    text: "Høvlen glider. Spånerne krøller sig som gult hår. Læreren viser, hvordan man måler to gange, før man savner. Vi skriver mål med blyant, så træet ikke får unødige mærker.",
  },
  {
    id: "havnen",
    title: "Havnen i blæst",
    level: "long",
    text: "Tovene slår mod pullerterne, og mågerne hænger i vinden. En fisker løfter en kasse med blåmuslinger. Børnene tæller master og gætter, hvilket skib der kommer først hjem. Ældre folk sidder i læ bag et skur og drikker kaffe af termokander. Saltet sætter sig i håret, og alle går hjem med røde kinder.",
  },
  {
    id: "cirkus",
    title: "Cirkus på marken",
    level: "long",
    text: "Teltet dufter af savsmuld. En klovn taber tre kugler og samler dem op, som om det var meningen. Hesten går i ring, og trommen slår takt. Bagefter køber vi sodavand og sidder i græsset, mens solen synker bag den røde dug.",
  },
];

export type KeyMark = "pending" | "ok" | "bad" | "current";

export function marksFor(target: string, typed: string): KeyMark[] {
  return Array.from(target).map((ch, i) => {
    if (i === typed.length) return "current";
    if (i > typed.length) return "pending";
    return typed[i] === ch ? "ok" : "bad";
  });
}

export function progress(target: string, typed: string): number {
  if (!target.length) return 0;
  let ok = 0;
  for (let i = 0; i < typed.length && i < target.length; i++) if (typed[i] === target[i]) ok++;
  return ok / target.length;
}

export function wpm(correctChars: number, elapsedMs: number): number {
  if (elapsedMs < 400) return 0;
  const words = correctChars / 5;
  return words / (elapsedMs / 60000);
}

export function accuracy(correct: number, typed: number): number {
  if (typed <= 0) return 1;
  return correct / typed;
}

export const VEHICLES = [
  { id: "plane", src: "/illustrations/vehicle-plane.jpg", label: "Fly" },
  { id: "car", src: "/illustrations/vehicle-car.jpg", label: "Bil" },
  { id: "boat", src: "/illustrations/vehicle-boat.jpg", label: "Båd" },
  { id: "rocket", src: "/illustrations/vehicle-rocket.jpg", label: "Raket" },
  { id: "bike", src: "/illustrations/vehicle-bike.jpg", label: "Cykel" },
] as const;
