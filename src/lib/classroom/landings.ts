import type { Locale } from "../site";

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

export type ToolLandingIndex = {
  title: string;
  description: string;
  h1: string;
  lead: string;
  note: string;
  kicker: string;
  allTools: string;
  pageNote: string;
  breadcrumb: string;
};

const daIndex: ToolLandingIndex = {
  title: "Klasseværktøjer | Eduars",
  description: "Offentlige sider om Eduars klasseværktøjer. Teksten er på dansk. Der oplyses ingen søgevolumener.",
  h1: "Klasseværktøjer",
  lead: "Korte danske sider om de værktøjer, der har deres egen søgeintention. Selve rummene ligger bag login-fri, lokal klasse-app og er noindex.",
  note: "Søgevolumener er ikke oplyst. Numio beholder sine eksisterende adresser, blandt andet /numio/.",
  kicker: "Klasseværktøj",
  allTools: "Alle klasseværktøjer",
  pageNote: "Siden oplyser ingen søgevolumen. Canonical peger på denne lokale offentlige adresse. Private klasserum er noindex.",
  breadcrumb: "Værktøjer",
};

const enIndex: ToolLandingIndex = {
  title: "Classroom tools | Eduars",
  description: "Public pages about Eduars classroom tools. No search volumes are stated.",
  h1: "Classroom tools",
  lead: "Short pages about the tools that have their own search intent. The rooms themselves sit in the login-free local classroom app and are noindex.",
  note: "Search volumes are not stated. Numio keeps its existing addresses, including /numio/.",
  kicker: "Classroom tool",
  allTools: "All classroom tools",
  pageNote: "This page states no search volume. Canonical points to this local public address. Private classrooms are noindex.",
  breadcrumb: "Tools",
};

const deIndex: ToolLandingIndex = {
  title: "Klassenwerkzeuge | Eduars",
  description: "Öffentliche Seiten zu den Eduars-Klassenwerkzeugen. Es werden keine Suchvolumina genannt.",
  h1: "Klassenwerkzeuge",
  lead: "Kurze Seiten zu den Werkzeugen mit eigener Suchintention. Die Räume selbst liegen in der anmeldefreien lokalen Klassen-App und sind noindex.",
  note: "Suchvolumina werden nicht genannt. Numio behält seine bestehenden Adressen, unter anderem /numio/.",
  kicker: "Klassenwerkzeug",
  allTools: "Alle Klassenwerkzeuge",
  pageNote: "Die Seite nennt kein Suchvolumen. Canonical zeigt auf diese lokale öffentliche Adresse. Private Klassenräume sind noindex.",
  breadcrumb: "Werkzeuge",
};

const svIndex: ToolLandingIndex = {
  title: "Klassverktyg | Eduars",
  description: "Offentliga sidor om Eduars klassverktyg. Inga sökvolymer anges.",
  h1: "Klassverktyg",
  lead: "Korta sidor om de verktyg som har en egen sökintention. Själva rummen ligger i den inloggningsfria lokala klassappen och är noindex.",
  note: "Sökvolymer anges inte. Numio behåller sina befintliga adresser, bland annat /numio/.",
  kicker: "Klassverktyg",
  allTools: "Alla klassverktyg",
  pageNote: "Sidan anger ingen sökvolym. Canonical pekar på den här lokala offentliga adressen. Privata klassrum är noindex.",
  breadcrumb: "Verktyg",
};

