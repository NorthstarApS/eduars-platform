import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { toolById, type ToolId } from "../../lib/classroom/registry";
import { LANGS, THEMES, uiLangToLocale, type UiLang } from "../../lib/classroom/themes";
import { localePath, type Locale } from "../../lib/site";
import { translationComplete } from "../../lib/classroom/i18n";
import { headerDate, setLang, setMode, setTheme, upsertClass, useClassroom } from "./state";
import { uid } from "../../lib/classroom/id";
import { GuestMigrateDialog } from "./GuestMigrateDialog";
import { DiscardedLocalRecoveryBanner, WorkspaceConflictDialog } from "./WorkspaceConflictDialog";
import { guestCopy } from "../../lib/classroom/guest-i18n";
import { EduIcons } from "../ui/EduIcons";

export function ClassroomShell({
  locale,
  toolId,
  children,
}: {
  locale: Locale;
  toolId?: ToolId;
  children: ReactNode;
}) {
  const {
    state,
    setState,
    t,
    ready,
    saveStatus,
    saveDetail,
    userEmail,
    guestPrompt,
    resolveGuest,
    cancelGuest,
    retryGuest,
    resumeGuest,
    workspaceConflict,
    conflictBusy,
    conflictError,
    discardedLocalBackup,
    resolveConflictKeepLocal,
    resolveConflictMerge,
    resolveConflictUseServer,
    restoreDiscardedLocal,
    dismissDiscardedBackup,
  } = useClassroom();
  const guestText = guestCopy(state.uiLang);
  const tool = toolId ? toolById(toolId) : undefined;
  const [now] = useState(() => new Date());
  const [classOpen, setClassOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const classLabel = state.classes.find((c) => c.id === state.activeClassId)?.name ?? t.noClassYet;
  const saveLabel = !ready
    ? t.loading
    : saveStatus === "saving"
      ? t.saveSaving
      : saveStatus === "saved"
        ? t.saveSaved
        : saveStatus === "offline"
          ? t.saveOffline
          : saveStatus === "conflict"
            ? t.saveConflict
            : saveStatus === "error"
              ? t.saveError
            : saveStatus === "pending"
              ? t.savePending
              : t.saveLocal;

  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
    document.documentElement.dataset.mode = state.mode;
  }, [state.theme, state.mode]);

  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement));
    const enter = () => setMode(setState, "classroom");
    document.addEventListener("fullscreenchange", sync);
    window.addEventListener("eduars-classroom-fullscreen", enter);
    const openClass = () => setClassOpen(true);
    window.addEventListener("eduars-open-class", openClass);
    const closeMenu = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeMenu);
    sync();
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      window.removeEventListener("eduars-classroom-fullscreen", enter);
      window.removeEventListener("eduars-open-class", openClass);
      window.removeEventListener("keydown", closeMenu);
    };
  }, [setState]);

  const fullscreenButton = fullscreen ? (
    <button
      className="edu-btn keep"
      type="button"
      onClick={() => {
        void document.exitFullscreen?.();
      }}
    >
      {t.board.exitFullscreen}
    </button>
  ) : null;
  const modeButton = (
    <button
      className="edu-btn edu-btn-primary keep edu-mode-btn"
      type="button"
      onClick={() => {
        setMenuOpen(false);
        setMode(setState, state.mode === "classroom" ? "studio" : "classroom");
      }}
    >
      <EduIcons.Monitor size={16} strokeWidth={2} aria-hidden="true" />
      <span>{state.mode === "classroom" ? t.studioMode : t.classroomMode}</span>
    </button>
  );

  return (
    <div className="edu-app" data-theme={state.theme} data-mode={state.mode}>
      <a className="skip" href="#klasse-indhold">
        {t.skip}
      </a>
      <header className="edu-top" data-has-tool={toolId ? "true" : "false"}>
        <div className="edu-crumb">
          <Link to={localePath(locale, "/klasse/")} className="edu-brand">
            <img className="edu-brand-logo" src="/brand/eduars-mark.png" alt="" width={40} height={40} />
            <span className="edu-brand-word">{t.brand}</span>
          </Link>
          <nav className="edu-nav-links" aria-label={t.room}>
            <Link to={localePath(locale, "/klasse/")} className="edu-nav-link" activeOptions={{ exact: true }}>
              <EduIcons.FolderKanban size={17} strokeWidth={1.9} aria-hidden="true" />
              <span>{t.room}</span>
            </Link>
            <Link to={localePath(locale, "/klasse/bibliotek/")} className="edu-nav-link">
              <EduIcons.LayoutGrid size={17} strokeWidth={1.9} aria-hidden="true" />
              <span>{t.toolsTitle}</span>
            </Link>
          </nav>
          {tool && toolId ? (
            <span className="edu-crumb-tool">
              <span className="edu-crumb-sep" aria-hidden="true">/</span>
              <img src={tool.illustration} alt="" width={26} height={26} />
              <span>{t.tools[toolId].name}</span>
            </span>
          ) : null}
        </div>
        <div className="edu-top-right">
          <button
            className="edu-pill keep edu-class-pill"
            type="button"
            data-testid="topbar-class-btn"
            onClick={() => ready && setClassOpen(true)}
            disabled={!ready}
          >
            <EduIcons.Users size={16} strokeWidth={2} aria-hidden="true" />
            <span className="edu-pill-text">{!ready ? t.loading : classLabel}</span>
          </button>
          <button
            className="edu-btn edu-menu-toggle keep"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="edu-top-panel"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <EduIcons.SlidersHorizontal size={16} strokeWidth={2} aria-hidden="true" />
            <span>{menuOpen ? t.cancel : `${t.theme} · ${t.language}`}</span>
          </button>
          <button
            className="edu-btn edu-btn-primary keep edu-mode-btn"
            type="button"
            data-testid="topbar-mode-btn"
            onClick={() => setMode(setState, state.mode === "classroom" ? "studio" : "classroom")}
          >
            <EduIcons.Monitor size={16} strokeWidth={2} aria-hidden="true" />
            <span>{state.mode === "classroom" ? t.studioMode : t.classroomMode}</span>
          </button>
          <div id="edu-top-panel" className="edu-top-panel" data-open={menuOpen ? "true" : "false"}>
            <span className="edu-date">
              <EduIcons.Calendar size={15} strokeWidth={1.9} aria-hidden="true" />
              <span>{headerDate(now, state.uiLang)}</span>
            </span>
            <label className="edu-pill keep edu-theme-pill edu-select-pill">
              <span className="sr-only">{t.theme}</span>
              <select
                value={state.theme}
                aria-label={t.theme}
                onChange={(e) => setTheme(setState, e.target.value as typeof state.theme)}
              >
                {THEMES.map((th) => (
                  <option key={th.id} value={th.id}>
                    {t.themes[th.id]}
                  </option>
                ))}
              </select>
              <EduIcons.ChevronDown className="edu-select-chev" size={14} strokeWidth={2.2} aria-hidden="true" />
            </label>
            <label className="edu-pill keep edu-lang-pill edu-select-pill">
              <span className="sr-only">{t.language}</span>
              <select value={state.uiLang} aria-label={t.language} onChange={(e) => {
                const nextLang = e.target.value as UiLang;
                setLang(setState, nextLang);
                const targetLocale = uiLangToLocale(nextLang);
                if (targetLocale !== locale && typeof window !== "undefined") {
                  const nextPath = window.location.pathname.replace(new RegExp("^/" + locale + "(?=/|$)"), "/" + targetLocale);
                  if (nextPath !== window.location.pathname) {
                    window.location.assign(nextPath + window.location.search + window.location.hash);
                  }
                }
              }}>
                {LANGS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
              <EduIcons.ChevronDown className="edu-select-chev" size={14} strokeWidth={2.2} aria-hidden="true" />
            </label>
            <span className="edu-pill keep edu-save-pill" data-status={saveStatus} aria-live="polite" title={saveDetail ?? undefined}>
              <span className="edu-save-dot" aria-hidden="true" />
              <span>{saveStatus === "error" && saveDetail ? saveDetail : saveLabel}</span>
            </span>
            {/* The board is visible to the class, so the account is not rendered there at all. */}
            {state.mode === "classroom" ? null : (
              <Link
                to={localePath(locale, "/konto/")}
                className="edu-pill keep edu-account-pill"
                title={!ready ? t.loading : (userEmail ?? t.login)}
                aria-label={!ready ? t.loading : (userEmail ?? t.login)}
              >
                <EduIcons.User size={15} strokeWidth={2} aria-hidden="true" />
                <span className="edu-account-label">{!ready ? t.loading : (userEmail ?? t.login)}</span>
              </Link>
            )}
            {state.mode === "classroom" ? null : (
              <Link
                to={localePath(locale, "/klasse/fjern/")}
                className="edu-pill keep"
                title={t.remote.openRemote}
                aria-label={t.remote.openRemote}
              >
                {t.remote.openRemote}
              </Link>
            )}
            {state.mode === "classroom" ? null : fullscreenButton}
            {state.mode === "classroom" ? null : modeButton}
          </div>
          {/* Outside the menu, which is closed and hidden in classroom mode on small screens. */}
          {state.mode === "classroom" ? (
            <>
              {fullscreenButton}
              {modeButton}
            </>
          ) : null}
        </div>
      </header>
      {!translationComplete(state.uiLang) && t.translationGap ? (
        <p className="edu-main edu-muted" role="status">
          {t.translationGap}
        </p>
      ) : null}
      <main id="klasse-indhold">{ready ? children : <p className="edu-main">{t.live.loading}</p>}</main>
      {guestPrompt && !guestPrompt.cancelled ? (
        <GuestMigrateDialog
          lang={state.uiLang}
          model={guestPrompt}
          onSave={(resolutions) => resolveGuest(resolutions)}
          onCancel={cancelGuest}
          onRetry={retryGuest}
        />
      ) : null}
      {guestPrompt?.cancelled ? (
        <p className="edu-main" role="status">
          {guestText.cancelled}{" "}
          <button className="edu-btn" type="button" onClick={resumeGuest}>
            {guestText.resume}
          </button>
        </p>
      ) : null}
      {workspaceConflict ? (
        <WorkspaceConflictDialog
          lang={state.uiLang}
          conflict={workspaceConflict}
          busy={conflictBusy}
          error={conflictError}
          onKeepLocal={() => void resolveConflictKeepLocal()}
          onMerge={() => void resolveConflictMerge()}
          onUseServer={resolveConflictUseServer}
        />
      ) : null}
      {!workspaceConflict && discardedLocalBackup ? (
        <DiscardedLocalRecoveryBanner
          lang={state.uiLang}
          backup={discardedLocalBackup}
          busy={conflictBusy}
          onRestore={() => void restoreDiscardedLocal()}
          onDismiss={dismissDiscardedBackup}
        />
      ) : null}
      {classOpen ? <ClassDialog locale={locale} onClose={() => setClassOpen(false)} /> : null}
    </div>
  );
}

