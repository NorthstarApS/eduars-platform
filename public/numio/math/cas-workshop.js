import { localeSpec } from "./expr.js";
import {
  emptyCasDoc,
  cloneCasDoc,
  loadCasDoc,
  parseNotebookLine,
  notebookAssignmentContext,
  runCasCommand,
  errorText,
  LIMITS,
} from "./cas.js";
import { createCasClient } from "./cas-client.js";

const STR = {
  da: {
    title: "Matematikværksted · CAS",
    back: "Tilbage til tavlen",
    geometry: "Geometri",
    graph: "Graftegning",
    sci: "Videnskabelig",
    prob: "Sandsynlighed",
    space3: "3D",
    undo: "Fortryd",
    redo: "Gentag",
    more: "Flere",
    keyboard: "Matematiktastatur",
    hideKb: "Skjul tastatur",
    exact: "eksakt",
    approx: "≈",
    copy: "Kopiér",
    add: "Tilføj række",
    del: "Slet",
    save: "Gem JSON",
    png: "PNG",
    insert: "Indsæt på tavlen",
    placeholder: "fx 1/3+1/6 eller a:=2 eller x^2-5x+6=0",
    history: "Notesbog",
    empty: "Skriv et udtryk og vælg en operation.",
    copied: "Resultatet er kopieret.",
    inserted: "Resultatet er lagt på tavlen.",
    simplify: "Forkort",
    expand: "Udvid",
    factor: "Omskriv til produkt",
    solve: "Løs",
    diff: "Differentiér",
    integrate: "Integrér",
    plot: "Plot f(x)",
    hidePlot: "Skjul plot",
    assumptions: "Antagelser",
    hint: "Begrænset skole-CAS. := er tildeling, = er ligning. 2×2-matricer: [[a;b];[c;d]]. Ikke et fuldt CAS.",
    computing: "Beregner…",
    cancel: "Afbryd",
    defA: "a",
    defB: "b",
    definite: "Bestemt integral",
    subst: "Indsæt værdi",
    substName: "variabel",
    substVal: "værdi",
  },
  de: {
    title: "Mathematikwerkstatt · CAS",
    back: "Zurück zur Tafel",
    geometry: "Geometrie",
    graph: "Grafik",
    sci: "Wissenschaftlich",
    prob: "Wahrscheinlichkeit",
    space3: "3D",
    undo: "Rückgängig",
    redo: "Wiederholen",
    more: "Mehr",
    keyboard: "Mathematiktastatur",
    hideKb: "Tastatur ausblenden",
    exact: "exakt",
    approx: "≈",
    copy: "Kopieren",
    add: "Zeile hinzufügen",
    del: "Löschen",
    save: "JSON speichern",
    png: "PNG",
    insert: "Auf die Tafel legen",
    placeholder: "z. B. 1/3+1/6 oder a:=2 oder x^2-5x+6=0",
    history: "Notizbuch",
    empty: "Ausdruck eingeben und eine Operation wählen.",
    copied: "Ergebnis kopiert.",
    inserted: "Das Ergebnis liegt auf der Tafel.",
    simplify: "Vereinfachen",
    expand: "Ausmultiplizieren",
    factor: "Faktorisieren",
    solve: "Lösen",
    diff: "Ableiten",
    integrate: "Integrieren",
    plot: "f(x) zeichnen",
    hidePlot: "Plot ausblenden",
    assumptions: "Annahmen",
    hint: "Begrenztes Schul-CAS. := ist Zuweisung, = ist Gleichung. 2×2-Matrizen: [[a;b];[c;d]]. Kein volles CAS.",
    computing: "Rechnet…",
    cancel: "Abbrechen",
    defA: "a",
    defB: "b",
    definite: "Bestimmtes Integral",
    subst: "Wert einsetzen",
    substName: "Variable",
    substVal: "Wert",
  },
  en: {
    title: "Math workshop · CAS",
    back: "Back to board",
    geometry: "Geometry",
    graph: "Graphing",
    sci: "Scientific",
    prob: "Probability",
    space3: "3D",
    undo: "Undo",
    redo: "Redo",
    more: "More",
    keyboard: "Math keyboard",
    hideKb: "Hide keyboard",
    exact: "exact",
    approx: "≈",
    copy: "Copy",
    add: "Add row",
    del: "Delete",
    save: "Save JSON",
    png: "PNG",
    insert: "Insert on board",
    placeholder: "e.g. 1/3+1/6 or a:=2 or x^2-5x+6=0",
    history: "Notebook",
    empty: "Type an expression and choose an operation.",
    copied: "Result copied.",
    inserted: "The result is on the board.",
    simplify: "Simplify",
    expand: "Expand",
    factor: "Factor",
    solve: "Solve",
    diff: "Differentiate",
    integrate: "Integrate",
    plot: "Plot f(x)",
    hidePlot: "Hide plot",
    assumptions: "Assumptions",
    hint: "Limited school CAS. := is assignment, = is equation. 2×2 matrices: [[a;b];[c;d]]. Not a full CAS.",
    computing: "Computing…",
    cancel: "Cancel",
    defA: "a",
    defB: "b",
    definite: "Definite integral",
    subst: "Substitute",
    substName: "variable",
    substVal: "value",
  },
};

