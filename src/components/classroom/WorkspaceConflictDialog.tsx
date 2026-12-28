import type { UiLang } from "../../lib/classroom/themes";
import type { DiscardedLocalBackup, WorkspaceConflict } from "../../lib/classroom/workspace-conflict";

type Copy = {
  title: string;
  lead: string;
  localLabel: string;
  serverLabel: string;
  classes: string;
  boards: string;
  lessons: string;
  quizzes: string;
  stations: string;
  keepLocal: string;
  merge: string;
  useServer: string;
  busy: string;
  backupNotice: string;
  discardedBanner: string;
  restoreBtn: string;
  dismissBtn: string;
};

const DA: Copy = {
  title: "Gemmekonflikt — dine lokale ændringer er bevaret",
  lead: "Arbejdsrummet blev ændret på en anden fane eller enhed, siden du sidst synkroniserede. Intet er overskrevet. Vælg hvordan du vil fortsætte:",
  localLabel: "Din lokale version",
  serverLabel: "Serverens version",
  classes: "Klasser",
  boards: "Tavler",
  lessons: "Lektioner",
  quizzes: "Quizzer",
  stations: "Stationsplaner",
  keepLocal: "Behold mine lokale ændringer",
  merge: "Flet lokale og serverændringer",
  useServer: "Brug serverens version (gem lokal kopi)",
  busy: "Gemmer valg...",
  backupNotice: "En lokal sikkerhedskopi gemmes i browseren, indtil konflikten er løst.",
  discardedBanner: "Du valgte serverens version. Din tidligere lokale kopi kan stadig gendannes:",
  restoreBtn: "Gendan lokal kopi",
  dismissBtn: "Fjern kopi",
};

const EN: Copy = {
  title: "Save conflict — your local changes are preserved",
  lead: "The workspace was updated in another tab or device since your last sync. Nothing was overwritten. Choose how to proceed:",
  localLabel: "Your local version",
  serverLabel: "Server version",
  classes: "Classes",
  boards: "Boards",
  lessons: "Lessons",
  quizzes: "Quizzes",
  stations: "Station plans",
  keepLocal: "Keep my local changes",
  merge: "Merge local and server changes",
  useServer: "Use server version (keep local backup)",
  busy: "Saving resolution...",
  backupNotice: "A local recovery backup is kept in your browser until this conflict is resolved.",
  discardedBanner: "You switched to the server version. Your previous local copy can still be restored:",
  restoreBtn: "Restore local copy",
  dismissBtn: "Dismiss backup",
};

// de/sv/nb copy is a technical translation and has NOT been editorially verified by native speakers.
const DE: Copy = {
  "title": "Speicherkonflikt — deine lokalen Änderungen sind erhalten geblieben",
  "lead": "Der Arbeitsbereich wurde seit deiner letzten Synchronisierung in einem anderen Tab oder auf einem anderen Gerät geändert. Es wurde nichts überschrieben. Wähle, wie du fortfahren möchtest:",
  "localLabel": "Deine lokale Version",
  "serverLabel": "Version auf dem Server",
  "classes": "Klassen",
  "boards": "Tafeln",
  "lessons": "Unterrichtseinheiten",
  "quizzes": "Quiz",
  "stations": "Stationspläne",
  "keepLocal": "Meine lokalen Änderungen behalten",
  "merge": "Lokale Änderungen und Serveränderungen zusammenführen",
  "useServer": "Serverversion verwenden (lokale Kopie sichern)",
  "busy": "Auswahl wird gespeichert...",
  "backupNotice": "Eine lokale Sicherungskopie bleibt in deinem Browser erhalten, bis dieser Konflikt gelöst ist.",
  "discardedBanner": "Du hast zur Serverversion gewechselt. Deine vorherige lokale Kopie kann weiterhin wiederhergestellt werden:",
  "restoreBtn": "Lokale Kopie wiederherstellen",
  "dismissBtn": "Sicherungskopie verwerfen"
};

const SV: Copy = {
  "title": "Sparkonflikt — dina lokala ändringar är bevarade",
  "lead": "Arbetsytan ändrades i en annan flik eller på en annan enhet sedan du senast synkroniserade. Inget har skrivits över. Välj hur du vill fortsätta:",
  "localLabel": "Din lokala version",
  "serverLabel": "Serverns version",
  "classes": "Klasser",
  "boards": "Tavlor",
  "lessons": "Lektioner",
  "quizzes": "Quiz",
  "stations": "Stationsplaner",
  "keepLocal": "Behåll mina lokala ändringar",
  "merge": "Slå ihop lokala ändringar och serverändringar",
  "useServer": "Använd serverns version (spara lokal kopia)",
  "busy": "Sparar val...",
  "backupNotice": "En lokal säkerhetskopia sparas i webbläsaren tills konflikten är löst.",
  "discardedBanner": "Du valde serverns version. Din tidigare lokala kopia kan fortfarande återställas:",
  "restoreBtn": "Återställ lokal kopia",
  "dismissBtn": "Ta bort kopia"
};

