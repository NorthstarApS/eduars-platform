import { useMemo, useState } from "react";
import { guestCopy } from "../../lib/classroom/guest-i18n";
import { messages } from "../../lib/classroom/i18n";
import { guestDetailText } from "../../lib/classroom/status-texts";
import type { GuestMaterial, GuestResolution } from "../../lib/classroom/guest-migrate";
import type { UiLang } from "../../lib/classroom/themes";

export type GuestDialogModel = {
  materials: GuestMaterial[];
  accountClassNames: string[];
  accountBoardTitles: string[];
  accountLessonTitles: string[];
  error: string | null;
  busy: boolean;
};

export function GuestMigrateDialog({
  lang,
  model,
  onSave,
  onCancel,
  onRetry,
}: {
  lang: UiLang;
  model: GuestDialogModel;
  onSave: (resolutions: GuestResolution[]) => void;
  onCancel: () => void;
  onRetry: () => void;
}) {
  const t = guestCopy(lang);
  const [selected, setSelected] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(model.materials.map((item) => [`${item.kind}:${item.id}`, true])),
  );
  const [names, setNames] = useState<Record<string, string>>({});
  const [keepBoth, setKeepBoth] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(model.materials.filter((item) => item.conflict).map((item) => [`${item.kind}:${item.id}`, true])),
  );

  const groups = useMemo(
    () =>
      [
        ["class", t.classes],
        ["board", t.boards],
        ["lesson", t.lessons],
        ["page", t.pages],
        ["quiz", t.quizzes],
        ["tools", messages(lang).toolsTitle],
      ] as const,
    [t, lang],
  );

  function resolutions(mode: "all" | "selected"): GuestResolution[] {
    return model.materials.map((item) => {
      const key = `${item.kind}:${item.id}`;
      const chosen = mode === "all" || selected[key];
      if (!chosen) return { kind: item.kind, id: item.id, action: "skip" };
      const renamed = (names[key] ?? "").trim();
      if (renamed && renamed !== item.name) return { kind: item.kind, id: item.id, action: "rename", newName: renamed };
      if (item.conflict || keepBoth[key]) return { kind: item.kind, id: item.id, action: "keep-both" };
      return { kind: item.kind, id: item.id, action: "import" };
    });
  }

  const accountBits = [
    ...model.accountClassNames.map((name) => `${t.classes}: ${name}`),
    ...model.accountBoardTitles.map((name) => `${t.boards}: ${name}`),
    ...model.accountLessonTitles.map((name) => `${t.lessons}: ${name}`),
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-dlg"
      style={{ position: "fixed", inset: 0, background: "rgba(20,16,40,.35)", display: "grid", placeItems: "center", zIndex: 50 }}
    >
      <div className="edu-panel" style={{ width: "min(640px, calc(100% - 24px))", maxHeight: "90vh", display: "flex", flexDirection: "column" }}>
        <div style={{ overflow: "auto", paddingBottom: 8 }}>
          <h2 id="guest-dlg">{t.title}</h2>
          <p>{t.body}</p>
          <p>
            <strong>{t.accountMaterials}:</strong> {accountBits.length ? accountBits.join(" · ") : t.emptyAccount}
          </p>
          <p>
            <strong>{t.materials}</strong>
          </p>
          {groups.map(([kind, label]) => {
            const items = model.materials.filter((item) => item.kind === kind);
            if (!items.length) return null;
            return (
              <section key={kind} style={{ marginBottom: 12 }}>
                <h3>{label}</h3>
                {items.map((item) => {
                  const key = `${item.kind}:${item.id}`;
                  return (
                    <div key={key} className="edu-row" style={{ alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <label>
                        <input
                          type="checkbox"
                          checked={Boolean(selected[key])}
                          onChange={(event) => setSelected((prev) => ({ ...prev, [key]: event.target.checked }))}
                        />{" "}
                        {item.kind === "tools" ? messages(lang).toolsTitle : item.name} · {guestDetailText(item.detail, lang)}
                      </label>
                      {item.conflict ? <span className="edu-muted">{t.conflict}</span> : null}
                      {item.conflict ? (
                        <button className="edu-btn" type="button" onClick={() => setKeepBoth((prev) => ({ ...prev, [key]: true }))}>
                          {t.keepBoth}
                        </button>
                      ) : null}
                      <label>
                        {t.renameLabel}
                        <input
                          value={names[key] ?? ""}
                          placeholder={item.name}
                          onChange={(event) => setNames((prev) => ({ ...prev, [key]: event.target.value }))}
                          aria-label={`${t.rename} ${item.name}`}
                        />
                      </label>
                    </div>
                  );
                })}
              </section>
            );
          })}
          {model.error ? <p role="alert">{model.error}</p> : null}
        </div>
        <div className="edu-row" style={{ paddingTop: 8 }}>
          <button className="edu-btn edu-btn-primary" type="button" disabled={model.busy} onClick={() => onSave(resolutions("all"))}>
            {t.saveAll}
          </button>
          <button className="edu-btn" type="button" disabled={model.busy} onClick={() => onSave(resolutions("selected"))}>
            {t.saveSelected}
          </button>
          {model.error ? (
            <button className="edu-btn" type="button" disabled={model.busy} onClick={onRetry}>
              {t.retry}
            </button>
          ) : null}
          <button className="edu-btn edu-btn-quiet" type="button" disabled={model.busy} onClick={onCancel}>
            {t.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}