function lang() {
  let code = document.documentElement.lang || "da";
  try { code = localStorage.getItem("mathetavle-lang") || code; } catch (e) { /* default */ }
  return STR[code] ? code : "da";
}
function t(key) {
  const packed = "mc." + key;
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
  if (named) return "numio-cas-v1:" + named;
  if (embedded) return null;
  try {
    const existing = sessionStorage.getItem("numio-math-tab");
    if (existing) return "numio-cas-v1:standalone-" + existing;
    const id = Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem("numio-math-tab", id);
    return "numio-cas-v1:standalone-" + id;
  } catch (e) {
    return "numio-cas-v1:standalone";
  }
})();

function loadDoc() {
  if (!persistKey) return emptyCasDoc();
  try {
    const raw = JSON.parse(localStorage.getItem(persistKey) || "null");
    if (raw && raw.schema === "numio-cas-v1") return loadCasDoc(raw);
  } catch (e) { /* fresh */ }
  return emptyCasDoc();
}

let doc = loadDoc();
let undoStack = [];
let redoStack = [];
let kbOpen = false;
let selectedId = null;
let live = null;
const client = createCasClient();

const root = document.createElement("div");
root.id = "mathCas";
root.hidden = true;
root.setAttribute("role", "application");
root.innerHTML = `
  <div class="mc-top">
    <strong id="mcTitle"></strong>
    <div class="mc-top-bar">
      <button type="button" id="mcUndo"></button>
      <button type="button" id="mcRedo"></button>
      <button type="button" id="mcExact" aria-pressed="true"></button>
      <button type="button" id="mcApprox" aria-pressed="false"></button>
      <button type="button" id="mcMore" class="mc-more" aria-expanded="false"></button>
      <button type="button" id="mcGeom"></button>
      <button type="button" id="mcGraphBtn"></button>
      <button type="button" id="mcSci"></button>
      <button type="button" id="mcProb"></button>
      <button type="button" id="mcBack"></button>
    </div>
    <div class="mc-top-actions" id="mcMoreMenu">
      <button type="button" id="mcKbToggle"></button>
      <button type="button" id="mcCopy"></button>
      <button type="button" id="mcSave"></button>
      <button type="button" id="mcPng"></button>
      <button type="button" id="mcInsert"></button>
      <button type="button" id="mcPlotToggle" aria-pressed="false"></button>
      <button type="button" id="mcCancel"></button>
    </div>
  </div>
  <div class="mc-body">
    <div class="mc-main">
      <div class="mc-entry" id="mcEntry">
        <input id="mcExpr" type="text" autocomplete="off" spellcheck="false" data-expr="1">
        <div class="mc-ops">
          <button type="button" id="mcSimplify"></button>
          <button type="button" id="mcExpand"></button>
          <button type="button" id="mcFactor"></button>
          <button type="button" id="mcSolve"></button>
          <button type="button" id="mcDiff"></button>
          <button type="button" id="mcIntegrate"></button>
        </div>
        <div class="mc-tools">
          <label><span id="mcDefALbl"></span> <input id="mcDefA" type="text" size="4" value="0"></label>
          <label><span id="mcDefBLbl"></span> <input id="mcDefB" type="text" size="4" value="1"></label>
          <button type="button" id="mcDefInt"></button>
        </div>
        <div class="mc-tools">
          <label><span id="mcSubstNameLbl"></span> <input id="mcSubstName" type="text" size="4" value="x"></label>
          <label><span id="mcSubstValLbl"></span> <input id="mcSubstVal" type="text" size="6" value="2"></label>
          <button type="button" id="mcSubst"></button>
        </div>
        <div class="mc-result" id="mcResult" aria-live="polite"></div>
        <div class="mc-mode" id="mcMode"></div>
        <div class="mc-assume" id="mcAssume"></div>
        <div class="mc-err" id="mcErr" role="status"></div>
        <div class="mc-tools">
          <button type="button" id="mcAdd"></button>
          <button type="button" id="mcKbToggle2"></button>
        </div>
      </div>
      <div>
        <strong id="mcHistTitle"></strong>
        <div class="mc-rows" id="mcRows"></div>
      </div>
    </div>
    <div class="mc-graph" id="mcGraphPanel" hidden>
      <div id="mcPlotLabel"></div>
      <canvas id="mcCanvas" width="480" height="280" aria-label="CAS plot"></canvas>
    </div>
  </div>
  <div class="mc-kbd" id="mcKeyboard" hidden></div>
  <div class="mc-hint" id="mcHint" aria-live="polite"></div>
`;
document.body.appendChild(root);

