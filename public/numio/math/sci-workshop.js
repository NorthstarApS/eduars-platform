import { localeSpec } from "./expr.js";
import {
  emptySciDoc,
  cloneSciDoc,
  recomputeSci,
  addSciRow,
  updateSciRow,
  deleteSciRow,
  evaluateSci,
  formatSciResult,
  errorText,
  Rat,
} from "./sci.js";

const STR = {
  da: {
    title: "Matematikværksted · Videnskabelig",
    back: "Tilbage til tavlen",
    geometry: "Geometri",
    graph: "Graftegning",
    prob: "Sandsynlighed",
    cas: "CAS",
    undo: "Fortryd",
    redo: "Gentag",
    more: "Flere",
    keyboard: "Matematiktastatur",
    hideKb: "Skjul tastatur",
    deg: "DEG",
    rad: "RAD",
    exact: "eksakt",
    approx: "tilnærmet",
    copy: "Kopiér resultat",
    add: "Tilføj række",
    del: "Slet",
    save: "Gem JSON",
    png: "PNG",
    insert: "Indsæt på tavlen",
    placeholder: "fx 18×3+6 eller 1/3+1/6",
    history: "Tidligere beregninger",
    empty: "Skriv et udtryk og tryk Enter.",
    copied: "Resultatet er kopieret.",
    inserted: "Resultatet er lagt på tavlen.",
    pct: "% betyder x/100.",
  },
  de: {
    title: "Mathematikwerkstatt · Wissenschaftlich",
    back: "Zurück zur Tafel",
    geometry: "Geometrie",
    graph: "Grafik",
    prob: "Wahrscheinlichkeit",
    cas: "CAS",
    undo: "Rückgängig",
    redo: "Wiederholen",
    more: "Mehr",
    keyboard: "Mathematiktastatur",
    hideKb: "Tastatur ausblenden",
    deg: "DEG",
    rad: "RAD",
    exact: "exakt",
    approx: "näherungsweise",
    copy: "Ergebnis kopieren",
    add: "Zeile hinzufügen",
    del: "Löschen",
    save: "JSON speichern",
    png: "PNG",
    insert: "Auf die Tafel legen",
    placeholder: "z. B. 18×3+6 oder 1/3+1/6",
    history: "Frühere Berechnungen",
    empty: "Ausdruck eingeben und Enter drücken.",
    copied: "Ergebnis kopiert.",
    inserted: "Ergebnis liegt auf der Tafel.",
    pct: "% bedeutet x/100.",
  },
  en: {
    title: "Math workshop · Scientific",
    back: "Back to board",
    geometry: "Geometry",
    graph: "Graphing",
    prob: "Probability",
    cas: "CAS",
    undo: "Undo",
    redo: "Redo",
    more: "More",
    keyboard: "Math keyboard",
    hideKb: "Hide keyboard",
    deg: "DEG",
    rad: "RAD",
    exact: "exact",
    approx: "approx",
    copy: "Copy result",
    add: "Add row",
    del: "Delete",
    save: "Save JSON",
    png: "PNG",
    insert: "Insert on board",
    placeholder: "e.g. 18×3+6 or 1/3+1/6",
    history: "Previous calculations",
    empty: "Type an expression and press Enter.",
    copied: "Result copied.",
    inserted: "The result is on the board.",
    pct: "% means x/100.",
  },
};

function lang() {
  let code = document.documentElement.lang || "da";
  try { code = localStorage.getItem("mathetavle-lang") || code; } catch (e) { /* default */ }
  return STR[code] ? code : "da";
}
function t(key) {
  const packed = "ms." + key;
  if (typeof globalThis.t === "function") {
    const v = globalThis.t(packed);
    if (v && v !== packed) return v;
  }
  return STR[lang()][key] || STR.da[key] || key;
}

const persistKey = (() => {
  const params = new URLSearchParams(location.search);
  const named = params.get("mtInstance");
  const embedded = window.parent !== window;
  if (named) return "numio-sci-v1:" + named;
  if (embedded) return null;
  try {
    const existing = sessionStorage.getItem("numio-math-tab");
    if (existing) return "numio-sci-v1:standalone-" + existing;
    const id = Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem("numio-math-tab", id);
    return "numio-sci-v1:standalone-" + id;
  } catch (e) {
    return "numio-sci-v1:standalone";
  }
})();

