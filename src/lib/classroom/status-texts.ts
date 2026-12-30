import type { UiLang } from "./themes";

// Status and error texts that used to be Danish in every language. Kept apart from i18n.ts to avoid conflicts
// between tracks. de/sv/nb await editorial review.

type SimTexts = {
  joined: (n: number) => string;
  answered: (n: number) => string;
  nothingToAnswer: string;
  noneToDisconnect: string;
  disconnected: (name: string) => string;
  disconnectFailed: string;
  noneToReconnect: string;
  reconnected: (name: string) => string;
  reconnectFailed: string;
  examples: string;
};

const SIM: Record<UiLang, SimTexts> = {
  da: {
    joined: (n) => `${n} simulerede elever er tilsluttet.`,
    answered: (n) => `${n} elever har svaret.`,
    nothingToAnswer: "Ingen live-aktivitet at svare på endnu.",
    noneToDisconnect: "Ingen elev at afbryde.",
    disconnected: (name) => `${name} er afbrudt. Læreren kan stadig se eleven.`,
    disconnectFailed: "Afbrydelse mislykkedes.",
    noneToReconnect: "Ingen elev at genforbinde.",
    reconnected: (name) => `${name} er forbundet igen som den samme elev.`,
    reconnectFailed: "Genforbindelse mislykkedes.",
    examples: "De tre visninger nedenfor er kun eksempler. Listen i lærerens rum viser alle tilsluttede elever.",
  },
  en: {
    joined: (n) => `${n} simulated students have joined.`,
    answered: (n) => `${n} students have answered.`,
    nothingToAnswer: "There is no live activity to answer yet.",
    noneToDisconnect: "There is no student to disconnect.",
    disconnected: (name) => `${name} is disconnected. The teacher can still see the student.`,
    disconnectFailed: "Could not disconnect the student.",
    noneToReconnect: "There is no student to reconnect.",
    reconnected: (name) => `${name} is connected again as the same student.`,
    reconnectFailed: "Could not reconnect the student.",
    examples: "The three views below are only examples. The list in the teacher's room shows every student who has joined.",
  },
  de: {
    joined: (n) => `${n} simulierte Lernende sind verbunden.`,
    answered: (n) => `${n} Lernende haben geantwortet.`,
    nothingToAnswer: "Es gibt noch keine Live-Aktivität zum Beantworten.",
    noneToDisconnect: "Niemand kann getrennt werden.",
    disconnected: (name) => `${name} ist getrennt. Die Lehrkraft sieht den Namen weiterhin.`,
    disconnectFailed: "Trennen fehlgeschlagen.",
    noneToReconnect: "Niemand kann wieder verbunden werden.",
    reconnected: (name) => `${name} ist wieder als dieselbe Person verbunden.`,
    reconnectFailed: "Wiederverbinden fehlgeschlagen.",
    examples: "Die drei Ansichten unten sind nur Beispiele. Die Liste im Raum der Lehrkraft zeigt alle verbundenen Lernenden.",
  },
  sv: {
    joined: (n) => `${n} simulerade elever är anslutna.`,
    answered: (n) => `${n} elever har svarat.`,
    nothingToAnswer: "Det finns ingen liveaktivitet att svara på ännu.",
    noneToDisconnect: "Det finns ingen elev att koppla från.",
    disconnected: (name) => `${name} är frånkopplad. Läraren kan fortfarande se eleven.`,
    disconnectFailed: "Det gick inte att koppla från eleven.",
    noneToReconnect: "Det finns ingen elev att återansluta.",
    reconnected: (name) => `${name} är ansluten igen som samma elev.`,
    reconnectFailed: "Det gick inte att återansluta eleven.",
    examples: "De tre vyerna nedan är bara exempel. Listan i lärarens rum visar alla anslutna elever.",
  },
  nb: {
    joined: (n) => `${n} simulerte elever er koblet til.`,
    answered: (n) => `${n} elever har svart.`,
    nothingToAnswer: "Det er ingen direkteaktivitet å svare på ennå.",
    noneToDisconnect: "Det er ingen elev å koble fra.",
    disconnected: (name) => `${name} er koblet fra. Læreren kan fortsatt se eleven.`,
    disconnectFailed: "Kunne ikke koble fra eleven.",
    noneToReconnect: "Det er ingen elev å koble til igjen.",
    reconnected: (name) => `${name} er koblet til igjen som samme elev.`,
    reconnectFailed: "Kunne ikke koble til eleven igjen.",
    examples: "De tre visningene nedenfor er bare eksempler. Listen i lærerens rom viser alle tilkoblede elever.",
  },
};

export function simTexts(lang: UiLang): SimTexts {
  return SIM[lang] ?? SIM.da;
}

const RECONNECTING: Record<UiLang, string> = {
  da: "Genopretter forbindelse…",
  en: "Reconnecting…",
  de: "Verbindung wird wiederhergestellt…",
  sv: "Återansluter…",
  nb: "Kobler til igjen…",
};

export function reconnectingText(lang: UiLang): string {
  return RECONNECTING[lang] ?? RECONNECTING.da;
}