function persist() {
  if (persistKey) {
    try { localStorage.setItem(persistKey, JSON.stringify(doc)); } catch (e) { /* quota */ }
  }
}
function snapshot() {
  undoStack.push(cloneCasDoc(doc));
  if (undoStack.length > 80) undoStack.shift();
  redoStack = [];
}
function bump() {
  doc.revision = (doc.revision || 0) + 1;
  client.bumpRevision();
}

function assignmentsFromDoc() {
  return notebookAssignmentContext(doc.rows);
}

function definiteParts(source) {
  const m = String(source || "").match(/^(.*) ∫\[([^;]+);([^\]]+)\]$/);
  if (!m) return null;
  return { source: m[1], a: m[2], b: m[3] };
}

function isolateCycleRows() {
  const ctx = notebookAssignmentContext(doc.rows);
  const cyclic = new Set(ctx.cyclicRowIds);
  let changed = false;
  for (const row of doc.rows) {
    const line = parseNotebookLine(row.source);
    if (line.kind === "assign") {
      if (cyclic.has(row.id)) {
        if (!row.result || row.result.reason !== "cycle") {
          row.result = { ok: false, reason: "cycle" };
          changed = true;
        }
      } else if (row.result && row.result.reason === "cycle") {
        const r = ctx.resolved.results[row.id];
        if (r && r.ok) {
          row.result = {
            ok: true,
            kind: "assign",
            name: line.name,
            text: line.name + " := " + (ctx.resolved.values[line.name] || line.rhs),
            exact: true,
          };
          changed = true;
        }
      }
      continue;
    }
    if (!(row.result && row.result.reason === "cycle")) continue;
    const definite = definiteParts(row.source);
    row.result = runCasCommand(definite
      ? {
        cmd: "integrate",
        source: definite.source,
        definite: true,
        a: definite.a,
        b: definite.b,
        assignments: ctx.assignments,
        locale: lang(),
      }
      : {
        cmd: line.kind === "equation" ? "solve" : (row.op || "simplify"),
        source: row.op === "subst" ? String(row.source).split(" | ")[0] : row.source,
        assignments: ctx.assignments,
        locale: lang(),
        name: row.substName,
        value: row.substValue,
      });
    changed = true;
  }
  if (changed) persist();
  return changed;
}

