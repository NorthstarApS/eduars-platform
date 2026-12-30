import type { UiLang } from "./themes";

export const DND_I18N_VERIFIED: Record<UiLang, boolean> = {
  da: false,
  en: false,
  de: false,
  sv: false,
  nb: false,
};

export type DndCopy = {
  undo: string;
  redo: string;
  snapOn: string;
  snapOff: string;
  snapToggle: string;
  dragHandle: string;
  resizeHandle: string;
  bringToFront: string;
  zoomReset: string;
  zoomIn: string;
  zoomOut: string;
  paletteTitle: string;
  paletteDragHint: string;
  paletteEmptyFavs: string;
  paletteEmptyRecent: string;
  boardDropHint: string;
  boardKeyboardHint: string;
  boardWidgetAdded: string;
  boardWidgetMoved: string;
  boardWidgetResized: string;
  boardWidgetDeleted: string;
  boardUndoApplied: string;
  boardRedoApplied: string;
  seatingDropUnplaced: string;
  seatingUnplacedDropHint: string;
  seatingSwapHint: string;
  seatingLockSeat: string;
  seatingUnlockSeat: string;
  seatingSeatLockedNotice: string;
  seatingStudentPlaced: string;
  seatingStudentSwapped: string;
  seatingStudentUnplaced: string;
  seatingDeskMoved: string;
  seatingClassroomMode: string;
  seatingEditMode: string;
  seatingPresentScreen: string;
  seatingPickedStudent: string;
  seatingCancelPick: string;
  seatingKeyboardHint: string;
  seatingAllPlaced: string;
  seatingRemoveSelected: string;
  seatingPlacedCount: string;
  seatingLockedCount: string;
  seatingDeleteRule: string;
};

const da: DndCopy = {
  undo: "Fortryd",
  redo: "Gentag",
  snapOn: "Magnet til",
  snapOff: "Magnet fra",
  snapToggle: "Slå magnet-justering til eller fra",
  dragHandle: "Træk for at flytte",
  resizeHandle: "Træk for at ændre størrelse",
  bringToFront: "Læg forrest",
  zoomReset: "Nulstil zoom til 100 %",
  zoomIn: "Zoom ind",
  zoomOut: "Zoom ud",
  paletteTitle: "Tilføj widget",
  paletteDragHint: "Klik eller træk direkte ind på tavlen",
  paletteEmptyFavs: "Klik på stjernen ved en widget for at gemme den som favorit.",
  paletteEmptyRecent: "Dine senest brugte widgets vises her.",
  boardDropHint: "Slip widget her på tavlen",
  boardKeyboardHint: "Piletaster flytter valgt widget · Alt+pile ændrer størrelse · Ctrl+Z fortryder",
  boardWidgetAdded: "Widget tilføjet til tavlen",
  boardWidgetMoved: "Widget flyttet",
  boardWidgetResized: "Widget-størrelse ændret",
  boardWidgetDeleted: "Widget slettet",
  boardUndoApplied: "Sidste handling fortrudt",
  boardRedoApplied: "Handling gentaget",
  seatingDropUnplaced: "Slip her for at fjerne fra plads",
  seatingUnplacedDropHint: "Træk elever til borde — eller træk tilbage hertil",
  seatingSwapHint: "Slip på et optaget bord for at bytte plads",
  seatingLockSeat: "Lås plads",
  seatingUnlockSeat: "Lås plads op",
  seatingSeatLockedNotice: "Pladsen er låst — lås den op for at flytte eller bytte.",
  seatingStudentPlaced: "Elev placeret på bord",
  seatingStudentSwapped: "Elever byttede plads",
  seatingStudentUnplaced: "Elev flyttet tilbage til ikke-placerede",
  seatingDeskMoved: "Bord flyttet",
  seatingClassroomMode: "Klassevisning",
  seatingEditMode: "Rediger plan",
  seatingPresentScreen: "Vis på storskærm",
  seatingPickedStudent: "Valgt elev — klik på et bord eller brug tastatur for at placere",
  seatingCancelPick: "Annuller valg",
  seatingKeyboardHint: "Træk borde og elever med mus/touch · Piletaster flytter valgt bord · Ctrl+Z fortryder",
  seatingAllPlaced: "Alle elever er placeret.",
  seatingRemoveSelected: "Slet valgt bord",
  seatingPlacedCount: "placeret",
  seatingLockedCount: "låst",
  seatingDeleteRule: "Fjern regel",
};