/** The server and the save logic report these in Danish. They are translated where they are shown. */
const NOTICES: Record<string, Record<Exclude<UiLang, "da">, string>> = {
  "Ugyldige data blev afvist. Tidligere gemte data er bevaret.": {
    en: "Invalid data was rejected. Your previously saved data is kept.",
    de: "Ungültige Daten wurden abgelehnt. Die zuvor gespeicherten Daten sind erhalten.",
    sv: "Ogiltiga data avvisades. Tidigare sparade data finns kvar.",
    nb: "Ugyldige data ble avvist. Tidligere lagrede data er beholdt.",
  },
  "Kunne ikke gemme valget. Dine lokale ændringer er stadig bevaret.": {
    en: "Could not save your choice. Your local changes are still kept.",
    de: "Die Auswahl konnte nicht gespeichert werden. Deine lokalen Änderungen sind weiterhin erhalten.",
    sv: "Det gick inte att spara valet. Dina lokala ändringar finns kvar.",
    nb: "Kunne ikke lagre valget. De lokale endringene dine er fortsatt beholdt.",
  },
  "En anden er logget ind i denne browser. Dine seneste ændringer er gemt her og venter, til du logger ind igen.": {
    en: "Somebody else is signed in in this browser. Your latest changes are kept here until you sign in again.",
    de: "In diesem Browser ist jemand anderes angemeldet. Deine letzten Änderungen bleiben hier erhalten, bis du dich wieder anmeldest.",
    sv: "Någon annan är inloggad i den här webbläsaren. Dina senaste ändringar finns kvar här tills du loggar in igen.",
    nb: "Noen andre er logget inn i denne nettleseren. De siste endringene dine er lagret her til du logger inn igjen.",
  },
};

export function noticeText(message: string | null, lang: UiLang): string | null {
  if (!message || lang === "da") return message;
  return NOTICES[message]?.[lang] ?? message;
}

const DETAIL_WORDS: Record<Exclude<UiLang, "da">, Record<string, string>> = {
  en: { elever: "students", trin: "steps", tegn: "characters", "spørgsmål": "questions", tjekliste: "checklist items", "Brain Break-favoritter": "Brain Break favourites", "videoforløb": "video lesson" },
  de: { elever: "Lernende", trin: "Schritte", tegn: "Zeichen", "spørgsmål": "Fragen", tjekliste: "Checklistenpunkte", "Brain Break-favoritter": "Brain-Break-Favoriten", "videoforløb": "Videolektion" },
  sv: { elever: "elever", trin: "steg", tegn: "tecken", "spørgsmål": "frågor", tjekliste: "punkter i checklistan", "Brain Break-favoritter": "Brain Break-favoriter", "videoforløb": "videolektion" },
  nb: { elever: "elever", trin: "trinn", tegn: "tegn", "spørgsmål": "spørsmål", tjekliste: "punkter i sjekklisten", "Brain Break-favoritter": "Brain Break-favoritter", "videoforløb": "videoopplegg" },
};

/** Guest material summaries look like "3 elever" or "2 tjekliste, videoforløb". */
export function guestDetailText(detail: string, lang: UiLang): string {
  if (lang === "da") return detail;
  return detail
    .split(", ")
    .map((part) => {
      const [, count = "", word = part] = part.match(/^(\d+ )?(.*)$/) ?? [];
      return `${count}${DETAIL_WORDS[lang]?.[word] ?? word}`;
    })
    .join(", ");
}

const CONNECTED: Record<UiLang, string> = { da: "forbundet", en: "connected", de: "verbunden", sv: "anslutna", nb: "tilkoblet" };

/** "Elever i rummet (35 · 34 forbundet · Elev 01 afbrudt)". One wording everywhere, so two counts never disagree. */
export function studentCountText(
  students: Array<{ name: string; connected?: boolean }>,
  live: Record<string, string>,
  lang: UiLang,
  withNames = false,
): string {
  const away = students.filter((student) => student.connected === false);
  const parts = [String(students.length)];
  if (away.length) parts.push(`${students.length - away.length} ${CONNECTED[lang] ?? CONNECTED.da}`);
  if (away.length && withNames) parts.push(`${away.map((student) => student.name).join(", ")} ${live.disconnected}`);
  return `${live.studentsHere} (${parts.join(" · ")})`;
}

const TOO_MANY: Record<UiLang, string> = {
  da: "Der er for mange forsøg lige nu. Vent et minut, og prøv igen.",
  en: "Too many attempts right now. Wait a minute and try again.",
  de: "Zu viele Versuche. Warte eine Minute und versuche es noch einmal.",
  sv: "För många försök just nu. Vänta en minut och försök igen.",
  nb: "For mange forsøk akkurat nå. Vent et minutt og prøv igjen.",
};

export function tooManyText(lang: UiLang): string {
  return TOO_MANY[lang] ?? TOO_MANY.da;
}

const NOT_SENT: Record<UiLang, string> = {
  da: "Det blev ikke sendt. Prøv igen. Det, du har skrevet, er her stadig.",
  en: "It was not sent. Try again. What you wrote is still here.",
  de: "Das wurde nicht gesendet. Versuche es noch einmal. Dein Text ist noch da.",
  sv: "Det skickades inte. Försök igen. Det du har skrivit finns kvar.",
  nb: "Det ble ikke sendt. Prøv igjen. Det du har skrevet, er fortsatt her.",
};

export function notSentText(lang: UiLang): string {
  return NOT_SENT[lang] ?? NOT_SENT.da;
}