function ClassDialog({ onClose }: { locale: Locale; onClose: () => void }) {
  const { state, setState, t, cls } = useClassroom();
  const [name, setName] = useState(cls?.name ?? "");
  const [list, setList] = useState(cls?.students.map((s) => s.name).join("\n") ?? "");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="class-dlg"
      style={{ position: "fixed", inset: 0, background: "rgba(20,16,40,.35)", display: "grid", placeItems: "center", zIndex: 40 }}
    >
      <form
        className="edu-panel"
        style={{ width: "min(520px, calc(100% - 24px))", maxHeight: "90dvh", overflow: "auto" }}
        onSubmit={(e) => {
          e.preventDefault();
          const rec = upsertClass(name, list.split(/\n/), cls ?? undefined);
          setState((s) => {
            const others = s.classes.filter((c) => c.id !== rec.id);
            return { ...s, classes: [...others, rec], activeClassId: rec.id };
          });
          onClose();
        }}
      >
        <h2 id="class-dlg">{t.editClass}</h2>
        {state.classes.length > 1 ? (
          <label className="edu-field">
            {t.myClass}
            <select
              value={state.activeClassId ?? ""}
              onChange={(e) => {
                const id = e.target.value;
                const c = state.classes.find((x) => x.id === id);
                setState((s) => ({ ...s, activeClassId: id }));
                setName(c?.name ?? "");
                setList(c?.students.map((s) => s.name).join("\n") ?? "");
              }}
            >
              {state.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="edu-field">
          {t.className}
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="edu-field">
          {t.students} · {t.onePerLine}
          <textarea rows={10} value={list} onChange={(e) => setList(e.target.value)} />
        </label>
        <p className="edu-muted">{t.localOnly}</p>
        <div className="edu-row">
          <button className="edu-btn edu-btn-primary" type="submit">
            {t.save}
          </button>
          <button
            className="edu-btn"
            type="button"
            onClick={() => {
              const rec = upsertClass(t.newClass, [], { id: uid("class"), name: t.newClass, students: [] });
              setState((s) => ({ ...s, classes: [...s.classes, rec], activeClassId: rec.id }));
              setName(rec.name);
              setList("");
            }}
          >
            {t.newClass}
          </button>
          <button
            className="edu-btn"
            type="button"
            onClick={() => {
              if (!cls) return;
              setState((s) => ({
                ...s,
                classes: s.classes.filter((c) => c.id !== cls.id),
                classTrash: [cls, ...(s.classTrash ?? [])],
                activeClassId: s.classes.find((c) => c.id !== cls.id)?.id ?? null,
              }));
              onClose();
            }}
          >
            {t.delete}
          </button>
          {(state.classTrash ?? []).map((trashed) => (
            <button
              key={trashed.id}
              className="edu-btn"
              type="button"
              onClick={() => {
                setState((s) => ({
                  ...s,
                  classes: [...s.classes, trashed],
                  classTrash: (s.classTrash ?? []).filter((c) => c.id !== trashed.id),
                  activeClassId: trashed.id,
                }));
                setName(trashed.name);
                setList(trashed.students.map((st) => st.name).join("\n"));
              }}
            >
              {t.restoreClass.replace("{name}", trashed.name)}
            </button>
          ))}
          <button className="edu-btn edu-btn-quiet" type="button" onClick={onClose}>
            {t.cancel}
          </button>
        </div>
      </form>
    </div>
  );
}

export function favoriteToggle(id: string) {
  return id;
}

export const HUB_ORDER = [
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
  "numio",
  "lektionsflow",
  "lydmaaler",
  "trafiklys",
  "tjekliste",
  "taleliste",
  "afstemning",
  "ordsky",
  "exitticket",
  "terninger",
  "dansk",
  "sprog",
  "historie",
  "naturfag",
  "geografi",
  "musik",
  "skrivevaerksted",
  "ugeplan",
] as const;