function displayResult(result) {
  if (!result) return "";
  if (!result.ok) return "";
  if (doc.mode === "approx" && result.value != null && Number.isFinite(result.value) && result.kind !== "finite" && result.kind !== "system") {
    return String(result.value).replace(".", localeSpec(lang()).decimal);
  }
  return result.text || "";
}

function showLive(result) {
  live = result;
  const err = root.querySelector("#mcErr");
  const entry = root.querySelector("#mcEntry");
  if (!result) {
    root.querySelector("#mcResult").textContent = "";
    root.querySelector("#mcMode").textContent = "";
    root.querySelector("#mcAssume").textContent = "";
    err.textContent = "";
    entry.dataset.error = "0";
    return;
  }
  if (!result.ok) {
    root.querySelector("#mcResult").textContent = "";
    root.querySelector("#mcMode").textContent = "";
    root.querySelector("#mcAssume").textContent = "";
    err.textContent = errorText(result.reason, lang());
    entry.dataset.error = "1";
    return;
  }
  entry.dataset.error = "0";
  err.textContent = "";
  root.querySelector("#mcResult").textContent = displayResult(result);
  const label = doc.mode === "approx" && result.exact === false ? t("approx") : t("exact");
  root.querySelector("#mcMode").textContent = label;
  const assumes = []
    .concat(result.assumptions || [])
    .concat((result.conditions || []).map((c) => c.text));
  root.querySelector("#mcAssume").textContent = assumes.length ? t("assumptions") + ": " + [...new Set(assumes)].join(", ") : "";
}

async function runOp(cmd, extra = {}) {
  const src = (extra.source != null ? extra.source : root.querySelector("#mcExpr").value).trim();
  const { assignments } = assignmentsFromDoc();
  const line = parseNotebookLine(src);
  if (line.kind === "assign") {
    const cycleProbe = notebookAssignmentContext(doc.rows.concat([{ id: "draft", source: src }]));
    if (cycleProbe.resolved.results.draft && cycleProbe.resolved.results.draft.reason === "cycle") {
      showLive({ ok: false, reason: "cycle" });
      return cycleProbe.resolved.results.draft;
    }
  }
  root.querySelector("#mcHint").textContent = t("computing");
  const genBefore = client.getGeneration();
  const result = await client.request({
    cmd: line.kind === "assign" ? "assign" : cmd,
    source: src,
    assignments,
    locale: lang(),
    revision: doc.revision,
    timeoutMs: extra.timeoutMs || LIMITS.hardMs,
    ...extra,
  });
  if (result && result.reason === "stale") return result;
  if (result && result.generation != null && result.generation < client.getGeneration() && result.reason !== "timeout" && result.reason !== "crash") {
    return { ok: false, reason: "stale" };
  }
  showLive(result);
  root.querySelector("#mcHint").textContent = t("hint");
  if (doc.plot) drawPlot(src);
  return result;
}

function addRow(source, op, result) {
  if (doc.rows.length >= LIMITS.maxRows) return;
  const id = "cas-row-" + doc.nextSeq++;
  doc.rows.push({ id, source, op: op || "simplify", result: result || null });
  selectedId = id;
}

