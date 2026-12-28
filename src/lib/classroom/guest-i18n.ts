import type { UiLang } from "./themes";

export type GuestCopy = {
  title: string;
  body: string;
  materials: string;
  accountMaterials: string;
  saveAll: string;
  saveSelected: string;
  keepBoth: string;
  rename: string;
  renameLabel: string;
  skip: string;
  cancel: string;
  retry: string;
  resume: string;
  conflict: string;
  emptyAccount: string;
  pending: string;
  migrating: string;
  failed: string;
  cancelled: string;
  classes: string;
  boards: string;
  lessons: string;
  pages: string;
  quizzes: string;
  none: string;
};

const da: GuestCopy = {
  title: "Gæstens materialer er ikke gemt på kontoen",
  body: "Du har arbejdet uden login. Materialerne ligger kun i denne browser, indtil serveren har bekræftet. Kontoens egne klasser og tavler bliver ikke overskrevet. Intet gæstearbejde slettes, før gemningen er bekræftet.",
  materials: "Gæstens materialer",
  accountMaterials: "Allerede på kontoen",
  saveAll: "Gem alle",
  saveSelected: "Gem valgte",
  keepBoth: "Behold begge",
  rename: "Omdøb",
  renameLabel: "Nyt navn",
  skip: "Spring over",
  cancel: "Annuller",
  retry: "Prøv igen",
  resume: "Fortsæt gæstemigrering",
  conflict: "Navnet findes allerede på kontoen. Vælg behold begge eller omdøb.",
  emptyAccount: "Kontoen har endnu ingen klasser eller tavler.",
  pending: "Ikke gemt — vælg først",
  migrating: "Gemmer gæstens materialer…",
  failed: "Migreringen blev ikke bekræftet. Gæstens materialer ligger stadig i browseren.",
  cancelled: "Migreringen er annulleret. Gæstens materialer ligger stadig i browseren.",
  classes: "Klasser",
  boards: "Tavler",
  lessons: "Lektioner",
  pages: "Normalsider",
  quizzes: "Quizzer",
  none: "Ingen",
};

const en: GuestCopy = {
  title: "The guest materials are not saved on the account",
  body: "You worked without signing in. The materials stay in this browser until the server confirms. The account’s own classes and boards are not overwritten. Guest work is not deleted until the save is confirmed.",
  materials: "Guest materials",
  accountMaterials: "Already on the account",
  saveAll: "Save all",
  saveSelected: "Save selected",
  keepBoth: "Keep both",
  rename: "Rename",
  renameLabel: "New name",
  skip: "Skip",
  cancel: "Cancel",
  retry: "Try again",
  resume: "Continue guest migration",
  conflict: "This name already exists on the account. Keep both or rename.",
  emptyAccount: "The account has no classes or boards yet.",
  pending: "Not saved — choose first",
  migrating: "Saving guest materials…",
  failed: "The migration was not confirmed. The guest materials are still in this browser.",
  cancelled: "Migration cancelled. The guest materials are still in this browser.",
  classes: "Classes",
  boards: "Boards",
  lessons: "Lessons",
  pages: "Normal pages",
  quizzes: "Quizzes",
  none: "None",
};