function loadDoc() {
  if (!persistKey) return emptySciDoc();
  try {
    const raw = JSON.parse(localStorage.getItem(persistKey) || "null");
    if (raw && raw.schema === "numio-sci-v1") return recomputeSci(raw, lang());
  } catch (e) { /* fresh */ }
  try {
    const ang = localStorage.getItem("numio-sci-angle");
    const doc = emptySciDoc();
    if (ang === "rad" || ang === "deg") doc.angle = ang;
    return doc;
  } catch (e) {
    return emptySciDoc();
  }
}

let doc = loadDoc();
let undoStack = [];
let redoStack = [];
let kbOpen = false;
let live = null;

const root = document.createElement("div");
root.id = "mathSci";
root.hidden = true;
root.setAttribute("role", "application");
root.innerHTML = `
  <div class="ms-top">
    <strong id="msTitle"></strong>
    <div class="ms-top-bar">
      <button type="button" id="msUndo"></button>
      <button type="button" id="msRedo"></button>
      <button type="button" id="msDeg" aria-pressed="true"></button>
      <button type="button" id="msRad" aria-pressed="false"></button>
      <button type="button" id="msExact" aria-pressed="true"></button>
      <button type="button" id="msApprox" aria-pressed="false"></button>
      <button type="button" id="msMore" class="ms-more" aria-expanded="false"></button>
      <button type="button" id="msGeom"></button>
      <button type="button" id="msGraph"></button>
      <button type="button" id="msProb"></button>
      <button type="button" id="msCas"></button>
      <button type="button" id="msBack"></button>
    </div>
    <div class="ms-top-actions" id="msMoreMenu">
      <button type="button" id="msKbToggle"></button>
      <button type="button" id="msCopy"></button>
      <button type="button" id="msSave"></button>
      <button type="button" id="msPng"></button>
      <button type="button" id="msInsert"></button>
    </div>
  </div>
  <div class="ms-body">
    <div class="ms-entry" id="msEntry">
      <input id="msExpr" type="text" autocomplete="off" spellcheck="false" data-expr="1">
      <div class="ms-result" id="msResult" aria-live="polite"></div>
      <div class="ms-mode" id="msMode"></div>
      <div class="ms-err" id="msErr" role="status"></div>
      <div class="ms-tools">
        <button type="button" id="msAdd"></button>
        <button type="button" id="msKbToggle2"></button>
      </div>
    </div>
    <div>
      <strong id="msHistTitle"></strong>
      <div class="ms-rows" id="msRows"></div>
    </div>
  </div>
  <div class="ms-kbd" id="msKeyboard" hidden></div>
  <div class="ms-hint" id="msHint" aria-live="polite"></div>
`;
document.body.appendChild(root);

function persist() {
  if (persistKey) {
    try { localStorage.setItem(persistKey, JSON.stringify(doc)); } catch (e) { /* quota */ }
  }
  try { localStorage.setItem("numio-sci-angle", doc.angle); } catch (e) { /* ignore */ }
}

function snapshot() {
  undoStack.push(cloneSciDoc(doc));
  if (undoStack.length > 80) undoStack.shift();
  redoStack = [];
}

function currentDisplay(result) {
  if (!result || !result.ok) return "";
  if (doc.mode === "exact" && result.exact) return result.displayExact;
  return result.displayApprox;
}

function previewDraft() {
  const src = root.querySelector("#msExpr").value.trim();
  const err = root.querySelector("#msErr");
  const entry = root.querySelector("#msEntry");
  if (!src) {
    live = null;
    root.querySelector("#msResult").textContent = "";
    root.querySelector("#msMode").textContent = t("pct");
    err.textContent = "";
    entry.dataset.error = "0";
    return;
  }
  const env = {};
  if (doc.ansExact && doc.ansExact.n != null) env.Ans = new Rat(BigInt(doc.ansExact.n), BigInt(doc.ansExact.d));
  else if (Number.isFinite(doc.ans)) env.Ans = doc.ans;
  for (const row of doc.rows) {
    const m = String(row.source || "").trim().match(/^([A-Za-z][A-Za-z0-9_]*)\s*=\s*(.+)$/);
    if (m && row.result && row.result.ok) env[m[1]] = row.result.value;
  }
  const res = evaluateSci(src.includes("=") ? src.split("=").slice(1).join("=") : src, {
    locale: lang(),
    angle: doc.angle,
    env,
  });
  live = res;
  if (!res.ok) {
    root.querySelector("#msResult").textContent = "";
    root.querySelector("#msMode").textContent = "";
    err.textContent = errorText(res.reason, lang());
    entry.dataset.error = "1";
    return;
  }
  entry.dataset.error = "0";
  err.textContent = "";
  const shown = formatSciResult(res, lang(), doc.mode);
  root.querySelector("#msResult").textContent = shown;
  const label = doc.mode === "exact" && res.exact ? t("exact") : t("approx");
  root.querySelector("#msMode").textContent = label;
}