function renderChrome() {
  root.querySelector("#mcTitle").textContent = t("title");
  root.querySelector("#mcUndo").textContent = t("undo");
  root.querySelector("#mcRedo").textContent = t("redo");
  root.querySelector("#mcExact").textContent = t("exact");
  root.querySelector("#mcApprox").textContent = t("approx");
  root.querySelector("#mcMore").textContent = t("more");
  root.querySelector("#mcGeom").textContent = t("geometry");
  root.querySelector("#mcGraphBtn").textContent = t("graph");
  root.querySelector("#mcSci").textContent = t("sci");
  root.querySelector("#mcProb").textContent = t("prob");
  root.querySelector("#mcBack").textContent = t("back");
  root.querySelector("#mcKbToggle").textContent = kbOpen ? t("hideKb") : t("keyboard");
  root.querySelector("#mcKbToggle2").textContent = kbOpen ? t("hideKb") : t("keyboard");
  root.querySelector("#mcCopy").textContent = t("copy");
  root.querySelector("#mcSave").textContent = t("save");
  root.querySelector("#mcPng").textContent = t("png");
  root.querySelector("#mcInsert").textContent = t("insert");
  root.querySelector("#mcPlotToggle").textContent = doc.plot ? t("hidePlot") : t("plot");
  root.querySelector("#mcPlotToggle").setAttribute("aria-pressed", String(!!doc.plot));
  root.querySelector("#mcCancel").textContent = t("cancel");
  root.querySelector("#mcAdd").textContent = t("add");
  root.querySelector("#mcHistTitle").textContent = t("history");
  root.querySelector("#mcExpr").placeholder = t("placeholder");
  root.querySelector("#mcExpr").setAttribute("aria-label", t("placeholder"));
  root.querySelector("#mcSimplify").textContent = t("simplify");
  root.querySelector("#mcExpand").textContent = t("expand");
  root.querySelector("#mcFactor").textContent = t("factor");
  root.querySelector("#mcSolve").textContent = t("solve");
  root.querySelector("#mcDiff").textContent = t("diff");
  root.querySelector("#mcIntegrate").textContent = t("integrate");
  root.querySelector("#mcDefALbl").textContent = t("defA");
  root.querySelector("#mcDefBLbl").textContent = t("defB");
  root.querySelector("#mcDefInt").textContent = t("definite");
  root.querySelector("#mcSubstNameLbl").textContent = t("substName");
  root.querySelector("#mcSubstValLbl").textContent = t("substVal");
  root.querySelector("#mcSubst").textContent = t("subst");
  root.querySelector("#mcExact").setAttribute("aria-pressed", String(doc.mode === "exact"));
  root.querySelector("#mcApprox").setAttribute("aria-pressed", String(doc.mode === "approx"));
  root.querySelector("#mcHint").textContent = t("hint");
  root.querySelector("#mcGraphPanel").hidden = !doc.plot;
}

function renderRows() {
  const box = root.querySelector("#mcRows");
  box.innerHTML = "";
  for (const row of doc.rows) {
    const wrap = document.createElement("div");
    wrap.className = "mc-row";
    wrap.dataset.id = row.id;
    wrap.dataset.selected = selectedId === row.id ? "1" : "0";
    wrap.dataset.error = row.result && row.result.ok ? "0" : row.result ? "1" : "0";
    wrap.onclick = () => { selectedId = row.id; renderRows(); if (doc.plot) drawPlot(row.source); };
    const input = document.createElement("input");
    input.type = "text";
    input.value = row.source;
    input.dataset.expr = "1";
    input.dataset.row = row.id;
    input.setAttribute("aria-label", row.id);
    const commit = async () => {
      const current = doc.rows.find((r) => r.id === row.id);
      if (!current || input.value === current.source) return;
      snapshot();
      current.source = input.value;
      bump();
      persist();
      const result = await runOp(current.op || "simplify", { source: current.source });
      current.result = result;
      persist();
      renderAll();
    };
    input.onchange = commit;
    input.onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        commit();
      }
    };
    const copy = document.createElement("button");
    copy.type = "button";
    copy.textContent = t("copy");
    copy.onclick = (e) => { e.stopPropagation(); copyText(displayResult(row.result) || ""); };
    const rerun = document.createElement("button");
    rerun.type = "button";
    rerun.textContent = t(row.op === "factor" ? "factor" : row.op === "expand" ? "expand" : row.op === "solve" ? "solve" : row.op === "diff" ? "diff" : row.op === "integrate" ? "integrate" : row.op === "subst" ? "subst" : "simplify");
    rerun.onclick = async (e) => {
      e.stopPropagation();
      selectedId = row.id;
      snapshot();
      const result = await runOp(row.op || "simplify", row.op === "subst"
        ? { source: String(row.source).split(" | ")[0], name: row.substName || "x", value: row.substValue || "" }
        : { source: row.source });
      row.result = result;
      persist();
      renderAll();
    };
    const del = document.createElement("button");
    del.type = "button";
    del.textContent = t("del");
    del.onclick = (e) => {
      e.stopPropagation();
      snapshot();
      doc.rows = doc.rows.filter((r) => r.id !== row.id);
      bump();
      persist();
      renderAll();
    };
    const res = document.createElement("div");
    res.className = "mc-row-res";
    if (row.result && row.result.ok) {
      const label = doc.mode === "approx" && row.result.exact === false ? t("approx") : t("exact");
      res.textContent = displayResult(row.result) + " · " + label;
    } else if (row.result) {
      res.textContent = errorText(row.result.reason, lang());
    }
    wrap.append(input, copy, rerun, del, res);
    box.append(wrap);
  }
}

