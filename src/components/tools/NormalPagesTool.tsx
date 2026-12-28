import { useMemo, useState } from "react";
import { uid } from "../../lib/classroom/id";
import {
  activeNormalDoc,
  countWithRule,
  extractPdfText,
  mergeCounts,
  resolveRule,
  type NormalCount,
  type NormalPageDoc,
  type NormalPageRuleId,
  type NormalPageUnit,
} from "../../lib/classroom/normalsider";
import { unzipDocx } from "../../lib/classroom/docx";
import { emptyNormalPages } from "../../lib/classroom/storage";
import { I18N_LANGS, messages } from "../../lib/classroom/i18n";
import { useClassroom } from "../classroom/state";

function shownDocTitle(title: string, untitled: string) {
  const defaults = new Set(I18N_LANGS.map((lang) => messages(lang).pages.untitled));
  if (!title.trim() || defaults.has(title)) return untitled;
  return title;
}

export function NormalPagesTool() {
  const { t, state, setState, cls } = useClassroom();
  const book = state.normalPages ?? emptyNormalPages();
  const doc = activeNormalDoc(book);
  const rule = resolveRule(book.ruleId, book.customLength, book.customUnit);
  const [parts, setParts] = useState<{ name: string; text: string; count: NormalCount }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const typed = countWithRule(doc?.text ?? "", rule);
  const total = mergeCounts([typed, ...parts.map((p) => p.count)], rule);

  const ruleLabel = useMemo(() => {
    if (book.ruleId === "legacy-1300-letters") return t.pages.ruleLegacy;
    if (book.ruleId === "custom") return t.pages.ruleCustom.replace("{n}", String(rule.length)).replace("{unit}", unitLabel(rule.unit, t.pages));
    return t.pages.ruleDanish;
  }, [book.ruleId, rule.length, rule.unit, t.pages]);

  function patchBook(fn: (current: typeof book) => typeof book) {
    setState((s) => {
      const current = s.normalPages ?? emptyNormalPages();
      const next = fn(current);
      const active = activeNormalDoc(next);
      return { ...s, normalPages: next, normalPagesText: active?.text ?? "" };
    });
  }

  function ensureDoc(): NormalPageDoc {
    if (doc) return doc;
    const now = Date.now();
    return {
      id: uid("np"),
      title: t.pages.untitled,
      text: "",
      createdAt: now,
      updatedAt: now,
      classId: cls?.id ?? null,
    };
  }

  function setText(nextText: string) {
    patchBook((current) => {
      const existing = activeNormalDoc(current) ?? ensureDoc();
      const updated = { ...existing, text: nextText, updatedAt: Date.now(), classId: existing.classId ?? cls?.id ?? null };
      const docs = current.docs.some((item) => item.id === updated.id)
        ? current.docs.map((item) => (item.id === updated.id ? updated : item))
        : [updated, ...current.docs];
      return { ...current, docs, activeId: updated.id };
    });
  }

  async function onFiles(files: FileList | null) {
    if (!files) return;
    setError(null);
    for (const file of Array.from(files)) {
      if (file.size > 30 * 1024 * 1024) continue;
      const buf = await file.arrayBuffer();
      try {
        let extracted = "";
        if (file.name.toLowerCase().endsWith(".docx")) extracted = await unzipDocx(buf);
        else if (file.name.toLowerCase().endsWith(".pdf")) extracted = await extractPdfText(buf);
        else extracted = await file.text();
        setParts((xs) => [...xs, { name: file.name, text: extracted, count: countWithRule(extracted, rule) }]);
      } catch {
        setError(file.name.toLowerCase().endsWith(".pdf") ? t.pages.pdfFail : t.pages.docxFail);
      }
    }
  }

  function exportDoc() {
    if (!doc) return;
    const payload = {
      title: doc.title,
      text: doc.text,
      ruleId: book.ruleId,
      customLength: book.customLength,
      customUnit: book.customUnit,
      exportedAt: new Date().toISOString(),
      counts: typed,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${doc.title || "normalsider"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importDoc(file: File | null) {
    if (!file) return;
    const raw = await file.text();
    try {
      const parsed = JSON.parse(raw) as { title?: string; text?: string; ruleId?: NormalPageRuleId; customLength?: number; customUnit?: NormalPageUnit };
      const now = Date.now();
      const imported: NormalPageDoc = {
        id: uid("np"),
        title: parsed.title?.trim() || file.name,
        text: String(parsed.text ?? raw),
        createdAt: now,
        updatedAt: now,
        classId: cls?.id ?? null,
      };
      patchBook((current) => ({
        ...current,
        docs: [imported, ...current.docs],
        activeId: imported.id,
        ruleId: parsed.ruleId ?? current.ruleId,
        customLength: parsed.customLength ?? current.customLength,
        customUnit: parsed.customUnit ?? current.customUnit,
      }));
    } catch {
      const now = Date.now();
      const imported: NormalPageDoc = {
        id: uid("np"),
        title: file.name,
        text: raw,
        createdAt: now,
        updatedAt: now,
        classId: cls?.id ?? null,
      };
      patchBook((current) => ({ ...current, docs: [imported, ...current.docs], activeId: imported.id }));
    }
  }

  return (
    <div className="edu-main edu-split">
      <section className="edu-panel keep">
        <div className="edu-row" style={{ justifyContent: "space-between" }}>
          <h2>{t.pages.yourText}</h2>
          <button
            className="edu-btn"
            type="button"
            onClick={() => {
              const now = Date.now();
              const created: NormalPageDoc = {
                id: uid("np"),
                title: t.pages.untitled,
                text: "",
                createdAt: now,
                updatedAt: now,
                classId: cls?.id ?? null,
              };
              patchBook((current) => ({ ...current, docs: [created, ...current.docs], activeId: created.id }));
              setParts([]);
              setError(null);
            }}
          >
            {t.pages.newDoc}
          </button>
        </div>
        <label className="edu-field">
          {t.pages.docTitle}
          <input
            value={shownDocTitle(doc?.title ?? "", t.pages.untitled)}
            onChange={(e) => {
              const title = e.target.value;
              patchBook((current) => {
                const existing = activeNormalDoc(current) ?? ensureDoc();
                const updated = { ...existing, title, updatedAt: Date.now() };
                const docs = current.docs.some((item) => item.id === updated.id)
                  ? current.docs.map((item) => (item.id === updated.id ? updated : item))
                  : [updated, ...current.docs];
                return { ...current, docs, activeId: updated.id };
              });
            }}
          />
        </label>
        <p className="edu-muted">
          {t.pages.created}: {doc ? new Date(doc.createdAt).toLocaleString("da-DK") : "—"} · {t.pages.updated}:{" "}
          {doc ? new Date(doc.updatedAt).toLocaleString("da-DK") : "—"}
        </p>
        <label className="edu-field">
          {t.pages.savedDocs}
          <select
            value={doc?.id ?? ""}
            onChange={(e) => patchBook((current) => ({ ...current, activeId: e.target.value || null }))}
          >
            <option value="">{t.pages.pickDoc}</option>
            {book.docs.map((item) => (
              <option key={item.id} value={item.id}>
                {shownDocTitle(item.title, t.pages.untitled)}
              </option>
            ))}
          </select>
        </label>
        <label className="edu-drop">
          <span>
            {t.pages.pickFile}
            <br />
            <small>{t.pages.drop}</small>
          </span>
          <input className="sr-only" type="file" accept=".pdf,.docx,.txt,.json" multiple onChange={(e) => onFiles(e.target.files)} />
        </label>
        <label className="edu-field">
          {t.pages.paste}
          <textarea rows={14} value={doc?.text ?? ""} onChange={(e) => setText(e.target.value)} />
        </label>
        <p className="edu-muted">
          {typed.charsWithSpaces} {t.pages.charsWith.toLowerCase()} · {typed.charsWithoutSpaces} {t.pages.charsWithout.toLowerCase()} · {typed.words}{" "}
          {t.pages.words.toLowerCase()} · {typed.pagesRounded} ns
        </p>
        {parts.map((p) => (
          <p key={p.name}>
            {p.name}: {p.count.unitCount} · {p.count.pagesRounded} ns
          </p>
        ))}
        {error ? <p role="alert">{error}</p> : null}
        <div className="edu-row">
          <button className="edu-btn" type="button" onClick={exportDoc}>
            {t.pages.exportDoc}
          </button>
          <label className="edu-btn">
            {t.pages.importDoc}
            <input className="sr-only" type="file" accept=".json,.txt" onChange={(e) => void importDoc(e.target.files?.[0] ?? null)} />
          </label>
          <button
            className="edu-btn"
            type="button"
            onClick={() => {
              if (!doc) return;
              patchBook((current) => ({
                ...current,
                docs: current.docs.filter((item) => item.id !== doc.id),
                trash: [doc, ...current.trash],
                activeId: current.docs.find((item) => item.id !== doc.id)?.id ?? null,
              }));
            }}
          >
            {t.pages.deleteDoc}
          </button>
        </div>
        {book.trash.length ? (
          <div>
            <h3>{t.pages.trash}</h3>
            {book.trash.map((item) => (
              <div key={item.id} className="edu-row">
                <span>{item.title}</span>
                <button
                  className="edu-btn"
                  type="button"
                  onClick={() =>
                    patchBook((current) => ({
                      ...current,
                      trash: current.trash.filter((trashed) => trashed.id !== item.id),
                      docs: [item, ...current.docs],
                      activeId: item.id,
                    }))
                  }
                >
                  {t.pages.restore}
                </button>
              </div>
            ))}
          </div>
        ) : null}
        <p className="edu-muted">{t.pages.local}</p>
      </section>
      <aside>
        <div className="edu-stat edu-pages-hero">
          <img src="/illustrations/pages.jpg" alt="" width={72} height={72} />
          <p>{t.pages.total}</p>
          <p className="edu-big-time" style={{ fontSize: "3.4rem" }}>
            {total.pagesRounded} ns
          </p>
          <p>
            {total.unitCount} ÷ {total.unitLength}
          </p>
        </div>
        <div className="edu-rule" style={{ marginBottom: 16 }}>
          <strong>{t.pages.ruleTitle}</strong>
          <p>{ruleLabel}</p>
          <p className="edu-muted">{t.pages.rule}</p>
          <label className="edu-field">
            {t.pages.rulePick}
            <select
              value={book.ruleId}
              onChange={(e) => patchBook((current) => ({ ...current, ruleId: e.target.value as NormalPageRuleId }))}
            >
              <option value="da-2400-chars">{t.pages.ruleDanish}</option>
              <option value="legacy-1300-letters">{t.pages.ruleLegacy}</option>
              <option value="custom">{t.pages.ruleCustomShort}</option>
            </select>
          </label>
          {book.ruleId === "custom" ? (
            <>
              <label className="edu-field">
                {t.pages.customLength}
                <input
                  type="number"
                  min={1}
                  value={book.customLength}
                  onChange={(e) => patchBook((current) => ({ ...current, customLength: Number(e.target.value) || 2400 }))}
                />
              </label>
              <label className="edu-field">
                {t.pages.customUnit}
                <select
                  value={book.customUnit}
                  onChange={(e) => patchBook((current) => ({ ...current, customUnit: e.target.value as NormalPageUnit }))}
                >
                  <option value="chars-with-spaces">{t.pages.charsWith}</option>
                  <option value="chars-without-spaces">{t.pages.charsWithout}</option>
                  <option value="letters">{t.pages.letters}</option>
                </select>
              </label>
            </>
          ) : null}
        </div>
        <div className="edu-row">
          <div className="edu-stat edu-pages-stat" style={{ background: "#cdefe2", flex: 1 }}>
            <strong>{t.pages.charsWith}</strong>
            <p className="edu-big-time" style={{ fontSize: "2rem" }}>
              {total.charsWithSpaces}
            </p>
          </div>
          <div className="edu-stat edu-pages-stat" style={{ background: "#d4e9fa", flex: 1 }}>
            <strong>{t.pages.charsWithout}</strong>
            <p className="edu-big-time" style={{ fontSize: "2rem" }}>
              {total.charsWithoutSpaces}
            </p>
          </div>
        </div>
        <div className="edu-row">
          <div className="edu-stat edu-pages-stat" style={{ background: "#ffdcd0", flex: 1 }}>
            <strong>{t.pages.letters}</strong>
            <p className="edu-big-time" style={{ fontSize: "2rem" }}>
              {total.letters}
            </p>
          </div>
          <div className="edu-stat edu-pages-stat" style={{ background: "#f4d9eb", flex: 1 }}>
            <strong>{t.pages.words}</strong>
            <p className="edu-big-time" style={{ fontSize: "2rem" }}>
              {total.words}
            </p>
          </div>
        </div>
        <button
          className="edu-btn edu-btn-primary"
          type="button"
          onClick={() => void navigator.clipboard.writeText(`${total.pagesRounded} ns · ${ruleLabel}`)}
        >
          {t.pages.copy}
        </button>
        <button className="edu-btn" type="button" onClick={() => window.print()}>
          {t.print}
        </button>
        <p className="edu-muted">{t.pages.noAi}</p>
      </aside>
    </div>
  );
}

function unitLabel(unit: NormalPageUnit, pages: Record<string, string>) {
  if (unit === "letters") return pages.letters;
  if (unit === "chars-without-spaces") return pages.charsWithout;
  return pages.charsWith;
}