const en: DndCopy = {
  undo: "Undo",
  redo: "Redo",
  snapOn: "Snap on",
  snapOff: "Snap off",
  snapToggle: "Toggle snap alignment guides",
  dragHandle: "Drag to move",
  resizeHandle: "Drag to resize",
  bringToFront: "Bring to front",
  zoomReset: "Reset zoom to 100%",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  paletteTitle: "Add widget",
  paletteDragHint: "Click or drag directly onto the board",
  paletteEmptyFavs: "Click the star on any widget to pin it as a favorite.",
  paletteEmptyRecent: "Your recently used widgets appear here.",
  boardDropHint: "Drop widget onto the board",
  boardKeyboardHint: "Arrow keys move selected widget · Alt+Arrows resize · Ctrl+Z undoes",
  boardWidgetAdded: "Widget added to board",
  boardWidgetMoved: "Widget moved",
  boardWidgetResized: "Widget resized",
  boardWidgetDeleted: "Widget removed",
  boardUndoApplied: "Undid last change",
  boardRedoApplied: "Redid change",
  seatingDropUnplaced: "Drop here to unseat student",
  seatingUnplacedDropHint: "Drag students onto desks — or drag back here",
  seatingSwapHint: "Drop onto an occupied desk to swap seats",
  seatingLockSeat: "Lock seat",
  seatingUnlockSeat: "Unlock seat",
  seatingSeatLockedNotice: "This seat is locked — unlock it to move or swap.",
  seatingStudentPlaced: "Student placed at desk",
  seatingStudentSwapped: "Students swapped seats",
  seatingStudentUnplaced: "Student returned to unplaced list",
  seatingDeskMoved: "Desk moved",
  seatingClassroomMode: "Classroom view",
  seatingEditMode: "Edit plan",
  seatingPresentScreen: "Show on screen",
  seatingPickedStudent: "Student selected — click a desk or use keyboard to place",
  seatingCancelPick: "Cancel selection",
  seatingKeyboardHint: "Drag desks and students with mouse/touch · Arrow keys move selected desk · Ctrl+Z undoes",
  seatingAllPlaced: "All students are seated.",
  seatingRemoveSelected: "Remove selected desk",
  seatingPlacedCount: "seated",
  seatingLockedCount: "locked",
  seatingDeleteRule: "Remove rule",
};

const de: DndCopy = {
  undo: "Rückgängig",
  redo: "Wiederholen",
  snapOn: "Einrasten an",
  snapOff: "Einrasten aus",
  snapToggle: "Ausrichtungshilfen ein- oder ausschalten",
  dragHandle: "Zum Verschieben ziehen",
  resizeHandle: "Zum Skalieren ziehen",
  bringToFront: "In den Vordergrund",
  zoomReset: "Zoom auf 100 % zurücksetzen",
  zoomIn: "Vergrößern",
  zoomOut: "Verkleinern",
  paletteTitle: "Widget hinzufügen",
  paletteDragHint: "Klicken oder direkt auf die Tafel ziehen",
  paletteEmptyFavs: "Klicke auf den Stern bei einem Widget, um es als Favorit zu speichern.",
  paletteEmptyRecent: "Deine zuletzt genutzten Widgets erscheinen hier.",
  boardDropHint: "Widget auf der Tafel ablegen",
  boardKeyboardHint: "Pfeiltasten verschieben · Alt+Pfeile skalieren · Strg+Z macht rückgängig",
  boardWidgetAdded: "Widget zur Tafel hinzugefügt",
  boardWidgetMoved: "Widget verschoben",
  boardWidgetResized: "Widget-Größe geändert",
  boardWidgetDeleted: "Widget entfernt",
  boardUndoApplied: "Letzte Aktion rückgängig gemacht",
  boardRedoApplied: "Aktion wiederholt",
  seatingDropUnplaced: "Hier ablegen, um Platz zu räumen",
  seatingUnplacedDropHint: "Schüler auf Tische ziehen — oder hierher zurück",
  seatingSwapHint: "Auf besetzten Tisch ziehen, um Plätze zu tauschen",
  seatingLockSeat: "Platz sperren",
  seatingUnlockSeat: "Platz entsperren",
  seatingSeatLockedNotice: "Dieser Platz ist gesperrt — zum Ändern zuerst entsperren.",
  seatingStudentPlaced: "Schüler am Tisch platziert",
  seatingStudentSwapped: "Schüler haben Plätze getauscht",
  seatingStudentUnplaced: "Schüler zurück in die Liste verschoben",
  seatingDeskMoved: "Tisch verschoben",
  seatingClassroomMode: "Klassenansicht",
  seatingEditMode: "Plan bearbeiten",
  seatingPresentScreen: "Auf Großbild zeigen",
  seatingPickedStudent: "Schüler ausgewählt — Tisch anklicken zum Platzieren",
  seatingCancelPick: "Auswahl abbrechen",
  seatingKeyboardHint: "Tische & Schüler per Maus/Touch ziehen · Pfeiltasten verschieben Tisch · Strg+Z rückgängig",
  seatingAllPlaced: "Alle Schüler sind platziert.",
  seatingRemoveSelected: "Ausgewählten Tisch entfernen",
  seatingPlacedCount: "platziert",
  seatingLockedCount: "gesperrt",
  seatingDeleteRule: "Regel entfernen",
};