function renderChrome() {
  root.querySelector("#msTitle").textContent = t("title");
  root.querySelector("#msUndo").textContent = t("undo");
  root.querySelector("#msRedo").textContent = t("redo");
  root.querySelector("#msDeg").textContent = t("deg");
  root.querySelector("#msRad").textContent = t("rad");
  root.querySelector("#msExact").textContent = t("exact");
  root.querySelector("#msApprox").textContent = t("approx");
  root.querySelector("#msMore").textContent = t("more");
  root.querySelector("#msGeom").textContent = t("geometry");
  root.querySelector("#msGraph").textContent = t("graph");
  root.querySelector("#msProb").textContent = t("prob");
  root.querySelector("#msCas").textContent = t("cas");
  root.querySelector("#msBack").textContent = t("back");
  root.querySelector("#msKbToggle").textContent = kbOpen ? t("hideKb") : t("keyboard");
  root.querySelector("#msKbToggle2").textContent = kbOpen ? t("hideKb") : t("keyboard");
  root.querySelector("#msCopy").textContent = t("copy");
  root.querySelector("#msSave").textContent = t("save");
  root.querySelector("#msPng").textContent = t("png");
  root.querySelector("#msInsert").textContent = t("insert");
  root.querySelector("#msAdd").textContent = t("add");
  root.querySelector("#msHistTitle").textContent = t("history");
  root.querySelector("#msExpr").placeholder = t("placeholder");
  root.querySelector("#msExpr").setAttribute("aria-label", t("placeholder"));
  root.querySelector("#msDeg").setAttribute("aria-pressed", String(doc.angle === "deg"));
  root.querySelector("#msRad").setAttribute("aria-pressed", String(doc.angle === "rad"));
  root.querySelector("#msExact").setAttribute("aria-pressed", String(doc.mode === "exact"));
  root.querySelector("#msApprox").setAttribute("aria-pressed", String(doc.mode === "approx"));
}

function renderRows() {
  const box = root.querySelector("#msRows");
  box.innerHTML = "";
  for (const row of doc.rows) {
    const wrap = document.createElement("div");
    wrap.className = "ms-row";
    wrap.dataset.id = row.id;
    wrap.dataset.error = row.result && row.result.ok ? "0" : "1";
    const input = document.createElement("input");
    input.type = "text";
    input.value = row.source;
    input.dataset.expr = "1";
    input.dataset.row = row.id;
    input.setAttribute("aria-label", row.id);
    const commitRowEdit = () => {
      const current = doc.rows.find((r) => r.id === row.id);
      if (!current || input.value === current.source) return;
      snapshot();
      doc = updateSciRow(doc, row.id, input.value, lang());
      persist();
      renderAll();
    };
    input.onchange = commitRowEdit;
    input.onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        commitRowEdit();
      }
    };
    const copy = document.createElement("button");
    copy.type = "button";
    copy.textContent = t("copy");
    copy.onclick = () => copyText(currentDisplay(row.result) || "");
    const del = document.createElement("button");
    del.type = "button";
    del.textContent = t("del");
    del.onclick = () => {
      snapshot();
      doc = deleteSciRow(doc, row.id, lang());
      persist();
      renderAll();
    };
    const res = document.createElement("div");
    res.className = "ms-row-res";
    if (row.result && row.result.ok) {
      const label = doc.mode === "exact" && row.result.exact ? t("exact") : t("approx");
      res.textContent = currentDisplay(row.result) + " · " + label;
    } else {
      const err = document.createElement("div");
      err.className = "ms-err";
      err.textContent = errorText(row.result && row.result.reason, lang());
      wrap.append(input, copy, del, err);
      box.append(wrap);
      continue;
    }
    wrap.append(input, copy, del, res);
    box.append(wrap);
  }
}