const NB: Copy = {
  "title": "Lagringskonflikt — dine lokale endringer er bevart",
  "lead": "Arbeidsområdet ble endret i en annen fane eller på en annen enhet siden du sist synkroniserte. Ingenting er overskrevet. Velg hvordan du vil fortsette:",
  "localLabel": "Din lokale versjon",
  "serverLabel": "Serverens versjon",
  "classes": "Klasser",
  "boards": "Tavler",
  "lessons": "Leksjoner",
  "quizzes": "Quiz",
  "stations": "Stasjonsplaner",
  "keepLocal": "Behold mine lokale endringer",
  "merge": "Slå sammen lokale endringer og serverendringer",
  "useServer": "Bruk serverens versjon (lagre lokal kopi)",
  "busy": "Lagrer valg...",
  "backupNotice": "En lokal sikkerhetskopi lagres i nettleseren til konflikten er løst.",
  "discardedBanner": "Du valgte serverens versjon. Din tidligere lokale kopi kan fortsatt gjenopprettes:",
  "restoreBtn": "Gjenopprett lokal kopi",
  "dismissBtn": "Fjern kopi"
};

const COPY_BY_LANG: Record<UiLang, Copy> = { da: DA, en: EN, de: DE, sv: SV, nb: NB };

/** BCP 47 locale used for date/time formatting in each UI language. */
export const UI_LANG_LOCALES: Record<UiLang, string> = {
  da: "da-DK",
  en: "en-GB",
  de: "de-DE",
  sv: "sv-SE",
  nb: "nb-NO",
};

/** Formats a timestamp as a time of day in the app language, independent of the browser locale. */
export function formatConflictTime(savedAt: number, lang: UiLang): string {
  const date = new Date(savedAt);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString(UI_LANG_LOCALES[lang] ?? UI_LANG_LOCALES.da);
}

export function getConflictCopy(lang: UiLang): Copy {
  return COPY_BY_LANG[lang] ?? EN;
}

export function WorkspaceConflictDialog({
  lang,
  conflict,
  busy,
  error,
  onKeepLocal,
  onMerge,
  onUseServer,
}: {
  lang: UiLang;
  conflict: WorkspaceConflict;
  busy: boolean;
  error: string | null;
  onKeepLocal: () => void;
  onMerge: () => void;
  onUseServer: () => void;
}) {
  const c = getConflictCopy(lang);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="workspace-conflict-title"
      data-testid="workspace-conflict-dialog"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(18, 22, 34, 0.55)",
        display: "grid",
        placeItems: "center",
        zIndex: 60,
        padding: 16,
      }}
    >
      <div className="edu-panel" style={{ width: "min(620px, 100%)", maxHeight: "90vh", overflowY: "auto" }}>
        <h2 id="workspace-conflict-title" style={{ marginTop: 0 }}>
          {c.title}
        </h2>
        <p>{c.lead}</p>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 12,
            margin: "14px 0",
          }}
        >
          <div style={{ border: "1px solid var(--edu-line, #d4d8e2)", padding: 12 }}>
            <strong>
              {c.localLabel} (v{conflict.localRevision})
            </strong>
            <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
              <li>{c.classes}: {conflict.summary.local.classes}</li>
              <li>{c.boards}: {conflict.summary.local.boards}</li>
              <li>{c.lessons}: {conflict.summary.local.lessons}</li>
              <li>{c.quizzes}: {conflict.summary.local.quizzes}</li>
              <li>{c.stations}: {conflict.summary.local.stationPlans}</li>
            </ul>
          </div>
          <div style={{ border: "1px solid var(--edu-line, #d4d8e2)", padding: 12 }}>
            <strong>
              {c.serverLabel} (v{conflict.serverRevision})
            </strong>
            <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
              <li>{c.classes}: {conflict.summary.server.classes}</li>
              <li>{c.boards}: {conflict.summary.server.boards}</li>
              <li>{c.lessons}: {conflict.summary.server.lessons}</li>
              <li>{c.quizzes}: {conflict.summary.server.quizzes}</li>
              <li>{c.stations}: {conflict.summary.server.stationPlans}</li>
            </ul>
          </div>
        </div>
        <p style={{ fontSize: "0.9rem", opacity: 0.85 }}>{c.backupNotice}</p>
        {error ? (
          <p role="alert" style={{ color: "#b91c1c", fontWeight: 600 }}>
            {error}
          </p>
        ) : null}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
          <button
            className="edu-btn edu-btn-primary"
            type="button"
            disabled={busy}
            onClick={onKeepLocal}
            data-testid="conflict-keep-local"
          >
            {busy ? c.busy : c.keepLocal}
          </button>
          <button
            className="edu-btn"
            type="button"
            disabled={busy}
            onClick={onMerge}
            data-testid="conflict-merge"
          >
            {c.merge}
          </button>
          <button
            className="edu-btn"
            type="button"
            disabled={busy}
            onClick={onUseServer}
            data-testid="conflict-use-server"
          >
            {c.useServer}
          </button>
        </div>
      </div>
    </div>
  );
}

export function DiscardedLocalRecoveryBanner({
  lang,
  backup,
  busy,
  onRestore,
  onDismiss,
}: {
  lang: UiLang;
  backup: DiscardedLocalBackup;
  busy: boolean;
  onRestore: () => void;
  onDismiss: () => void;
}) {
  const c = getConflictCopy(lang);
  return (
    <p className="edu-main" role="status" data-testid="discarded-local-banner" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
      <span>
        {c.discardedBanner} ({formatConflictTime(backup.savedAt, lang)})
      </span>
      <button className="edu-btn" type="button" disabled={busy} onClick={onRestore} data-testid="restore-discarded-local">
        {c.restoreBtn}
      </button>
      <button className="edu-btn" type="button" disabled={busy} onClick={onDismiss} data-testid="dismiss-discarded-local">
        {c.dismissBtn}
      </button>
    </p>
  );
}
