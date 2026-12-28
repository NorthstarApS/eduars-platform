export type WordClass = "navneord" | "udsagnsord" | "tillægsord" | "kendeord" | "biord";

export type WordItem = { word: string; cls: WordClass };

export const WORD_CLASS_ROUNDS: { sentence: string; words: WordItem[] }[] = [
  {
    sentence: "Den røde kat løber hurtigt.",
    words: [
      { word: "Den", cls: "kendeord" },
      { word: "røde", cls: "tillægsord" },
      { word: "kat", cls: "navneord" },
      { word: "løber", cls: "udsagnsord" },
      { word: "hurtigt", cls: "biord" },
    ],
  },
  {
    sentence: "Et lille barn sover stille.",
    words: [
      { word: "Et", cls: "kendeord" },
      { word: "lille", cls: "tillægsord" },
      { word: "barn", cls: "navneord" },
      { word: "sover", cls: "udsagnsord" },
      { word: "stille", cls: "biord" },
    ],
  },
  {
    sentence: "De gamle træer står højt.",
    words: [
      { word: "De", cls: "kendeord" },
      { word: "gamle", cls: "tillægsord" },
      { word: "træer", cls: "navneord" },
      { word: "står", cls: "udsagnsord" },
      { word: "højt", cls: "biord" },
    ],
  },
];

export const SPELLING_ITEMS: { prompt: string; options: string[]; correct: number }[] = [
  { prompt: "Hvilken stavemåde er rigtig?", options: ["sykel", "cykel", "sikkel", "cykkel"], correct: 1 },
  { prompt: "Hvilken stavemåde er rigtig?", options: ["gjort", "gjordt", "gjortt", "gjortte"], correct: 0 },
  { prompt: "Hvilken stavemåde er rigtig?", options: ["interresant", "interesant", "interessant", "intressant"], correct: 2 },
  { prompt: "Hvilken stavemåde er rigtig?", options: ["nødvendig", "nødvendigtig", "nødvendi", "nødvændig"], correct: 0 },
  { prompt: "Hvilken stavemåde er rigtig?", options: ["bibliotek", "bibiliotek", "bibleotek", "bibliotheck"], correct: 0 },
];

export const LANGUAGE_ITEMS: { lang: "en" | "de"; da: string; options: string[]; correct: number }[] = [
  { lang: "en", da: "skole", options: ["school", "shop", "shoe", "sheep"], correct: 0 },
  { lang: "en", da: "ven", options: ["fan", "friend", "front", "fruit"], correct: 1 },
  { lang: "en", da: "bog", options: ["bag", "book", "boot", "boat"], correct: 1 },
  { lang: "en", da: "vand", options: ["wind", "wood", "water", "winter"], correct: 2 },
  { lang: "de", da: "skole", options: ["Schule", "Schuh", "Schaf", "Schiff"], correct: 0 },
  { lang: "de", da: "ven", options: ["Wind", "Freund", "Frau", "Früh"], correct: 1 },
  { lang: "de", da: "bog", options: ["Buch", "Bauch", "Bach", "Busch"], correct: 0 },
  { lang: "de", da: "vand", options: ["Wald", "Wasser", "Wetter", "Winter"], correct: 1 },
];

export const HISTORY_EVENTS: { id: string; year: number; title: string }[] = [
  { id: "viking", year: 800, title: "Vikingetiden tager fart" },
  { id: "kristen", year: 965, title: "Harald Blåtand kristner Danmark" },
  { id: "union", year: 1397, title: "Kalmarunionen" },
  { id: "reform", year: 1536, title: "Reformationen i Danmark" },
  { id: "enev", year: 1660, title: "Enevælden indføres" },
  { id: "grundlov", year: 1849, title: "Grundloven" },
  { id: "besat", year: 1940, title: "Danmark bliver besat" },
  { id: "befri", year: 1945, title: "Befrielsen" },
];

export function historyInOrder(ids: string[]): boolean {
  const years = ids.map((id) => HISTORY_EVENTS.find((e) => e.id === id)?.year ?? 0);
  return years.every((year, i) => i === 0 || year >= years[i - 1]);
}

export const SCIENCE_SORT: { name: string; group: "pattedyr" | "fugl" | "fisk" | "insekt" }[] = [
  { name: "Ræv", group: "pattedyr" },
  { name: "Solsort", group: "fugl" },
  { name: "Ørred", group: "fisk" },
  { name: "Bi", group: "insekt" },
  { name: "Hare", group: "pattedyr" },
  { name: "Ugle", group: "fugl" },
  { name: "Sild", group: "fisk" },
  { name: "Myre", group: "insekt" },
];

export const FOOD_CHAIN = ["Græs", "Græshoppe", "Frø", "Snog", "Musvåge"];

export const GEO_PLACES: { city: string; region: string }[] = [
  { city: "Aalborg", region: "Nordjylland" },
  { city: "Aarhus", region: "Midtjylland" },
  { city: "Odense", region: "Syddanmark" },
  { city: "Roskilde", region: "Sjælland" },
  { city: "København", region: "Hovedstaden" },
  { city: "Esbjerg", region: "Syddanmark" },
  { city: "Randers", region: "Midtjylland" },
  { city: "Hillerød", region: "Hovedstaden" },
];

export const GEO_REGIONS = ["Nordjylland", "Midtjylland", "Syddanmark", "Sjælland", "Hovedstaden"] as const;

export const MUSIC_NOTES: { name: string; beats: number }[] = [
  { name: "Helnode", beats: 4 },
  { name: "Halvnode", beats: 2 },
  { name: "Fjerdedelsnode", beats: 1 },
  { name: "Ottendedelsnode", beats: 0.5 },
];

export const MUSIC_PITCHES = ["C", "D", "E", "F", "G", "A", "H"] as const;

export function scoreWordClass(picked: Record<string, WordClass>, words: WordItem[]): number {
  return words.filter((w) => picked[w.word] === w.cls).length;
}