function renderKeyboard() {
  const kbd = root.querySelector("#msKeyboard");
  kbd.hidden = !kbOpen;
  kbd.dataset.open = kbOpen ? "1" : "0";
  kbd.innerHTML = "";
  if (!kbOpen) return;
  const dec = localeSpec(lang()).decimal;
  const keys = [
    "7", "8", "9", "/", "(", ")",
    "4", "5", "6", "*", "^", "1/(",
    "1", "2", "3", "-", "sqrt(", "pi",
    "0", dec, "+", "e", "Ans", "←",
    "sin(", "cos(", "tan(", "asin(", "acos(", "atan(",
    "log10(", "ln(", "n!", "nCr(", "mix(", "/",
    "←", "→", "⌫", "Enter", "%", "a b/c",
  ];
  for (const key of keys) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = key;
    b.onclick = () => insertKey(key);
    kbd.append(b);
  }
}

function focusedExpr() {
  const el = document.activeElement;
  if (el && el.dataset && el.dataset.expr) return el;
  return root.querySelector("#msExpr");
}

function insertKey(key) {
  const el = focusedExpr();
  if (!el) return;
  if (key === "Enter") {
    commitDraft();
    return;
  }
  const start = el.selectionStart || 0;
  const end = el.selectionEnd || 0;
  if (key === "←") {
    const pos = Math.max(0, start - 1);
    el.setSelectionRange(pos, pos);
    el.focus();
    return;
  }
  if (key === "→") {
    const pos = Math.min(el.value.length, end + 1);
    el.setSelectionRange(pos, pos);
    el.focus();
    return;
  }
  if (key === "⌫") {
    if (start !== end) el.value = el.value.slice(0, start) + el.value.slice(end);
    else if (start > 0) el.value = el.value.slice(0, start - 1) + el.value.slice(start);
    const pos = start !== end ? start : Math.max(0, start - 1);
    el.focus();
    el.setSelectionRange(pos, pos);
    previewDraft();
    return;
  }
  let text = key;
  if (key === "n!") text = "!";
  if (key === "nCr(") text = "nCr(";
  if (key === "a b/c" || key === "mix(") text = lang() === "en" ? "mix(1,1,2)" : "mix(1;1;2)";
  if (key === "1/(") text = "1/(";
  el.value = el.value.slice(0, start) + text + el.value.slice(end);
  el.focus();
  const pos = start + text.length;
  el.setSelectionRange(pos, pos);
  if (el.id === "msExpr") previewDraft();
}

function commitDraft() {
  const input = root.querySelector("#msExpr");
  const src = input.value.trim();
  if (!src) {
    root.querySelector("#msErr").textContent = errorText("malformed", lang());
    root.querySelector("#msEntry").dataset.error = "1";
    return;
  }
  snapshot();
  doc = addSciRow(doc, src, lang());
  persist();
  input.value = "";
  renderAll();
}

function renderAll() {
  renderChrome();
  renderRows();
  renderKeyboard();
  previewDraft();
}

function copyText(text) {
  if (!text) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).catch(() => {});
  }
  root.querySelector("#msHint").textContent = t("copied");
}

function download(name, blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
}

function surfacePng() {
  const c = document.createElement("canvas");
  c.width = 900;
  c.height = 480;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#F4F2FF";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#18181B";
  ctx.font = "24px sans-serif";
  ctx.fillText(t("title"), 24, 40);
  ctx.font = "20px sans-serif";
  let y = 84;
  for (const row of doc.rows.slice(-8)) {
    const line = row.source + " = " + (row.result && row.result.ok ? currentDisplay(row.result) : errorText(row.result && row.result.reason, lang()));
    ctx.fillText(line, 24, y);
    y += 36;
  }
  return c.toDataURL("image/png");
}

function openSci() {
  if (window.NumioMath && typeof window.NumioMath.close === "function") window.NumioMath.close();
  if (window.NumioGraph && typeof window.NumioGraph.close === "function") window.NumioGraph.close();
  if (window.NumioProb && typeof window.NumioProb.close === "function") window.NumioProb.close();
  if (window.NumioCas && typeof window.NumioCas.close === "function") window.NumioCas.close();
  if (window.NumioSpace3 && typeof window.NumioSpace3.close === "function") window.NumioSpace3.close();
  doc = loadDoc();
  root.hidden = false;
  renderAll();
  root.querySelector("#msExpr").focus();
}
function closeSci() {
  persist();
  root.hidden = true;
}

