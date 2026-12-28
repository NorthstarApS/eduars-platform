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

function getCopy(lang: UiLang): Copy {
  return lang === "da" ? DA : EN;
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
  const c = getCopy(lang);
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
  const c = getCopy(lang);
  return (
    <p className="edu-main" role="status" data-testid="discarded-local-banner" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
      <span>
        {c.discardedBanner} ({new Date(backup.savedAt).toLocaleTimeString()})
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