const nbIndex: ToolLandingIndex = {
  title: "Klasseverktøy | Eduars",
  description: "Offentlige sider om Eduars klasseverktøy. Ingen søkevolumer oppgis.",
  h1: "Klasseverktøy",
  lead: "Korte sider om verktøyene som har sin egen søkeintensjon. Selve rommene ligger i den innloggingsfrie lokale klasseappen og er noindex.",
  note: "Søkevolumer oppgis ikke. Numio beholder sine eksisterende adresser, blant annet /numio/.",
  kicker: "Klasseverktøy",
  allTools: "Alle klasseverktøy",
  pageNote: "Siden oppgir ingen søkevolum. Canonical peker på denne lokale offentlige adressen. Private klasserom er noindex.",
  breadcrumb: "Verktøy",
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

const enLandings: Record<string, Omit<ToolLanding, "slug" | "toolPath">> = {
  tidstager: {
    title: "Classroom timer for teaching | Eduars",
    description: "A classroom timer with countdown, stations and a day plan. It runs locally in the browser.",
    h1: "Classroom timer",
    lead: "Keep track of time when the class works, changes station or needs a shared ending.",
    body: [
      "The timer can run countdown, stations, a day plan, a stopwatch and intervals. The teacher sees the time large on the board.",
      "The tool does not store pupil data on a server. It is a local classroom tool.",
    ],
    cta: "Open the timer",
  },
  navnehjul: {
    title: "Name wheel for the class | Eduars",
    description: "Spin a name wheel and draw a pupil. The names come from the class list in the browser.",
    h1: "Name wheel",
    lead: "When the class needs a random turn, the teacher can spin the wheel with the pupils’ names.",
    body: [
      "The wheel uses the local class list. Drawn names can be left out until the teacher resets.",
      "No pupil account is created.",
    ],
    cta: "Open the name wheel",
  },
  grupper: {
    title: "Group split in the class | Eduars",
    description: "Split pupils into random groups with rules for who may sit together or apart.",
    h1: "Groups in the class",
    lead: "Make groups by size or count, and lock the groups that should stay.",
    body: [
      "If the rules cannot be met, the tool explains why instead of guessing.",
      "The groups can be shown on the board and printed.",
    ],
    cta: "Open groups",
  },
  pladsplan: {
    title: "Seating plan for the classroom | Eduars",
    description: "Make a seating plan with tables, place pupils and print the plan.",
    h1: "Seating plan",
    lead: "Arrange the seats in the room so the teacher can see who sits where.",
    body: [
      "The teacher can make a grid, add tables and move them. The plan is saved in the browser.",
      "Print shows the plan itself without the classroom tool menus.",
    ],
    cta: "Open the seating plan",
  },
  klassequiz: {
    title: "Class quiz with a code | Eduars",
    description: "Make a quiz, show a code, and let pupils answer from their own devices.",
    h1: "Class quiz",
    lead: "Ask questions on the board. Pupils join with a short code without creating an account.",
    body: [
      "The teacher can use ready quizzes or save their own in the browser and play them again.",
      "The live room stays local on the machine that runs the app, and it expires by itself.",
    ],
    cta: "Open class quiz",
  },
  normalsider: {
    title: "Standard pages and letter count | Eduars",
    description: "Count letters in text, PDF and Word. One standard page is 1,300 letters.",
    h1: "Standard pages",
    lead: "See how many standard pages a text fills when every letter counts, including æ, ø and å.",
    body: [
      "Spaces, numbers and punctuation do not count. Texts are added together before rounding.",
      "Files stay on the teacher’s device.",
    ],
    cta: "Open standard pages",
  },
  "dansk-ordklasser": {
    title: "Word classes and spelling in Danish | Eduars",
    description: "Practise nouns, verbs and spelling on the board with the class.",
    h1: "Danish: word classes and spelling",
    lead: "Show a sentence, let the class find the word class, or choose the correct spelling.",
    body: [
      "The exercises are made for a shared review in the lesson, not for a pupil account.",
      "Mathematics lives in Numio. The Danish room does not replace Numio.",
    ],
    cta: "Open Danish",
  },
  "historie-tidslinje": {
    title: "Historical timeline for the class | Eduars",
    description: "Put Danish historical events in order on a timeline.",
    h1: "Timeline in history",
    lead: "The class can move events until the order fits, and then check the years.",
    body: [
      "The timeline covers selected events from the Viking age to the liberation.",
      "It is a board tool for shared conversation.",
    ],
    cta: "Open the timeline",
  },
};

const deLandings: Record<string, Omit<ToolLanding, "slug" | "toolPath">> = {
  tidstager: {
    title: "Zeitmesser für den Unterricht | Eduars",
    description: "Ein Zeitmesser für die Klasse mit Countdown, Stationen und Tagesplan. Läuft lokal im Browser.",
    h1: "Zeitmesser für die Klasse",
    lead: "Behalten Sie die Zeit im Blick, wenn die Klasse arbeitet, die Station wechselt oder ein gemeinsames Ende braucht.",
    body: [
      "Der Zeitmesser kann Countdown, Stationen, Tagesplan, Stoppuhr und Intervall. Die Lehrkraft sieht die Zeit groß an der Tafel.",
      "Das Werkzeug speichert keine Schülerdaten auf einem Server. Es ist ein lokales Klassenwerkzeug.",
    ],
    cta: "Zeitmesser öffnen",
  },
  navnehjul: {
    title: "Namensrad für die Klasse | Eduars",
    description: "Drehen Sie ein Namensrad und ziehen Sie eine Schülerin oder einen Schüler. Die Namen kommen aus der Klassenliste im Browser.",
    h1: "Namensrad",
    lead: "Wenn die Klasse eine zufällige Reihenfolge braucht, kann die Lehrkraft das Rad mit den Namen drehen.",
    body: [
      "Das Rad nutzt die lokale Klassenliste. Gezogene Namen können ausgelassen werden, bis die Lehrkraft zurücksetzt.",
      "Es wird kein Schülerkonto angelegt.",
    ],
    cta: "Namensrad öffnen",
  },
  grupper: {
    title: "Gruppeneinteilung in der Klasse | Eduars",
    description: "Teilen Sie Schülerinnen und Schüler in zufällige Gruppen mit Regeln, wer zusammen oder getrennt sein darf.",
    h1: "Gruppen in der Klasse",
    lead: "Bilden Sie Gruppen nach Größe oder Anzahl, und sperren Sie die Gruppen, die bleiben sollen.",
    body: [
      "Wenn die Regeln nicht erfüllbar sind, erklärt das Werkzeug warum, statt zu raten.",
      "Die Gruppen können an der Tafel gezeigt und gedruckt werden.",
    ],
    cta: "Gruppen öffnen",
  },
  pladsplan: {
    title: "Sitzplan für das Klassenzimmer | Eduars",
    description: "Erstellen Sie einen Sitzplan mit Tischen, setzen Sie die Klasse und drucken Sie den Plan.",
    h1: "Sitzplan",
    lead: "Verteilen Sie die Plätze im Raum, damit die Lehrkraft sieht, wer wo sitzt.",
    body: [
      "Die Lehrkraft kann ein Raster anlegen, Tische hinzufügen und sie verschieben. Der Plan wird im Browser gespeichert.",
      "Der Druck zeigt den Plan selbst ohne die Menüs des Klassenwerkzeugs.",
    ],
    cta: "Sitzplan öffnen",
  },
  klassequiz: {
    title: "Klassenquiz mit Code | Eduars",
    description: "Erstellen Sie ein Quiz, zeigen Sie einen Code, und lassen Sie die Klasse von den eigenen Geräten antworten.",
    h1: "Klassenquiz",
    lead: "Stellen Sie Fragen an der Tafel. Die Klasse nimmt mit einem kurzen Code teil, ohne ein Konto anzulegen.",
    body: [
      "Die Lehrkraft kann fertige Quizze nutzen oder eigene im Browser speichern und erneut spielen.",
      "Der Live-Raum bleibt lokal auf dem Rechner, der die App ausführt, und läuft von selbst ab.",
    ],
    cta: "Klassenquiz öffnen",
  },
  normalsider: {
    title: "Normseiten und Buchstabenzählung | Eduars",
    description: "Zählen Sie Buchstaben in Text, PDF und Word. Eine Normseite sind 1.300 Buchstaben.",
    h1: "Normseiten",
    lead: "Sehen Sie, wie viele Normseiten ein Text füllt, wenn jeder Buchstabe zählt, auch æ, ø und å.",
    body: [
      "Leerzeichen, Zahlen und Zeichen zählen nicht. Texte werden addiert, bevor gerundet wird.",
      "Dateien bleiben auf dem Gerät der Lehrkraft.",
    ],
    cta: "Normseiten öffnen",
  },
  "dansk-ordklasser": {
    title: "Wortarten und Rechtschreibung im Dänischen | Eduars",
    description: "Üben Sie Nomen, Verben und Rechtschreibung an der Tafel mit der Klasse.",
    h1: "Dänisch: Wortarten und Rechtschreibung",
    lead: "Zeigen Sie einen Satz, lassen Sie die Klasse die Wortart finden oder die richtige Schreibweise wählen.",
    body: [
      "Die Übungen sind für eine gemeinsame Besprechung in der Stunde gemacht, nicht für ein Schülerkonto.",
      "Mathematik liegt in Numio. Der Dänisch-Raum ersetzt Numio nicht.",
    ],
    cta: "Dänisch öffnen",
  },
  "historie-tidslinje": {
    title: "Historische Zeitleiste für die Klasse | Eduars",
    description: "Ordnen Sie dänische historische Ereignisse auf einer Zeitleiste.",
    h1: "Zeitleiste in Geschichte",
    lead: "Die Klasse kann Ereignisse verschieben, bis die Reihenfolge stimmt, und danach die Jahreszahlen prüfen.",
    body: [
      "Die Zeitleiste umfasst ausgewählte Ereignisse von der Wikingerzeit bis zur Befreiung.",
      "Es ist ein Tafelwerkzeug für das gemeinsame Gespräch.",
    ],
    cta: "Zeitleiste öffnen",
  },
};

const svLandings: Record<string, Omit<ToolLanding, "slug" | "toolPath">> = {
  tidstager: {
    title: "Tidtagare för undervisning | Eduars",
    description: "En tidtagare för klassen med nedräkning, stationer och dagsplan. Körs lokalt i webbläsaren.",
    h1: "Tidtagare för klassen",
    lead: "Håll koll på tiden när klassen arbetar, byter station eller ska nå ett gemensamt slut.",
    body: [
      "Tidtagaren kan köra nedräkning, stationer, dagsplan, stoppur och intervall. Läraren ser tiden stort på tavlan.",
      "Verktyget sparar inte elevdata på en server. Det är ett lokalt klassverktyg.",
    ],
    cta: "Öppna tidtagaren",
  },
  navnehjul: {
    title: "Namnhjul för klassen | Eduars",
    description: "Snurra ett namnhjul och dra en elev. Namnen kommer från klasslistan i webbläsaren.",
    h1: "Namnhjul",
    lead: "När klassen ska ha en slumpmässig tur kan läraren snurra hjulet med elevernas namn.",
    body: [
      "Hjulet använder den lokala klasslistan. Dragda namn kan utelämnas tills läraren nollställer.",
      "Inget elevkonto skapas.",
    ],
    cta: "Öppna namnhjulet",
  },
  grupper: {
    title: "Gruppindelning i klassen | Eduars",
    description: "Dela elever i slumpmässiga grupper med regler för vem som får vara tillsammans eller isär.",
    h1: "Grupper i klassen",
    lead: "Gör grupper efter storlek eller antal, och lås de grupper som ska stanna.",
    body: [
      "Om reglerna inte går att uppfylla förklarar verktyget varför i stället för att gissa.",
      "Grupperna kan visas på tavlan och skrivas ut.",
    ],
    cta: "Öppna grupper",
  },
  pladsplan: {
    title: "Sittplan för klassrummet | Eduars",
    description: "Gör en sittplan med bord, placera elever och skriv ut planen.",
    h1: "Sittplan",
    lead: "Fördela platserna i rummet så att läraren kan se vem som sitter var.",
    body: [
      "Läraren kan göra ett rutnät, lägga till bord och flytta dem. Planen sparas i webbläsaren.",
      "Utskrift visar själva planen utan klassverktygets menyer.",
    ],
    cta: "Öppna sittplanen",
  },
  klassequiz: {
    title: "Klassquiz med kod | Eduars",
    description: "Gör ett quiz, visa en kod och låt eleverna svara från sina egna enheter.",
    h1: "Klassquiz",
    lead: "Ställ frågor på tavlan. Eleverna deltar med en kort kod utan att skapa ett konto.",
    body: [
      "Läraren kan använda färdiga quiz eller spara sina egna i webbläsaren och spela dem igen.",
      "Liverummet ligger lokalt på den maskin som kör appen och går ut av sig självt.",
    ],
    cta: "Öppna klassquiz",
  },
  normalsider: {
    title: "Normalsidor och bokstavsräkning | Eduars",
    description: "Räkna bokstäver i text, PDF och Word. En normalsida är 1 300 bokstäver.",
    h1: "Normalsidor",
    lead: "Se hur många normalsidor en text fyller när alla bokstäver räknas, även æ, ø och å.",
    body: [
      "Mellanslag, siffror och tecken räknas inte. Texter läggs ihop innan avrundning.",
      "Filer stannar på lärarens enhet.",
    ],
    cta: "Öppna normalsidor",
  },
  "dansk-ordklasser": {
    title: "Ordklasser och stavning i danska | Eduars",
    description: "Öva substantiv, verb och stavning på tavlan tillsammans med klassen.",
    h1: "Danska: ordklasser och stavning",
    lead: "Visa en mening, låt klassen hitta ordklassen eller välja rätt stavning.",
    body: [
      "Övningarna är gjorda för en gemensam genomgång i lektionen, inte för ett elevkonto.",
      "Matematik ligger i Numio. Danskrummet ersätter inte Numio.",
    ],
    cta: "Öppna danska",
  },
  "historie-tidslinje": {
    title: "Historisk tidslinje för klassen | Eduars",
    description: "Sätt danska historiska händelser i ordning på en tidslinje.",
    h1: "Tidslinje i historia",
    lead: "Klassen kan flytta händelser tills ordningen stämmer och därefter kontrollera årtalen.",
    body: [
      "Tidslinjen täcker utvalda händelser från vikingatid till befrielsen.",
      "Det är ett tavleverktyg för gemensamt samtal.",
    ],
    cta: "Öppna tidslinjen",
  },
};

const nbLandings: Record<string, Omit<ToolLanding, "slug" | "toolPath">> = {
  tidstager: {
    title: "Tidtaker for undervisning | Eduars",
    description: "En tidtaker for klassen med nedtelling, stasjoner og dagsplan. Kjører lokalt i nettleseren.",
    h1: "Tidtaker for klassen",
    lead: "Hold styr på tiden når klassen arbeider, bytter stasjon eller skal nå en felles avslutning.",
    body: [
      "Tidtakeren kan kjøre nedtelling, stasjoner, dagsplan, stoppeklokke og intervall. Læreren ser tiden stort på tavlen.",
      "Verktøyet lagrer ikke elevdata på en server. Det er et lokalt klasseverktøy.",
    ],
    cta: "Åpne tidtakeren",
  },
  navnehjul: {
    title: "Navnehjul for klassen | Eduars",
    description: "Drei et navnehjul og trekk en elev. Navnene kommer fra klasselisten i nettleseren.",
    h1: "Navnehjul",
    lead: "Når klassen skal ha en tilfeldig tur, kan læreren dreie hjulet med elevenes navn.",
    body: [
      "Hjulet bruker den lokale klasselisten. Trukne navn kan utelates til læreren nullstiller.",
      "Ingen elevkonto opprettes.",
    ],
    cta: "Åpne navnehjulet",
  },
  grupper: {
    title: "Gruppedeling i klassen | Eduars",
    description: "Del elever i tilfeldige grupper med regler for hvem som kan være sammen eller hver for seg.",
    h1: "Grupper i klassen",
    lead: "Lag grupper etter størrelse eller antall, og lås gruppene som skal bli.",
    body: [
      "Hvis reglene ikke kan oppfylles, forklarer verktøyet hvorfor i stedet for å gjette.",
      "Gruppene kan vises på tavlen og skrives ut.",
    ],
    cta: "Åpne grupper",
  },
  pladsplan: {
    title: "Plassplan for klasserommet | Eduars",
    description: "Lag en plassplan med bord, sett elever på plass og skriv ut planen.",
    h1: "Plassplan",
    lead: "Fordel plassene i rommet slik at læreren kan se hvem som sitter hvor.",
    body: [
      "Læreren kan lage et rutenett, legge til bord og flytte dem. Planen lagres i nettleseren.",
      "Utskrift viser selve planen uten klasseverktøyets menyer.",
    ],
    cta: "Åpne plassplanen",
  },
  klassequiz: {
    title: "Klassequiz med kode | Eduars",
    description: "Lag en quiz, vis en kode og la elevene svare fra sine egne enheter.",
    h1: "Klassequiz",
    lead: "Still spørsmål på tavlen. Elevene deltar med en kort kode uten å opprette en konto.",
    body: [
      "Læreren kan bruke ferdige quizzer eller lagre sine egne i nettleseren og spille dem igjen.",
      "Liverommet ligger lokalt på maskinen som kjører appen, og utløper av seg selv.",
    ],
    cta: "Åpne klassequiz",
  },
  normalsider: {
    title: "Normalsider og bokstavtelling | Eduars",
    description: "Tell bokstaver i tekst, PDF og Word. Én normalside er 1 300 bokstaver.",
    h1: "Normalsider",
    lead: "Se hvor mange normalsider en tekst fyller når alle bokstaver teller, også æ, ø og å.",
    body: [
      "Mellomrom, tall og tegn teller ikke. Tekster legges sammen før avrunding.",
      "Filer blir på lærerens enhet.",
    ],
    cta: "Åpne normalsider",
  },
  "dansk-ordklasser": {
    title: "Ordklasser og staving i dansk | Eduars",
    description: "Øv substantiv, verb og staving på tavlen sammen med klassen.",
    h1: "Dansk: ordklasser og staving",
    lead: "Vis en setning, la klassen finne ordklassen eller velge riktig stavemåte.",
    body: [
      "Øvelsene er laget for en felles gjennomgang i timen, ikke for en elevkonto.",
      "Matematikk ligger i Numio. Danskrommet erstatter ikke Numio.",
    ],
    cta: "Åpne dansk",
  },
  "historie-tidslinje": {
    title: "Historisk tidslinje for klassen | Eduars",
    description: "Sett danske historiske hendelser i rekkefølge på en tidslinje.",
    h1: "Tidslinje i historie",
    lead: "Klassen kan flytte hendelser til rekkefølgen stemmer, og deretter sjekke årstallene.",
    body: [
      "Tidslinjen dekker utvalgte hendelser fra vikingtid til frigjøringen.",
      "Det er et tavleverktøy for felles samtale.",
    ],
    cta: "Åpne tidslinjen",
  },
};

const INDEX: Record<Locale, ToolLandingIndex> = {
  "da-dk": daIndex,
  "en-gb": enIndex,
  "de-de": deIndex,
  "sv-se": svIndex,
  "nb-no": nbIndex,
};

const BY_LOCALE: Record<Locale, Record<string, Omit<ToolLanding, "slug" | "toolPath">> | null> = {
  "da-dk": null,
  "en-gb": enLandings,
  "de-de": deLandings,
  "sv-se": svLandings,
  "nb-no": nbLandings,
};

export function toolLandingIndex(locale: Locale): ToolLandingIndex {
  return INDEX[locale];
}

export function landingsFor(locale: Locale): ToolLanding[] {
  return TOOL_LANDINGS.map((item) => localizeLanding(item, locale));
}

export function landingBySlug(slug: string, locale: Locale = "da-dk"): ToolLanding | undefined {
  const base = TOOL_LANDINGS.find((item) => item.slug === slug);
  if (!base) return undefined;
  return localizeLanding(base, locale);
}

function localizeLanding(base: ToolLanding, locale: Locale): ToolLanding {
  const pack = BY_LOCALE[locale];
  if (!pack) return base;
  const translated = pack[base.slug];
  if (!translated) return base;
  return { ...base, ...translated };
}