root.querySelector("#msBack").onclick = closeSci;
root.querySelector("#msGeom").onclick = () => {
  closeSci();
  if (window.NumioMath && typeof window.NumioMath.open === "function") window.NumioMath.open();
};
root.querySelector("#msGraph").onclick = () => {
  closeSci();
  if (window.NumioGraph && typeof window.NumioGraph.open === "function") window.NumioGraph.open();
};
root.querySelector("#msProb").onclick = () => {
  closeSci();
  if (window.NumioProb && typeof window.NumioProb.open === "function") window.NumioProb.open();
};
root.querySelector("#msCas").onclick = () => {
  closeSci();
  if (window.NumioCas && typeof window.NumioCas.open === "function") window.NumioCas.open();
};
root.querySelector("#msUndo").onclick = () => {
  if (!undoStack.length) return;
  redoStack.push(cloneSciDoc(doc));
  doc = recomputeSci(undoStack.pop(), lang());
  persist();
  renderAll();
};
root.querySelector("#msRedo").onclick = () => {
  if (!redoStack.length) return;
  undoStack.push(cloneSciDoc(doc));
  doc = recomputeSci(redoStack.pop(), lang());
  persist();
  renderAll();
};
root.querySelector("#msDeg").onclick = () => {
  snapshot();
  doc.angle = "deg";
  doc.revision += 1;
  doc = recomputeSci(doc, lang());
  persist();
  renderAll();
};
root.querySelector("#msRad").onclick = () => {
  snapshot();
  doc.angle = "rad";
  doc.revision += 1;
  doc = recomputeSci(doc, lang());
  persist();
  renderAll();
};
root.querySelector("#msExact").onclick = () => {
  doc.mode = "exact";
  persist();
  renderAll();
};
root.querySelector("#msApprox").onclick = () => {
  doc.mode = "approx";
  persist();
  renderAll();
};
root.querySelector("#msMore").onclick = () => {
  const top = root.querySelector(".ms-top");
  const open = top.dataset.more !== "1";
  top.dataset.more = open ? "1" : "0";
  root.querySelector("#msMore").setAttribute("aria-expanded", String(open));
};
function toggleKeyboard() {
  kbOpen = !kbOpen;
  renderKeyboard();
  renderChrome();
}
root.querySelector("#msKbToggle").onclick = toggleKeyboard;
root.querySelector("#msKbToggle2").onclick = toggleKeyboard;
root.querySelector("#msAdd").onclick = commitDraft;
root.querySelector("#msCopy").onclick = () => {
  const last = [...doc.rows].reverse().find((r) => r.result && r.result.ok);
  copyText(live && live.ok ? formatSciResult(live, lang(), doc.mode) : last ? currentDisplay(last.result) : "");
};
root.querySelector("#msSave").onclick = () => {
  download("numio-videnskabelig.json", new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" }));
};
root.querySelector("#msPng").onclick = () => {
  const a = document.createElement("a");
  a.href = surfacePng();
  a.download = "numio-videnskabelig.png";
  a.click();
};
root.querySelector("#msInsert").onclick = () => {
  const src = surfacePng();
  if (typeof window.NumioMathInsert === "function") window.NumioMathInsert(src, window.NumioMath && window.NumioMath.getDocument ? window.NumioMath.getDocument() : null);
  persist();
  root.querySelector("#msHint").textContent = t("inserted");
  closeSci();
};
root.querySelector("#msExpr").addEventListener("input", previewDraft);
root.querySelector("#msExpr").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    commitDraft();
  }
});
root.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    root.querySelector("#msUndo").click();
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
    e.preventDefault();
    root.querySelector("#msRedo").click();
  }
});

window.NumioSci = {
  open: openSci,
  close: closeSci,
  isOpen: () => !root.hidden,
  getDoc: () => cloneSciDoc(doc),
  persist,
  evaluate: (src) => evaluateSci(src, { locale: lang(), angle: doc.angle, env: Number.isFinite(doc.ans) ? { Ans: doc.ans } : {} }),
};

if (new URLSearchParams(location.search).get("workshop") === "sci") {
  const wait = () => {
    if (document.body) openSci();
    else setTimeout(wait, 20);
  };
  wait();
}