const sv: DndCopy = {
  undo: "Ångra",
  redo: "Gör om",
  snapOn: "Fästlinjer på",
  snapOff: "Fästlinjer av",
  snapToggle: "Slå på eller av fästlinjer",
  dragHandle: "Dra för att flytta",
  resizeHandle: "Dra för att ändra storlek",
  bringToFront: "Lägg främst",
  zoomReset: "Återställ zoom till 100 %",
  zoomIn: "Zooma in",
  zoomOut: "Zooma ut",
  paletteTitle: "Lägg till widget",
  paletteDragHint: "Klicka eller dra direkt in på tavlan",
  paletteEmptyFavs: "Klicka på stjärnan vid en widget för att spara den som favorit.",
  paletteEmptyRecent: "Dina senast använda widgets visas här.",
  boardDropHint: "Släpp widget på tavlan",
  boardKeyboardHint: "Piltangenter flyttar vald widget · Alt+pilar ändrar storlek · Ctrl+Z ångrar",
  boardWidgetAdded: "Widget tillagd på tavlan",
  boardWidgetMoved: "Widget flyttad",
  boardWidgetResized: "Widget-storlek ändrad",
  boardWidgetDeleted: "Widget borttagen",
  boardUndoApplied: "Senaste åtgärd ångrad",
  boardRedoApplied: "Åtgärd gjord igen",
  seatingDropUnplaced: "Släpp här för att ta bort från plats",
  seatingUnplacedDropHint: "Dra elever till bänkar — eller dra tillbaka hit",
  seatingSwapHint: "Släpp på en upptagen bänk för att byta plats",
  seatingLockSeat: "Lås plats",
  seatingUnlockSeat: "Lås upp plats",
  seatingSeatLockedNotice: "Platsen är låst — lås upp den för att flytta eller byta.",
  seatingStudentPlaced: "Elev placerad vid bänk",
  seatingStudentSwapped: "Elever bytte plats",
  seatingStudentUnplaced: "Elev flyttad tillbaka till oplacerade",
  seatingDeskMoved: "Bänk flyttad",
  seatingClassroomMode: "Klassrumsvy",
  seatingEditMode: "Redigera plan",
  seatingPresentScreen: "Visa på stor skärm",
  seatingPickedStudent: "Elev vald — klicka på en bänk för att placera",
  seatingCancelPick: "Avbryt val",
  seatingKeyboardHint: "Dra bänkar och elever med mus/touch · Piltangenter flyttar bänk · Ctrl+Z ångrar",
  seatingAllPlaced: "Alla elever är placerade.",
  seatingRemoveSelected: "Ta bort vald bänk",
  seatingPlacedCount: "placerade",
  seatingLockedCount: "låsta",
  seatingDeleteRule: "Ta bort regel",
};

const nb: DndCopy = {
  undo: "Angre",
  redo: "Gjør om",
  snapOn: "Festelinjer på",
  snapOff: "Festelinjer av",
  snapToggle: "Slå av eller på festelinjer",
  dragHandle: "Dra for å flytte",
  resizeHandle: "Dra for å endre størrelse",
  bringToFront: "Legg fremst",
  zoomReset: "Tilbakestill zoom til 100 %",
  zoomIn: "Zoom inn",
  zoomOut: "Zoom ut",
  paletteTitle: "Legg til widget",
  paletteDragHint: "Klikk eller dra direkte inn på tavlen",
  paletteEmptyFavs: "Klikk på stjernen ved en widget for å lagre den som favoritt.",
  paletteEmptyRecent: "Dine sist brukte widgets vises her.",
  boardDropHint: "Slipp widget på tavlen",
  boardKeyboardHint: "Piltaster flytter valgt widget · Alt+piler endrer størrelse · Ctrl+Z angrer",
  boardWidgetAdded: "Widget lagt til på tavlen",
  boardWidgetMoved: "Widget flyttet",
  boardWidgetResized: "Widget-størrelse endret",
  boardWidgetDeleted: "Widget slettet",
  boardUndoApplied: "Siste handling angret",
  boardRedoApplied: "Handling gjort om",
  seatingDropUnplaced: "Slipp her for å fjerne fra plass",
  seatingUnplacedDropHint: "Dra elever til pulter — eller dra tilbake hit",
  seatingSwapHint: "Slipp på en opptatt pult for å bytte plass",
  seatingLockSeat: "Lås plass",
  seatingUnlockSeat: "Lås opp plass",
  seatingSeatLockedNotice: "Plassen er låst — lås den opp for å flytte eller bytte.",
  seatingStudentPlaced: "Elev plassert på pult",
  seatingStudentSwapped: "Elever byttet plass",
  seatingStudentUnplaced: "Elev flyttet tilbake til uplasserte",
  seatingDeskMoved: "Pult flyttet",
  seatingClassroomMode: "Klasseromsvisning",
  seatingEditMode: "Rediger plan",
  seatingPresentScreen: "Vis på storskjerm",
  seatingPickedStudent: "Elev valgt — klikk på en pult for å plassere",
  seatingCancelPick: "Avbryt valg",
  seatingKeyboardHint: "Dra pulter og elever med mus/touch · Piltaster flytter pult · Ctrl+Z angrer",
  seatingAllPlaced: "Alle elever er plassert.",
  seatingRemoveSelected: "Slett valgt pult",
  seatingPlacedCount: "plassert",
  seatingLockedCount: "låst",
  seatingDeleteRule: "Fjern regel",
};

const PACKS: Record<UiLang, DndCopy> = { da, en, de, sv, nb };

export function dndMessages(lang: UiLang): DndCopy {
  return PACKS[lang] ?? da;
}