function renderKeyboard() {
  const kbd = root.querySelector("#mcKeyboard");
  kbd.hidden = !kbOpen;
  kbd.dataset.open = kbOpen ? "1" : "0";
  kbd.innerHTML = "";
  if (!kbOpen) return;
  const dec = localeSpec(lang()).decimal;
  const keys = [
    "7", "8", "9", "/", "(", ")",
    "4", "5", "6", "*", "^", ":=",
    "1", "2", "3", "-", "sqrt(", "x",
    "0", dec, "+", "=", "y", "←",
    "sin(", "cos(", "tan(", "exp(", "ln(", "abs(",
    "←", "→", "⌫", "Enter", "pi", ",",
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
  return root.querySelector("#mcExpr");
}

function insertKey(key) {
  const el = focusedExpr();
  if (!el) return;
  if (key === "Enter") {
    root.querySelector("#mcSimplify").click();
    return;
  }
  const start = el.selectionStart ?? el.value.length;
  const end = el.selectionEnd ?? el.value.length;
  if (key === "←") {
    const p = Math.max(0, start - 1);
    el.setSelectionRange(p, p);
    el.focus();
    return;
  }
  if (key === "→") {
    const p = Math.min(el.value.length, start + 1);
    el.setSelectionRange(p, p);
    el.focus();
    return;
  }
  if (key === "⌫") {
    if (start !== end) el.value = el.value.slice(0, start) + el.value.slice(end);
    else if (start > 0) el.value = el.value.slice(0, start - 1) + el.value.slice(start);
    const p = start === end ? Math.max(0, start - 1) : start;
    el.setSelectionRange(p, p);
    el.focus();
    return;
  }
  el.value = el.value.slice(0, start) + key + el.value.slice(end);
  const p = start + key.length;
  el.setSelectionRange(p, p);
  el.focus();
}

function renderAll() {
  isolateCycleRows();
  renderChrome();
  renderRows();
  renderKeyboard();
  if (live) showLive(live);
  if (doc.plot) drawPlot(selectedSource());
}

function selectedSource() {
  const row = doc.rows.find((r) => r.id === selectedId);
  if (row) return row.source;
  return root.querySelector("#mcExpr").value;
}

async function drawPlot(src) {
  const canvas = root.querySelector("#mcCanvas");
  if (!canvas || !doc.plot) return;
  const panel = root.querySelector("#mcGraphPanel");
  panel.hidden = false;
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(240, Math.floor(rect.width || 480));
  canvas.height = Math.max(160, Math.floor(rect.height || 280));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#E4E0F4";
  ctx.beginPath();
  ctx.moveTo(0, canvas.height / 2);
  ctx.lineTo(canvas.width, canvas.height / 2);
  ctx.moveTo(canvas.width / 2, 0);
  ctx.lineTo(canvas.width / 2, canvas.height);
  ctx.stroke();
  const line = parseNotebookLine(src || "");
  const expr = line.kind === "equation" ? line.left : line.kind === "assign" ? line.rhs : src;
  const sampled = await client.request({
    cmd: "plotSample",
    source: expr,
    locale: lang(),
    xmin: -5,
    xmax: 5,
    n: 180,
    timeoutMs: LIMITS.hardMs,
  });
  if (!sampled || !sampled.ok || !sampled.points) return;
  const ys = sampled.points.map((p) => p.y).filter((y) => y != null);
  const ymin = Math.min(-1, ...ys);
  const ymax = Math.max(1, ...ys);
  const X = (x) => ((x + 5) / 10) * canvas.width;
  const Y = (y) => canvas.height - ((y - ymin) / (ymax - ymin || 1)) * canvas.height;
  ctx.strokeStyle = "#5546D9";
  ctx.beginPath();
  let started = false;
  for (const p of sampled.points) {
    if (p.y == null) { started = false; continue; }
    const x = X(p.x);
    const y = Y(p.y);
    if (!started) { ctx.moveTo(x, y); started = true; }
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  root.querySelector("#mcPlotLabel").textContent = "f(x) = " + (expr || "");
}

function copyText(text) {
  if (!text) return;
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(() => {});
  root.querySelector("#mcHint").textContent = t("copied");
}

function download(name, blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}

function exportPng() {
  const c = document.createElement("canvas");
  c.width = 900;
  c.height = 520;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#18181B";
  ctx.font = "24px sans-serif";
  ctx.fillText(t("title"), 24, 40);
  ctx.font = "18px sans-serif";
  let y = 84;
  for (const row of doc.rows.slice(-8)) {
    const line = row.source + " → " + (row.result && row.result.ok ? displayResult(row.result) : errorText(row.result && row.result.reason, lang()));
    ctx.fillText(line, 24, y);
    y += 36;
  }
  return c.toDataURL("image/png");
}

function closeOthers() {
  if (window.NumioMath && typeof window.NumioMath.close === "function") window.NumioMath.close();
  if (window.NumioGraph && typeof window.NumioGraph.close === "function") window.NumioGraph.close();
  if (window.NumioSci && typeof window.NumioSci.close === "function") window.NumioSci.close();
  if (window.NumioProb && typeof window.NumioProb.close === "function") window.NumioProb.close();
  if (window.NumioSpace3 && typeof window.NumioSpace3.close === "function") window.NumioSpace3.close();
}

function openCas() {
  closeOthers();
  doc = loadDoc();
  isolateCycleRows();
  root.hidden = false;
  renderAll();
  root.querySelector("#mcExpr").focus();
}
function closeCas() {
  persist();
  root.hidden = true;
}

async function commitDraft(cmd) {
  const src = root.querySelector("#mcExpr").value.trim();
  if (!src) {
    showLive({ ok: false, reason: "empty" });
    return;
  }
  snapshot();
  const result = await runOp(cmd, { source: src });
  addRow(src, cmd, result);
  bump();
  persist();
  root.querySelector("#mcExpr").value = "";
  renderAll();
}

root.querySelector("#mcBack").onclick = closeCas;
root.querySelector("#mcGeom").onclick = () => {
  closeCas();
  if (window.NumioMath && typeof window.NumioMath.open === "function") window.NumioMath.open();
};
root.querySelector("#mcGraphBtn").onclick = () => {
  closeCas();
  if (window.NumioGraph && typeof window.NumioGraph.open === "function") window.NumioGraph.open();
};
root.querySelector("#mcSci").onclick = () => {
  closeCas();
  if (window.NumioSci && typeof window.NumioSci.open === "function") window.NumioSci.open();
};
root.querySelector("#mcProb").onclick = () => {
  closeCas();
  if (window.NumioProb && typeof window.NumioProb.open === "function") window.NumioProb.open();
};
root.querySelector("#mcUndo").onclick = () => {
  if (!undoStack.length) return;
  redoStack.push(cloneCasDoc(doc));
  doc = loadCasDoc(undoStack.pop());
  persist();
  renderAll();
};
root.querySelector("#mcRedo").onclick = () => {
  if (!redoStack.length) return;
  undoStack.push(cloneCasDoc(doc));
  doc = loadCasDoc(redoStack.pop());
  persist();
  renderAll();
};
root.querySelector("#mcExact").onclick = () => { doc.mode = "exact"; persist(); renderAll(); };
root.querySelector("#mcApprox").onclick = () => { doc.mode = "approx"; persist(); renderAll(); };
root.querySelector("#mcMore").onclick = () => {
  const top = root.querySelector(".mc-top");
  const open = top.dataset.more === "1";
  top.dataset.more = open ? "0" : "1";
  root.querySelector("#mcMore").setAttribute("aria-expanded", String(!open));
};
root.querySelector("#mcKbToggle").onclick = root.querySelector("#mcKbToggle2").onclick = () => {
  kbOpen = !kbOpen;
  renderKeyboard();
  renderChrome();
};
root.querySelector("#mcSimplify").onclick = () => commitDraft("simplify");
root.querySelector("#mcExpand").onclick = () => commitDraft("expand");
root.querySelector("#mcFactor").onclick = () => commitDraft("factor");
root.querySelector("#mcSolve").onclick = () => commitDraft("solve");
root.querySelector("#mcDiff").onclick = () => commitDraft("diff");
root.querySelector("#mcIntegrate").onclick = () => commitDraft("integrate");
root.querySelector("#mcDefInt").onclick = async () => {
  const src = root.querySelector("#mcExpr").value.trim();
  snapshot();
  const result = await runOp("integrate", {
    source: src,
    definite: true,
    a: root.querySelector("#mcDefA").value,
    b: root.querySelector("#mcDefB").value,
  });
  addRow(src + " ∫[" + root.querySelector("#mcDefA").value + ";" + root.querySelector("#mcDefB").value + "]", "integrate", result);
  bump();
  persist();
  renderAll();
};
root.querySelector("#mcSubst").onclick = async () => {
  const src = root.querySelector("#mcExpr").value.trim();
  if (!src) {
    showLive({ ok: false, reason: "empty" });
    return;
  }
  snapshot();
  const name = (root.querySelector("#mcSubstName").value || "x").trim() || "x";
  const value = (root.querySelector("#mcSubstVal").value || "").trim();
  const result = await runOp("subst", { source: src, name, value });
  addRow(src + " | " + name + "=" + value, "subst", result);
  const last = doc.rows[doc.rows.length - 1];
  if (last) {
    last.substName = name;
    last.substValue = value;
  }
  bump();
  persist();
  root.querySelector("#mcExpr").value = "";
  renderAll();
};
root.querySelector("#mcAdd").onclick = () => commitDraft("simplify");
root.querySelector("#mcCopy").onclick = () => copyText(displayResult(live) || "");
root.querySelector("#mcSave").onclick = () => download("numio-cas.json", new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" }));
root.querySelector("#mcPng").onclick = () => {
  const a = document.createElement("a");
  a.href = exportPng();
  a.download = "numio-cas.png";
  a.click();
};
root.querySelector("#mcInsert").onclick = () => {
  const src = exportPng();
  if (window.NumioMathInsert) window.NumioMathInsert(src, cloneCasDoc(doc));
  root.querySelector("#mcHint").textContent = t("inserted");
};
root.querySelector("#mcPlotToggle").onclick = () => {
  doc.plot = !doc.plot;
  persist();
  renderAll();
};
root.querySelector("#mcCancel").onclick = () => {
  client.cancel();
  showLive({ ok: false, reason: "timeout" });
};
root.querySelector("#mcExpr").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    const line = parseNotebookLine(root.querySelector("#mcExpr").value);
    commitDraft(line.kind === "equation" ? "solve" : "simplify");
  }
});

window.addEventListener("resize", () => { if (!root.hidden && doc.plot) drawPlot(selectedSource()); });

window.NumioCas = {
  open: openCas,
  close: closeCas,
  isOpen: () => !root.hidden,
  getDoc: () => cloneCasDoc(doc),
  persist,
  load: (raw) => {
    doc = loadCasDoc(raw);
    isolateCycleRows();
    persist();
    if (!root.hidden) renderAll();
  },
  run: (cmd, source, extra) => runOp(cmd, { source, ...(extra || {}) }),
  client,
};

if (new URLSearchParams(location.search).get("workshop") === "cas") {
  const wait = () => {
    if (document.body) openCas();
    else setTimeout(wait, 20);
  };
  wait();
}