const de: GuestCopy = {
  title: "Die Gastmaterialien sind nicht auf dem Konto gespeichert",
  body: "Sie haben ohne Anmeldung gearbeitet. Die Materialien bleiben in diesem Browser, bis der Server bestätigt. Eigene Klassen und Tafeln des Kontos werden nicht überschrieben. Gastarbeit wird erst nach bestätigtem Speichern entfernt.",
  materials: "Gastmaterialien",
  accountMaterials: "Bereits auf dem Konto",
  saveAll: "Alles speichern",
  saveSelected: "Auswahl speichern",
  keepBoth: "Beide behalten",
  rename: "Umbenennen",
  renameLabel: "Neuer Name",
  skip: "Überspringen",
  cancel: "Abbrechen",
  retry: "Erneut versuchen",
  resume: "Gastmigration fortsetzen",
  conflict: "Der Name existiert bereits auf dem Konto. Beide behalten oder umbenennen.",
  emptyAccount: "Das Konto hat noch keine Klassen oder Tafeln.",
  pending: "Nicht gespeichert — zuerst wählen",
  migrating: "Gastmaterialien werden gespeichert…",
  failed: "Die Migration wurde nicht bestätigt. Die Gastmaterialien liegen noch in diesem Browser.",
  cancelled: "Migration abgebrochen. Die Gastmaterialien liegen noch in diesem Browser.",
  classes: "Klassen",
  boards: "Tafeln",
  lessons: "Lektionen",
  pages: "Normseiten",
  quizzes: "Quizze",
  none: "Keine",
};

const sv: GuestCopy = {
  title: "Gästens material är inte sparat på kontot",
  body: "Du har arbetat utan inloggning. Materialet ligger kvar i den här webbläsaren tills servern har bekräftat. Kontots egna klasser och tavlor skrivs inte över. Gästarbete raderas inte förrän sparningen är bekräftad.",
  materials: "Gästens material",
  accountMaterials: "Redan på kontot",
  saveAll: "Spara alla",
  saveSelected: "Spara valda",
  keepBoth: "Behåll båda",
  rename: "Byt namn",
  renameLabel: "Nytt namn",
  skip: "Hoppa över",
  cancel: "Avbryt",
  retry: "Försök igen",
  resume: "Fortsätt gästmigrering",
  conflict: "Namnet finns redan på kontot. Behåll båda eller byt namn.",
  emptyAccount: "Kontot har inga klasser eller tavlor ännu.",
  pending: "Inte sparat — välj först",
  migrating: "Sparar gästens material…",
  failed: "Migreringen bekräftades inte. Gästens material ligger kvar i webbläsaren.",
  cancelled: "Migreringen avbröts. Gästens material ligger kvar i webbläsaren.",
  classes: "Klasser",
  boards: "Tavlor",
  lessons: "Lektioner",
  pages: "Normalsidor",
  quizzes: "Quiz",
  none: "Inga",
};

const nb: GuestCopy = {
  title: "Gjestens materialer er ikke lagret på kontoen",
  body: "Du har arbeidet uten innlogging. Materialene ligger i denne nettleseren til serveren har bekreftet. Kontoens egne klasser og tavler blir ikke overskrevet. Gjestearbeid slettes ikke før lagringen er bekreftet.",
  materials: "Gjestens materialer",
  accountMaterials: "Allerede på kontoen",
  saveAll: "Lagre alle",
  saveSelected: "Lagre valgte",
  keepBoth: "Behold begge",
  rename: "Gi nytt navn",
  renameLabel: "Nytt navn",
  skip: "Hopp over",
  cancel: "Avbryt",
  retry: "Prøv igjen",
  resume: "Fortsett gjestmigrering",
  conflict: "Navnet finnes allerede på kontoen. Behold begge eller gi nytt navn.",
  emptyAccount: "Kontoen har ingen klasser eller tavler ennå.",
  pending: "Ikke lagret — velg først",
  migrating: "Lagrer gjestens materialer…",
  failed: "Migreringen ble ikke bekreftet. Gjestens materialer ligger fortsatt i nettleseren.",
  cancelled: "Migreringen er avbrutt. Gjestens materialer ligger fortsatt i nettleseren.",
  classes: "Klasser",
  boards: "Tavler",
  lessons: "Leksjoner",
  pages: "Normalsider",
  quizzes: "Quizzer",
  none: "Ingen",
};

const PACK: Record<UiLang, GuestCopy> = { da, en, de, sv, nb };

export function guestCopy(lang: UiLang): GuestCopy {
  return PACK[lang] ?? da;
}
