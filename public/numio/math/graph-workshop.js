import { createViewport, toScreen, toWorld, zoomAt, pan, fitPoints, adaptiveStep } from "./viewport.js";
import { formatNumber, localeSpec } from "./expr.js";
import {
  sampleCurve,
  specialPoints,
  findIntersections,
  buildValueTable,
  tableToCsv,
  parseCsv,
  parseDataLines,
  linearRegression,
  visibleInterval,
  evalFn,
} from "./graph.js";
import { linePoints, shadePolygons } from "./implicit.js";
import { SHEET_COLS, SHEET_ROWS, addrOf } from "./sheet.js";

const STR = {
  da: {
    title: "Matematikværksted · Graftegning",
    back: "Tilbage til tavlen",
    geometry: "Geometri",
    sci: "Videnskabelig",
    prob: "Sandsynlighed",
    undo: "Fortryd",
    redo: "Gentag",
    more: "Flere",
    expr: "Udtryk",
    tools: "Værktøjer",
    table: "Værditabel",
    add: "Tilføj udtryk",
    placeholder: "f(x)=x^2-4, x=2, y>x eller a=1",
    keyboard: "Matematiktastatur",
    hideKb: "Skjul tastatur",
    fit: "Tilpas",
    reset: "Nulstil visning",
    zoomIn: "Zoom ind",
    zoomOut: "Zoom ud",
    point: "Punkt",
    line: "Linje",
    segment: "Linjestykke",
    special: "Særlige punkter",
    data: "Data",
    dataHint: "Ét punkt pr. linje, fx 0;1",
    start: "Start",
    end: "Slut",
    step: "Trin",
    csvCopy: "Kopiér CSV",
    csvExport: "Eksportér CSV",
    csvImport: "Importér CSV",
    noneInterval: "ingen fundne i interval",
    approx: "tilnærmet",
    exact: "eksakt",
    sliderOffer: "Opret skyder",
    unknown: "Ukendt symbol",
    error: "Ugyldigt udtryk",
    cycle: "Cyklisk definition afvist",
    hide: "Skjul",
    show: "Vis",
    del: "Slet",
    rename: "Navn",
    duplicate: "Navnet er allerede i brug.",
    badName: "Navnet skal starte med et bogstav og kun bruge bogstaver, tal eller _.",
    reservedName: "Navnet er reserveret.",
    min: "Min",
    max: "Max",
    animate: "Animér",
    pause: "Pause",
    stop: "Stop",
    regression: "Lineær regression",
    noSlope: "Ingen entydig hældning",
    sample: "Antal",
    yInt: "Skæring med y-aksen",
    roots: "Rødder",
    vertex: "Ekstremum",
    intersections: "Skæringer",
    save: "Gem JSON",
    importJson: "Importér JSON",
    insert: "Indsæt på tavlen",
    invalidTable: "Trin skal være positivt og rækker inden for grænsen.",
    invalidCsv: "CSV-cellen er ugyldig.",
    reduced: "Animation er slået fra på grund af reduceret bevægelse.",
    visible: "Synlig",
    color: "Farve",
    sheet: "Ark",
    calc: "Numerisk analyse",
    deriv: "Afledt",
    tangent: "Tangent",
    integral: "Integral",
    atX: "x =",
    interval: "Interval",
    disc: "Diskontinuitet i intervallet",
    needInterval: "Angiv et interval",
    plotRange: "Plot område",
    copyCell: "Kopiér",
    pasteCell: "Indsæt",
    sheetCsv: "Ark-CSV",
    casDeferred: "Symbolsk CAS er udskudt.",
    openBound: "Åben rand",
    closedBound: "Lukket rand",
  },
  de: {
    title: "Mathematikwerkstatt · Grafik",
    back: "Zurück zur Tafel",
    geometry: "Geometrie",
    sci: "Wissenschaftlich",
    prob: "Wahrscheinlichkeit",
    undo: "Rückgängig",
    redo: "Wiederholen",
    more: "Mehr",
    expr: "Ausdrücke",
    tools: "Werkzeuge",
    table: "Wertetabelle",
    add: "Ausdruck hinzufügen",
    placeholder: "f(x)=x^2-4 oder a=1",
    keyboard: "Mathematiktastatur",
    hideKb: "Tastatur ausblenden",
    fit: "Einpassen",
    reset: "Ansicht zurücksetzen",
    zoomIn: "Vergrößern",
    zoomOut: "Verkleinern",
    point: "Punkt",
    line: "Gerade",
    segment: "Strecke",
    special: "Besondere Punkte",
    data: "Daten",
    dataHint: "Ein Punkt pro Zeile, z. B. 0;1",
    start: "Start",
    end: "Ende",
    step: "Schritt",
    csvCopy: "CSV kopieren",
    csvExport: "CSV exportieren",
    csvImport: "CSV importieren",
    noneInterval: "keine im Intervall gefunden",
    approx: "näherungsweise",
    exact: "exakt",
    sliderOffer: "Schieberegler erzeugen",
    unknown: "Unbekanntes Symbol",
    error: "Ungültiger Ausdruck",
    cycle: "Zyklische Definition abgelehnt",
    hide: "Ausblenden",
    show: "Einblenden",
    del: "Löschen",
    rename: "Name",
    duplicate: "Der Name ist bereits vergeben.",
    badName: "Der Name muss mit einem Buchstaben beginnen und darf nur Buchstaben, Ziffern oder _ enthalten.",
    reservedName: "Der Name ist reserviert.",
    min: "Min",
    max: "Max",
    animate: "Animieren",
    pause: "Pause",
    stop: "Stopp",
    regression: "Lineare Regression",
    noSlope: "Keine eindeutige Steigung",
    sample: "Anzahl",
    yInt: "Schnitt mit der y-Achse",
    roots: "Nullstellen",
    vertex: "Extremum",
    intersections: "Schnittpunkte",
    save: "JSON speichern",
    importJson: "JSON importieren",
    insert: "Auf die Tafel legen",
    invalidTable: "Schritt muss positiv sein und die Zeilengrenze einhalten.",
    invalidCsv: "Die CSV-Zelle ist ungültig.",
    reduced: "Animation ist wegen reduzierter Bewegung ausgeschaltet.",
    visible: "Sichtbar",
    color: "Farbe",
    sheet: "Blatt",
    calc: "Numerische Analyse",
    deriv: "Ableitung",
    tangent: "Tangente",
    integral: "Integral",
    atX: "x =",
    interval: "Intervall",
    disc: "Unstetigkeit im Intervall",
    needInterval: "Intervall angeben",
    plotRange: "Bereich plotten",
    copyCell: "Kopieren",
    pasteCell: "Einfügen",
    sheetCsv: "Blatt-CSV",
    casDeferred: "Symbolisches CAS ist zurückgestellt.",
    openBound: "Offener Rand",
    closedBound: "Geschlossener Rand",
  },
  en: {
    title: "Math workshop · Graphing",
    back: "Back to board",
    geometry: "Geometry",
    sci: "Scientific",
    prob: "Probability",
    undo: "Undo",
    redo: "Redo",
    more: "More",
    expr: "Expressions",
    tools: "Tools",
    table: "Value table",
    add: "Add expression",
    placeholder: "f(x)=x^2-4 or a=1",
    keyboard: "Math keyboard",
    hideKb: "Hide keyboard",
    fit: "Fit",
    reset: "Reset view",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    point: "Point",
    line: "Line",
    segment: "Segment",
    special: "Special points",
    data: "Data",
    dataHint: "One point per line, e.g. 0,1",
    start: "Start",
    end: "End",
    step: "Step",
    csvCopy: "Copy CSV",
    csvExport: "Export CSV",
    csvImport: "Import CSV",
    noneInterval: "none found in interval",
    approx: "approx",
    exact: "exact",
    sliderOffer: "Create slider",
    unknown: "Unknown symbol",
    error: "Invalid expression",
    cycle: "Cyclic definition rejected",
    hide: "Hide",
    show: "Show",
    del: "Delete",
    rename: "Name",
    duplicate: "That name is already in use.",
    badName: "The name must start with a letter and use only letters, digits, or _.",
    reservedName: "That name is reserved.",
    min: "Min",
    max: "Max",
    animate: "Animate",
    pause: "Pause",
    stop: "Stop",
    regression: "Linear regression",
    noSlope: "No unique slope",
    sample: "Sample size",
    yInt: "y-intercept",
    roots: "Roots",
    vertex: "Extremum",
    intersections: "Intersections",
    save: "Save JSON",
    importJson: "Import JSON",
    insert: "Insert on board",
    invalidTable: "Step must be positive and rows must stay within the limit.",
    invalidCsv: "The CSV cell is invalid.",
    reduced: "Animation is off because of reduced motion.",
    visible: "Visible",
    color: "Colour",
    sheet: "Sheet",
    calc: "Numeric analysis",
    deriv: "Derivative",
    tangent: "Tangent",
    integral: "Integral",
    atX: "x =",
    interval: "Interval",
    disc: "Discontinuity in the interval",
    needInterval: "Enter an interval",
    plotRange: "Plot range",
    copyCell: "Copy",
    pasteCell: "Paste",
    sheetCsv: "Sheet CSV",
    casDeferred: "Symbolic CAS is deferred.",
    openBound: "Open boundary",
    closedBound: "Closed boundary",
  },
};

function lang() {
  let code = document.documentElement.lang || "da";
  try { code = localStorage.getItem("mathetavle-lang") || code; } catch (e) { /* default */ }
  return STR[code] ? code : "da";
}
function t(key) {
  const packed = "mg." + key;
  if (typeof globalThis.t === "function") {
    const v = globalThis.t(packed);
    if (v && v !== packed) return v;
  }
  return STR[lang()][key] || STR.da[key] || key;
}

function kernel() {
  return window.NumioMath && window.NumioMath.kernel;
}

const persistKey = (() => {
  const params = new URLSearchParams(location.search);
  const named = params.get("mtInstance");
  const embedded = window.parent !== window;
  if (named) return "numio-math-v1:" + named;
  if (embedded) return null;
  try {
    const existing = sessionStorage.getItem("numio-math-tab");
    if (existing) return "numio-math-v1:standalone-" + existing;
    const id = Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem("numio-math-tab", id);
    return "numio-math-v1:standalone-" + id;
  } catch (e) {
    return "numio-math-v1:standalone";
  }
})();

const root = document.createElement("div");
root.id = "mathGraph";
root.hidden = true;
root.setAttribute("role", "application");
root.innerHTML = `
  <div class="mg-top">
    <strong id="mgTitle"></strong>
    <div class="mg-top-bar">
      <button type="button" id="mgUndo"></button>
      <button type="button" id="mgRedo"></button>
      <button type="button" id="mgMore" class="mg-more" aria-expanded="false"></button>
      <button type="button" id="mgGeom"></button>
      <button type="button" id="mgSci"></button>
      <button type="button" id="mgProb"></button>
      <button type="button" id="mgBack"></button>
    </div>
    <div class="mg-top-actions" id="mgMoreMenu">
      <button type="button" id="mgFit"></button>
      <button type="button" id="mgReset"></button>
      <button type="button" id="mgZout"></button>
      <button type="button" id="mgZin"></button>
      <button type="button" id="mgKbToggle"></button>
      <button type="button" id="mgSave"></button>
      <button type="button" id="mgImport"></button>
      <input type="file" id="mgImportFile" accept="application/json,.json" hidden>
      <button type="button" id="mgInsert"></button>
    </div>
  </div>
  <div class="mg-body">
    <aside class="mg-panel">
      <div class="mg-tabs" role="tablist" id="mgTabList">
        <button type="button" id="mgTabExpr" role="tab" aria-selected="true" aria-controls="mgExpr"></button>
        <button type="button" id="mgTabTools" role="tab" aria-selected="false" aria-controls="mgTools"></button>
        <button type="button" id="mgTabTable" role="tab" aria-selected="false" aria-controls="mgTable"></button>
        <button type="button" id="mgTabSheet" role="tab" aria-selected="false" aria-controls="mgSheet"></button>
      </div>
      <div class="mg-pane" id="mgExpr" role="tabpanel"></div>
      <div class="mg-pane" id="mgTools" role="tabpanel" hidden></div>
      <div class="mg-pane" id="mgTable" role="tabpanel" hidden></div>
      <div class="mg-pane" id="mgSheet" role="tabpanel" hidden></div>
    </aside>
    <div class="mg-stage"><canvas id="mgCanvas" tabindex="0"></canvas></div>
  </div>
  <div class="mg-hint" id="mgHint" aria-live="polite"></div>
`;
document.body.appendChild(root);

const canvas = root.querySelector("#mgCanvas");
const ctx = canvas.getContext("2d");
let view = createViewport({ x: 0, y: 0, k: 48 });
let tab = "expr";
let tool = "pan";
let pending = [];
let drag = null;
let highlight = null;
let anim = null;
let kbOpen = false;
let tableSpec = { start: -5, end: 5, step: 1 };
let extraX = [];
let showSpecial = true;
let sheetSel = "A1";
let sheetClip = null;
let calcSpec = { x: 1, a: -5, b: 5 };
const pointers = new Map();

function persist() {
  const k = kernel();
  if (!k) return;
  const live = k.peekDocument();
  live.graphState = { table: { ...tableSpec }, extraX: extraX.slice() };
  k.setView(view);
  const doc = k.serialize();
  doc.viewState = { ...view };
  doc.graphState = live.graphState;
  if (persistKey) {
    try { localStorage.setItem(persistKey, JSON.stringify(doc)); } catch (e) { /* quota */ }
  }
}

function fmt(n) {
  return formatNumber(n, lang(), 6);
}

function setTab(next) {
  tab = next;
  root.querySelector("#mgTabExpr").setAttribute("aria-selected", String(next === "expr"));
  root.querySelector("#mgTabTools").setAttribute("aria-selected", String(next === "tools"));
  root.querySelector("#mgTabTable").setAttribute("aria-selected", String(next === "table"));
  root.querySelector("#mgTabSheet").setAttribute("aria-selected", String(next === "sheet"));
  root.querySelector("#mgExpr").hidden = next !== "expr";
  root.querySelector("#mgTools").hidden = next !== "tools";
  root.querySelector("#mgTable").hidden = next !== "table";
  root.querySelector("#mgSheet").hidden = next !== "sheet";
}

function graphObjects() {
  const k = kernel();
  return k ? k.getDocument().objects : [];
}

function functions() {
  return graphObjects().filter((o) => o.kind === "function");
}

function renderExpr() {
  const pane = root.querySelector("#mgExpr");
  const k = kernel();
  const rows = graphObjects().filter((o) => o.kind === "function" || o.kind === "scalar" || o.kind === "implicit" || o.kind === "inequality");
  pane.innerHTML = "";
  for (const obj of rows) {
    const ev = k.getEval(obj.id);
    const row = document.createElement("div");
    row.className = "mg-row";
    row.dataset.id = obj.id;
    const err = (obj.definition.args && obj.definition.args.error) || (ev && ev.status === "error" ? ev.reason : "");
    if (err) row.dataset.error = "1";
    const vis = document.createElement("button");
    vis.type = "button";
    vis.textContent = obj.style.hidden ? t("show") : t("hide");
    vis.setAttribute("aria-pressed", String(!obj.style.hidden));
    vis.onclick = () => { k.setStyle(obj.id, { hidden: !obj.style.hidden }); persist(); renderAll(); draw(); };
    const color = document.createElement("input");
    color.type = "color";
    color.className = "mg-swatch";
    color.value = obj.style.color || "#5546D9";
    color.setAttribute("aria-label", t("color"));
    color.oninput = () => { k.setStyle(obj.id, { color: color.value }); persist(); draw(); };
    const input = document.createElement("input");
    input.type = "text";
    input.value = obj.definition.args.source || (obj.definition.op === "slider" ? obj.label + "=" + fmt(obj.definition.args.value).replace(",", ".") : obj.label);
    input.setAttribute("aria-label", obj.label);
    input.dataset.expr = "1";
    input.onchange = () => applyRow(obj.id, input.value, row);
    const del = document.createElement("button");
    del.type = "button";
    del.textContent = t("del");
    del.onclick = () => { k.deleteCascade(obj.id); persist(); renderAll(); draw(); };
    row.append(vis, color, input, del);
    if (obj.kind === "function" || obj.kind === "implicit" || obj.kind === "inequality") {
      const nameLab = document.createElement("label");
      nameLab.className = "mg-name";
      nameLab.textContent = t("rename");
      const nameInp = document.createElement("input");
      nameInp.type = "text";
      nameInp.value = obj.label;
      nameInp.dataset.rename = "1";
      nameInp.setAttribute("aria-label", t("rename") + " " + obj.label);
      nameInp.onchange = () => applyRename(obj.id, nameInp.value);
      nameLab.append(nameInp);
      row.append(nameLab);
    }
    if (err) {
      const e = document.createElement("div");
      e.className = "mg-err";
      e.textContent = t("error") + ": " + err;
      row.append(e);
    }
    if (obj.definition.op === "slider" && ev && ev.status === "valid") {
      const sl = document.createElement("div");
      sl.className = "mg-slider";
      const range = document.createElement("input");
      range.type = "range";
      range.min = ev.value.min;
      range.max = ev.value.max;
      range.step = ev.value.step;
      range.value = ev.value.value;
      range.setAttribute("aria-label", obj.label);
      range.oninput = () => {
        k.setSlider(obj.id, { value: Number(range.value) });
        persist();
        draw();
        renderTable();
        renderSpecial();
      };
      const meta = document.createElement("div");
      meta.textContent = obj.label + " = " + fmt(ev.value.value);
      const min = document.createElement("input");
      min.type = "text"; min.value = String(ev.value.min); min.setAttribute("aria-label", t("min"));
      const max = document.createElement("input");
      max.type = "text"; max.value = String(ev.value.max); max.setAttribute("aria-label", t("max"));
      const step = document.createElement("input");
      step.type = "text"; step.value = String(ev.value.step); step.setAttribute("aria-label", t("step"));
      const apply = document.createElement("button");
      apply.type = "button"; apply.textContent = t("step");
      apply.onclick = () => {
        k.setSlider(obj.id, { min: Number(min.value), max: Number(max.value), step: Number(step.value), value: Number(range.value) });
        persist(); renderAll(); draw();
      };
      const animBtn = document.createElement("button");
      animBtn.type = "button"; animBtn.id = "mgAnim"; animBtn.textContent = t("animate");
      animBtn.onclick = () => startAnim(obj.id);
      const pauseBtn = document.createElement("button");
      pauseBtn.type = "button"; pauseBtn.textContent = t("pause");
      pauseBtn.onclick = () => pauseAnim();
      const stopBtn = document.createElement("button");
      stopBtn.type = "button"; stopBtn.textContent = t("stop");
      stopBtn.onclick = () => stopAnim();
      sl.append(meta, range, min, max, step, apply, animBtn, pauseBtn, stopBtn);
      row.append(sl);
    }
    pane.append(row);
  }
  const add = document.createElement("div");
  add.className = "mg-row";
  const input = document.createElement("input");
  input.type = "text";
  input.id = "mgNewExpr";
  input.placeholder = t("placeholder");
  input.setAttribute("aria-label", t("add"));
  input.dataset.expr = "1";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "mgAddExpr";
  btn.textContent = t("add");
  btn.onclick = () => addExpr(input.value);
  input.onkeydown = (e) => { if (e.key === "Enter") addExpr(input.value); };
  add.append(document.createElement("span"), document.createElement("span"), input, btn);
  pane.append(add);
  const kbBtn = document.createElement("button");
  kbBtn.type = "button";
  kbBtn.id = "mgKbToggle2";
  kbBtn.textContent = kbOpen ? t("hideKb") : t("keyboard");
  kbBtn.onclick = toggleKeyboard;
  pane.append(kbBtn);
  const kbd = document.createElement("div");
  kbd.className = "mg-kbd";
  kbd.id = "mgKeyboard";
  kbd.hidden = !kbOpen;
  const keys = ["7", "8", "9", "/", "(", ")", "4", "5", "6", "*", "^", "x", "1", "2", "3", "-", "sqrt", "abs", "0", lang() === "en" ? "." : ",", lang() === "en" ? "," : ";", "+", "sin", "cos", "tan", "exp", "ln", "log", "pi", "y=", "x=", "f(x)=", "<", ">", "if", "piecewise"];
  for (const key of keys) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = key;
    b.onclick = () => insertKey(key);
    kbd.append(b);
  }
  pane.append(kbd);
  renderSpecial();
}

function focusedExpr() {
  const el = document.activeElement;
  if (el && el.dataset && el.dataset.expr) return el;
  return root.querySelector("#mgNewExpr");
}
function insertKey(key) {
  const el = focusedExpr();
  if (!el) return;
  const start = el.selectionStart || el.value.length;
  const end = el.selectionEnd || el.value.length;
  el.value = el.value.slice(0, start) + key + el.value.slice(end);
  el.focus();
  const pos = start + key.length;
  el.setSelectionRange(pos, pos);
}
function toggleKeyboard() {
  kbOpen = !kbOpen;
  renderExpr();
}

function addExpr(source) {
  const k = kernel();
  const res = k.addGraphRow(source, lang());
  if (!res.ok && res.reason === "unknown-symbol") {
    const name = (res.unknown || [])[0];
    root.querySelector("#mgHint").textContent = t("unknown") + " " + name;
    const offer = document.createElement("button");
    offer.type = "button";
    offer.id = "mgOfferSlider";
    offer.textContent = t("sliderOffer") + " " + name;
    offer.onclick = () => {
      k.createSliderFor(name, 1);
      const again = k.addGraphRow(source, lang());
      persist();
      renderAll();
      draw();
      if (!again.ok) root.querySelector("#mgHint").textContent = again.reason;
    };
    root.querySelector("#mgExpr").append(offer);
    return;
  }
  if (!res.ok) {
    if (res.reason === "cycle") root.querySelector("#mgHint").textContent = t("cycle");
    else if (res.reason === "duplicate-label") root.querySelector("#mgHint").textContent = t("duplicate");
    else if (res.reason === "reserved-name") root.querySelector("#mgHint").textContent = t("reservedName");
    else if (res.reason === "bad-name") root.querySelector("#mgHint").textContent = t("badName");
    else {
      const kept = k.addGraphRow(source, lang(), { keepInvalid: true });
      persist();
      renderAll();
      draw();
      root.querySelector("#mgHint").textContent = t("error");
      return kept;
    }
    return;
  }
  persist();
  renderAll();
  draw();
}

function hintForReason(reason) {
  if (reason === "duplicate-label") return t("duplicate");
  if (reason === "reserved-name") return t("reservedName");
  if (reason === "bad-name") return t("badName");
  if (reason === "cycle") return t("cycle");
  return t("error");
}

function applyRow(id, source, row) {
  const k = kernel();
  const before = k.serialize();
  const res = k.updateGraphRow(id, source, lang());
  if (!res.ok && res.reason === "unknown-symbol") {
    k.load(before);
    root.querySelector("#mgHint").textContent = t("unknown") + " " + (res.unknown || []).join(", ");
    renderAll();
    return;
  }
  if (!res.ok && (res.reason === "cycle" || res.reason === "duplicate-label" || res.reason === "reserved-name" || res.reason === "bad-name")) {
    if (res.reason === "cycle") k.load(before);
    root.querySelector("#mgHint").textContent = hintForReason(res.reason);
    renderAll();
    return;
  }
  persist();
  renderAll();
  draw();
}

function applyRename(id, nextLabel) {
  const k = kernel();
  const res = k.renameGraphRow(id, nextLabel);
  if (!res.ok) {
    root.querySelector("#mgHint").textContent = hintForReason(res.reason);
    renderAll();
    return;
  }
  root.querySelector("#mgHint").textContent = "";
  persist();
  renderAll();
  draw();
}

function renderSpecial() {
  let box = root.querySelector("#mgSpecial");
  if (!box) {
    box = document.createElement("div");
    box.id = "mgSpecial";
    box.className = "mg-special";
    root.querySelector("#mgExpr").append(box);
  }
  const k = kernel();
  const w = canvas.clientWidth || 800;
  const h = canvas.clientHeight || 600;
  const vis = visibleInterval(view, w, h);
  const fns = functions().filter((o) => !o.style.hidden && k.getEval(o.id) && k.getEval(o.id).status === "valid");
  const lines = [];
  for (const obj of fns) {
    const ev = k.getEval(obj.id);
    const sp = specialPoints(ev.value.ast, ev.value.params, vis.x0, vis.x1);
    const yi = sp.yIntercept.ok ? fmt(sp.yIntercept.y) : "–";
    const roots = sp.roots.roots.length
      ? sp.roots.roots.map((r) => fmt(r.x) + (r.exact ? "" : " (" + t("approx") + ")")).join(", ")
      : t("noneInterval");
    const ext = sp.extrema.points.length
      ? sp.extrema.points.map((p) => "(" + fmt(p.x) + "; " + fmt(p.y) + ")" + (p.exact ? "" : " (" + t("approx") + ")")).join(", ")
      : t("noneInterval");
    lines.push("<strong>" + obj.label + "</strong> · " + t("yInt") + ": " + yi + " · " + t("roots") + ": " + roots + " · " + t("vertex") + ": " + ext);
  }
  if (fns.length >= 2) {
    for (let i = 0; i < fns.length; i++) {
      for (let j = i + 1; j < fns.length; j++) {
        const a = k.getEval(fns[i].id).value;
        const b = k.getEval(fns[j].id).value;
        const hit = findIntersections(a.ast, b.ast, a.params, b.params, vis.x0, vis.x1);
        const txt = hit.points.length
          ? hit.points.map((p) => "(" + fmt(p.x) + "; " + fmt(p.y) + ")" + (p.exact ? "" : " (" + t("approx") + ")")).join(", ")
          : t("noneInterval");
        lines.push(t("intersections") + " " + fns[i].label + " ∩ " + fns[j].label + ": " + txt);
      }
    }
  }
  box.innerHTML = lines.join("<br>");
}

function renderTools() {
  const pane = root.querySelector("#mgTools");
  pane.innerHTML = "";
  for (const [id, key] of [["point", "point"], ["line", "line"], ["segment", "segment"], ["special", "special"], ["data", "data"]]) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mg-tool";
    b.dataset.tool = id;
    b.textContent = t(key);
    b.setAttribute("aria-pressed", String(tool === id));
    b.onclick = () => { tool = id; pending = []; renderTools(); };
    pane.append(b);
  }
  const data = document.createElement("textarea");
  data.id = "mgData";
  data.rows = 5;
  data.placeholder = t("dataHint");
  const add = document.createElement("button");
  add.type = "button";
  add.id = "mgAddData";
  add.textContent = t("data");
  add.onclick = () => {
    const parsed = parseDataLines(data.value, lang());
    if (!parsed.ok) {
      root.querySelector("#mgHint").textContent = t("invalidCsv");
      return;
    }
    kernel().addScatter(parsed.points);
    persist();
    renderAll();
    draw();
  };
  pane.append(data, add);
  const calcBox = document.createElement("div");
  calcBox.id = "mgCalc";
  calcBox.className = "mg-calc";
  const calcTitle = document.createElement("strong");
  calcTitle.textContent = t("calc");
  const fnSel = document.createElement("select");
  fnSel.id = "mgCalcFn";
  fnSel.setAttribute("aria-label", t("calc"));
  for (const obj of functions()) {
    const opt = document.createElement("option");
    opt.value = obj.id;
    opt.textContent = obj.label;
    fnSel.append(opt);
  }
  const xInp = document.createElement("input");
  xInp.id = "mgCalcX"; xInp.type = "text"; xInp.value = String(calcSpec.x); xInp.setAttribute("aria-label", t("atX"));
  const aInp = document.createElement("input");
  aInp.id = "mgCalcA"; aInp.type = "text"; aInp.value = String(calcSpec.a); aInp.setAttribute("aria-label", t("interval") + " a");
  const bInp = document.createElement("input");
  bInp.id = "mgCalcB"; bInp.type = "text"; bInp.value = String(calcSpec.b); bInp.setAttribute("aria-label", t("interval") + " b");
  const readCalc = () => {
    calcSpec = { x: Number(xInp.value), a: Number(aInp.value), b: Number(bInp.value) };
    return { id: fnSel.value, interval: { a: calcSpec.a, b: calcSpec.b }, x: calcSpec.x };
  };
  const out = document.createElement("p");
  out.id = "mgCalcOut";
  const showCalc = (res, prefix) => {
    if (!res || !res.ok) {
      out.textContent = res && res.reason === "discontinuity" ? t("disc") : (res && res.reason === "interval-required" ? t("needInterval") : t("error"));
      return;
    }
    const iv = res.interval;
    if (!iv || iv.a == null || iv.b == null) {
      out.textContent = t("error");
      return;
    }
    out.textContent = prefix + " " + fmt(res.value != null ? res.value : res.slope) + " · " + t("approx") + " · " + t("interval") + " [" + fmt(iv.a) + "; " + fmt(iv.b) + "]";
  };
  const dBtn = document.createElement("button");
  dBtn.type = "button"; dBtn.id = "mgDeriv"; dBtn.textContent = t("deriv");
  dBtn.onclick = () => { const c = readCalc(); showCalc(kernel().numericDerivative(c.id, c.x, c.interval), t("deriv")); };
  const tBtn = document.createElement("button");
  tBtn.type = "button"; tBtn.id = "mgTangent"; tBtn.textContent = t("tangent");
  tBtn.onclick = () => {
    const c = readCalc();
    const added = kernel().addTangent(c.id, c.x, c.interval);
    if (!added.ok) { showCalc(added, t("tangent")); return; }
    persist(); draw();
    const ev = kernel().getEval(added.id);
    if (!ev || ev.status !== "valid" || !ev.value) {
      showCalc({ ok: false, reason: (ev && ev.reason) || "undefined" }, t("tangent"));
      return;
    }
    showCalc({ ok: true, slope: ev.value.slope, interval: ev.value.interval }, t("tangent"));
  };
  const iBtn = document.createElement("button");
  iBtn.type = "button"; iBtn.id = "mgIntegral"; iBtn.textContent = t("integral");
  iBtn.onclick = () => { const c = readCalc(); showCalc(kernel().numericIntegral(c.id, c.interval.a, c.interval.b, c.interval), t("integral")); };
  calcBox.append(calcTitle, fnSel, xInp, aInp, bInp, dBtn, tBtn, iBtn, out);
  pane.append(calcBox);
  const scatters = graphObjects().filter((o) => o.kind === "scatter");
  for (const obj of scatters) {
    const ev = kernel().getEval(obj.id);
    const p = document.createElement("p");
    if (ev && ev.value && ev.value.regression && ev.value.regression.ok) {
      const r = ev.value.regression;
      p.textContent = t("regression") + ": y=" + fmt(r.slope) + "x+" + fmt(r.intercept) + " · R²=" + fmt(r.r2) + " · " + t("sample") + " " + r.n;
    } else {
      p.textContent = t("noSlope") + " · " + t("sample") + " " + ((ev && ev.value && ev.value.points.length) || 0);
    }
    pane.append(p);
  }
}

function currentTable() {
  const k = kernel();
  const cols = functions().filter((o) => k.getEval(o.id) && k.getEval(o.id).status === "valid").map((o) => {
    const ev = k.getEval(o.id);
    return { label: o.label, ast: ev.value.ast, params: ev.value.params };
  });
  return buildValueTable(cols, tableSpec.start, tableSpec.end, tableSpec.step, extraX);
}

function renderTable() {
  const pane = root.querySelector("#mgTable");
  pane.innerHTML = "";
  const controls = document.createElement("div");
  controls.style.display = "grid";
  controls.style.gap = "6px";
  for (const key of ["start", "end", "step"]) {
    const lab = document.createElement("label");
    lab.textContent = t(key);
    const inp = document.createElement("input");
    inp.type = "text";
    inp.id = "mgTable" + key;
    inp.value = String(tableSpec[key]).replace(".", lang() === "en" ? "." : ",");
    inp.onchange = () => {
      const raw = lang() === "en" ? inp.value : inp.value.replace(",", ".");
      tableSpec[key] = Number(raw);
      renderTable();
      persist();
    };
    lab.append(inp);
    controls.append(lab);
  }
  pane.append(controls);
  const table = currentTable();
  if (!table.ok) {
    const err = document.createElement("p");
    err.id = "mgTableErr";
    err.textContent = t("invalidTable");
    pane.append(err);
    return;
  }
  const tbl = document.createElement("table");
  tbl.className = "mg-table";
  tbl.id = "mgValueTable";
  const hr = document.createElement("tr");
  hr.innerHTML = "<th>x</th>" + table.columns.map((c) => "<th>" + c + "</th>").join("");
  tbl.append(hr);
  table.rows.forEach((row, idx) => {
    const tr = document.createElement("tr");
    tr.dataset.x = String(row.x);
    if (highlight && Math.abs(highlight.x - row.x) < 1e-9) tr.setAttribute("aria-current", "true");
    const td = document.createElement("td");
    const inp = document.createElement("input");
    inp.type = "text";
    inp.value = fmt(row.x);
    inp.setAttribute("aria-label", "x");
    inp.onchange = () => {
      const raw = lang() === "en" ? inp.value : inp.value.replace(",", ".");
      const x = Number(raw);
      if (!Number.isFinite(x)) {
        root.querySelector("#mgHint").textContent = t("invalidCsv");
        return;
      }
      extraX.push(x);
      highlight = { x, ys: row.values };
      renderTable();
      draw();
    };
    td.append(inp);
    tr.append(td);
    row.values.forEach((v) => {
      const cell = document.createElement("td");
      cell.textContent = v == null ? "–" : fmt(v);
      tr.append(cell);
    });
    tr.onclick = () => {
      highlight = { x: row.x, ys: row.values };
      renderTable();
      draw();
    };
    tbl.append(tr);
  });
  pane.append(tbl);
  const copy = document.createElement("button");
  copy.type = "button"; copy.id = "mgCsvCopy"; copy.textContent = t("csvCopy");
  copy.onclick = async () => {
    const csv = tableToCsv(table, lang());
    try { await navigator.clipboard.writeText(csv); } catch (e) { root.querySelector("#mgHint").textContent = csv; }
  };
  const exp = document.createElement("button");
  exp.type = "button"; exp.id = "mgCsvExport"; exp.textContent = t("csvExport");
  exp.onclick = () => {
    const blob = new Blob([tableToCsv(table, lang())], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "numio-vaerditabel.csv";
    a.click();
  };
  const imp = document.createElement("button");
  imp.type = "button"; imp.id = "mgCsvImport"; imp.textContent = t("csvImport");
  const file = document.createElement("input");
  file.type = "file"; file.accept = ".csv,text/csv"; file.hidden = true;
  imp.onclick = () => file.click();
  file.onchange = async () => {
    const f = file.files && file.files[0];
    if (!f) return;
    const parsed = parseCsv(await f.text(), lang());
    if (!parsed.ok) {
      root.querySelector("#mgHint").textContent = t("invalidCsv");
      return;
    }
    extraX = parsed.rows.map((r) => r[0]).filter((x) => Number.isFinite(x));
    renderTable();
    draw();
  };
  pane.append(copy, exp, imp, file);
}

function renderSheet() {
  const pane = root.querySelector("#mgSheet");
  pane.innerHTML = "";
  const k = kernel();
  const sheet = k.getSheet();
  const evaluated = sheet.evaluated && sheet.evaluated.ok ? sheet.evaluated.values : {};
  const table = document.createElement("table");
  table.className = "mg-table";
  table.id = "mgSheetTable";
  const hr = document.createElement("tr");
  hr.append(document.createElement("th"));
  for (let c = 0; c < SHEET_COLS; c++) {
    const th = document.createElement("th");
    th.textContent = addrOf(c, 1).replace(/[0-9]/g, "");
    hr.append(th);
  }
  table.append(hr);
  for (let r = 1; r <= SHEET_ROWS; r++) {
    const tr = document.createElement("tr");
    const rh = document.createElement("th");
    rh.textContent = String(r);
    tr.append(rh);
    for (let c = 0; c < SHEET_COLS; c++) {
      const addr = addrOf(c, r);
      const td = document.createElement("td");
      const inp = document.createElement("input");
      inp.type = "text";
      inp.dataset.addr = addr;
      inp.id = "mgCell" + addr;
      inp.value = (sheet.cells[addr] && sheet.cells[addr].raw) || "";
      inp.setAttribute("aria-label", addr);
      if (addr === sheetSel) inp.setAttribute("aria-current", "true");
      inp.onfocus = () => { sheetSel = addr; };
      inp.onchange = () => {
        const res = k.setCell(addr, inp.value, lang());
        if (!res.ok) {
          root.querySelector("#mgHint").textContent = res.reason === "cycle" ? t("cycle") : t("invalidCsv");
        }
        persist();
        renderSheet();
        draw();
      };
      td.append(inp);
      const val = evaluated[addr];
      if (val != null && String((sheet.cells[addr] && sheet.cells[addr].raw) || "").trim().startsWith("=")) {
        const small = document.createElement("div");
        small.className = "mg-cellval";
        small.textContent = typeof val === "number" ? fmt(val) : String(val);
        td.append(small);
      }
      tr.append(td);
    }
    table.append(tr);
  }
  pane.append(table);
  const copy = document.createElement("button");
  copy.type = "button"; copy.id = "mgSheetCopy"; copy.textContent = t("copyCell");
  copy.onclick = () => { sheetClip = { from: sheetSel, to: sheetSel }; };
  const paste = document.createElement("button");
  paste.type = "button"; paste.id = "mgSheetPaste"; paste.textContent = t("pasteCell");
  paste.onclick = () => {
    if (!sheetClip) return;
    const res = k.copySheet(sheetClip.from, sheetClip.to, sheetSel, lang());
    if (!res.ok) root.querySelector("#mgHint").textContent = res.reason === "cycle" ? t("cycle") : t("error");
    persist(); renderSheet(); draw();
  };
  const plot = document.createElement("button");
  plot.type = "button"; plot.id = "mgSheetPlot"; plot.textContent = t("plotRange");
  plot.onclick = () => {
    const from = sheetSel;
    const parsedCol = from[0];
    const nextCol = String.fromCharCode(parsedCol.charCodeAt(0) + 1);
    const to = (nextCol <= "H" ? nextCol : parsedCol) + from.slice(1).replace(/\d+$/, String(Math.min(SHEET_ROWS, Number(from.slice(1)) + 3)));
    const res = k.plotSheetRange(from, to, { locale: lang() });
    if (!res.ok) root.querySelector("#mgHint").textContent = t("error");
    persist(); renderAll(); draw();
  };
  const exp = document.createElement("button");
  exp.type = "button"; exp.id = "mgSheetCsvExport"; exp.textContent = t("csvExport");
  exp.onclick = () => {
    const out = k.exportSheetCsv(lang());
    const blob = new Blob([out.csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "numio-ark.csv";
    a.click();
  };
  const imp = document.createElement("button");
  imp.type = "button"; imp.id = "mgSheetCsvImport"; imp.textContent = t("csvImport");
  const file = document.createElement("input");
  file.type = "file"; file.accept = ".csv,text/csv"; file.hidden = true; file.id = "mgSheetCsvFile";
  imp.onclick = () => file.click();
  file.onchange = async () => {
    const f = file.files && file.files[0];
    if (!f) return;
    const parsed = k.importSheetCsv(await f.text(), lang());
    if (!parsed.ok) root.querySelector("#mgHint").textContent = t("invalidCsv");
    persist(); renderSheet(); draw();
  };
  pane.append(copy, paste, plot, exp, imp, file);
}

function renderChrome() {
  root.querySelector("#mgTitle").textContent = t("title");
  root.querySelector("#mgUndo").textContent = t("undo");
  root.querySelector("#mgRedo").textContent = t("redo");
  root.querySelector("#mgMore").textContent = t("more");
  root.querySelector("#mgGeom").textContent = t("geometry");
  root.querySelector("#mgSci").textContent = t("sci");
  root.querySelector("#mgProb").textContent = t("prob");
  root.querySelector("#mgBack").textContent = t("back");
  root.querySelector("#mgFit").textContent = t("fit");
  root.querySelector("#mgReset").textContent = t("reset");
  root.querySelector("#mgZout").textContent = t("zoomOut");
  root.querySelector("#mgZin").textContent = t("zoomIn");
  root.querySelector("#mgKbToggle").textContent = kbOpen ? t("hideKb") : t("keyboard");
  root.querySelector("#mgSave").textContent = t("save");
  root.querySelector("#mgImport").textContent = t("importJson");
  root.querySelector("#mgInsert").textContent = t("insert");
  root.querySelector("#mgTabExpr").textContent = t("expr");
  root.querySelector("#mgTabTools").textContent = t("tools");
  root.querySelector("#mgTabTable").textContent = t("table");
  root.querySelector("#mgTabSheet").textContent = t("sheet");
}

function renderAll() {
  renderChrome();
  renderExpr();
  renderTools();
  renderTable();
  renderSheet();
}

function resize() {
  const stage = canvas.parentElement;
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (view.x === 0 && view.y === 0) view = createViewport({ x: w / 2, y: h / 2, k: view.k || 48 });
  draw();
}

function drawGrid(w, h) {
  const step = adaptiveStep(view.k);
  const tl = toWorld(view, { x: 0, y: 0 });
  const br = toWorld(view, { x: w, y: h });
  const x0 = Math.floor(Math.min(tl.x, br.x) / step) * step;
  const x1 = Math.ceil(Math.max(tl.x, br.x) / step) * step;
  const y0 = Math.floor(Math.min(tl.y, br.y) / step) * step;
  const y1 = Math.ceil(Math.max(tl.y, br.y) / step) * step;
  ctx.save();
  ctx.strokeStyle = "#E4E0F4";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = x0; x <= x1 + step / 2; x += step) {
    const a = toScreen(view, { x, y: y0 });
    const b = toScreen(view, { x, y: y1 });
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
  }
  for (let y = y0; y <= y1 + step / 2; y += step) {
    const a = toScreen(view, { x: x0, y });
    const b = toScreen(view, { x: x1, y });
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();
  ctx.strokeStyle = "#18181B";
  ctx.lineWidth = 1.6;
  const o = toScreen(view, { x: 0, y: 0 });
  ctx.beginPath();
  ctx.moveTo(0, o.y); ctx.lineTo(w, o.y);
  ctx.moveTo(o.x, 0); ctx.lineTo(o.x, h);
  ctx.stroke();
  ctx.fillStyle = "#18181B";
  ctx.font = "12px Plus Jakarta Sans, sans-serif";
  for (let x = x0; x <= x1 + step / 2; x += step) {
    if (Math.abs(x) < step / 10) continue;
    const s = toScreen(view, { x, y: 0 });
    ctx.fillText(fmt(x), s.x + 3, o.y + 14);
  }
  for (let y = y0; y <= y1 + step / 2; y += step) {
    if (Math.abs(y) < step / 10) continue;
    const s = toScreen(view, { x: 0, y });
    ctx.fillText(fmt(y), o.x + 4, s.y - 3);
  }
  ctx.restore();
}

function draw() {
  const k = kernel();
  if (!k) return;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  drawGrid(w, h);
  const vis = visibleInterval(view, w, h);
  const ySpan = Math.max(1, vis.y1 - vis.y0);
  for (const obj of k.peekDocument().objects) {
    if (obj.style.hidden) continue;
    const ev = k.getEval(obj.id);
    if (!ev || ev.status !== "valid") continue;
    ctx.save();
    ctx.strokeStyle = obj.style.color;
    ctx.fillStyle = obj.style.color;
    ctx.lineWidth = obj.style.width || 2.5;
    ctx.globalAlpha = obj.style.opacity == null ? 1 : obj.style.opacity;
    if (ev.value.type === "inequality") {
      ctx.globalAlpha = 0.2;
      if (ev.value.mode === "function" && ev.value.fnAst) {
        const lines = sampleCurve(ev.value.fnAst, ev.value.params, vis.x0, vis.x1, w, ySpan);
        const above = ev.value.rel === ">" || ev.value.rel === ">=";
        for (const line of lines) {
          if (line.length < 2) continue;
          ctx.beginPath();
          line.forEach((p, i) => {
            const s = toScreen(view, p);
            if (i === 0) ctx.moveTo(s.x, s.y);
            else ctx.lineTo(s.x, s.y);
          });
          const last = line[line.length - 1];
          const first = line[0];
          const edge = above ? vis.y1 : vis.y0;
          ctx.lineTo(toScreen(view, { x: last.x, y: edge }).x, toScreen(view, { x: last.x, y: edge }).y);
          ctx.lineTo(toScreen(view, { x: first.x, y: edge }).x, toScreen(view, { x: first.x, y: edge }).y);
          ctx.closePath();
          ctx.fill();
        }
      } else if (ev.value.classified) {
        const shapes = shadePolygons(ev.value.classified, ev.value.rel, vis);
        for (const sh of shapes) {
          if (sh.kind === "poly") {
            ctx.beginPath();
            sh.pts.forEach((p, i) => {
              const s = toScreen(view, p);
              if (i === 0) ctx.moveTo(s.x, s.y);
              else ctx.lineTo(s.x, s.y);
            });
            ctx.closePath();
            ctx.fill();
          } else if (sh.kind === "circle") {
            ctx.save();
            if (sh.clip === "outside") {
              ctx.beginPath();
              ctx.rect(0, 0, w, h);
              const c = toScreen(view, { x: sh.cx, y: sh.cy });
              ctx.arc(c.x, c.y, sh.r * view.k, 0, Math.PI * 2, true);
              ctx.fill("evenodd");
            } else {
              const c = toScreen(view, { x: sh.cx, y: sh.cy });
              ctx.beginPath();
              ctx.arc(c.x, c.y, sh.r * view.k, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
        }
      }
      ctx.globalAlpha = 1;
      ctx.setLineDash(ev.value.strict ? [7, 5] : []);
      if (ev.value.mode === "function" && ev.value.fnAst) {
        const lines = sampleCurve(ev.value.fnAst, ev.value.params, vis.x0, vis.x1, w, ySpan);
        for (const line of lines) {
          ctx.beginPath();
          line.forEach((p, i) => {
            const s = toScreen(view, p);
            if (i === 0) ctx.moveTo(s.x, s.y);
            else ctx.lineTo(s.x, s.y);
          });
          ctx.stroke();
        }
      } else if (ev.value.classified) {
        if (ev.value.classified.form === "circle") {
          const c = toScreen(view, { x: ev.value.classified.cx, y: ev.value.classified.cy });
          ctx.beginPath();
          ctx.arc(c.x, c.y, ev.value.classified.r * view.k, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const pts = linePoints(ev.value.classified, vis);
          if (pts && pts.length >= 2) {
            const A = toScreen(view, pts[0]);
            const B = toScreen(view, pts[1]);
            ctx.beginPath();
            ctx.moveTo(A.x, A.y);
            ctx.lineTo(B.x, B.y);
            ctx.stroke();
          }
        }
      }
      ctx.setLineDash([]);
    } else if (ev.value.type === "implicit") {
      const cl = ev.value.classified;
      if (cl.form === "circle") {
        const c = toScreen(view, { x: cl.cx, y: cl.cy });
        ctx.beginPath();
        ctx.arc(c.x, c.y, cl.r * view.k, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const pts = linePoints(cl, vis);
        if (pts && pts.length >= 2) {
          const A = toScreen(view, pts[0]);
          const B = toScreen(view, pts[1]);
          ctx.beginPath();
          ctx.moveTo(A.x, A.y);
          ctx.lineTo(B.x, B.y);
          ctx.stroke();
        }
      }
    } else if (ev.value.type === "tangent") {
      const p1 = toScreen(view, { x: vis.x0, y: ev.value.at(vis.x0) });
      const p2 = toScreen(view, { x: vis.x1, y: ev.value.at(vis.x1) });
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    } else if (ev.value.type === "function") {
      const lines = sampleCurve(ev.value.ast, ev.value.params, vis.x0, vis.x1, w, ySpan);
      for (const line of lines) {
        ctx.beginPath();
        line.forEach((p, i) => {
          const s = toScreen(view, p);
          if (i === 0) ctx.moveTo(s.x, s.y);
          else ctx.lineTo(s.x, s.y);
        });
        ctx.stroke();
      }
      if (showSpecial) {
        const sp = specialPoints(ev.value.ast, ev.value.params, vis.x0, vis.x1);
        const marks = [];
        if (sp.yIntercept.ok) marks.push({ x: 0, y: sp.yIntercept.y });
        for (const r of sp.roots.roots) marks.push(r);
        for (const p of sp.extrema.points) marks.push(p);
        for (const p of marks) {
          const s = toScreen(view, p);
          ctx.beginPath();
          ctx.arc(s.x, s.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (ev.value.type === "point") {
      const s = toScreen(view, ev.value);
      ctx.beginPath();
      ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (ev.value.type === "line" || ev.value.type === "segment") {
      const A = toScreen(view, ev.value.A);
      const B = toScreen(view, ev.value.B);
      ctx.beginPath();
      if (ev.value.type === "segment") {
        ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y);
      } else {
        const dx = B.x - A.x, dy = B.y - A.y;
        ctx.moveTo(A.x - dx * 20, A.y - dy * 20);
        ctx.lineTo(B.x + dx * 20, B.y + dy * 20);
      }
      ctx.stroke();
    } else if (ev.value.type === "scatter") {
      for (const p of ev.value.points) {
        const s = toScreen(view, p);
        ctx.beginPath();
        ctx.arc(s.x, s.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      if (ev.value.regression && ev.value.regression.ok) {
        const r = ev.value.regression;
        const p1 = toScreen(view, { x: vis.x0, y: r.slope * vis.x0 + r.intercept });
        const p2 = toScreen(view, { x: vis.x1, y: r.slope * vis.x1 + r.intercept });
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  if (highlight) {
    ctx.save();
    ctx.fillStyle = "#5546D9";
    for (const y of highlight.ys || []) {
      if (y == null) continue;
      const s = toScreen(view, { x: highlight.x, y });
      ctx.beginPath();
      ctx.arc(s.x, s.y, 7, 0, Math.PI * 2);
      ctx.strokeStyle = "#5546D9";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }
}

function startAnim(id) {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root.querySelector("#mgHint").textContent = t("reduced");
    return;
  }
  stopAnim();
  const k = kernel();
  anim = { id, dir: 1, timer: setInterval(() => {
    const ev = k.getEval(id);
    if (!ev || ev.status !== "valid") return;
    let v = ev.value.value + anim.dir * ev.value.step;
    if (v > ev.value.max) { v = ev.value.max; anim.dir = -1; }
    if (v < ev.value.min) { v = ev.value.min; anim.dir = 1; }
    k.setSlider(id, { value: v }, { record: false });
    draw();
  }, 80) };
}
function pauseAnim() {
  if (anim && anim.timer) {
    clearInterval(anim.timer);
    anim.timer = null;
  }
}
function stopAnim() {
  pauseAnim();
  anim = null;
  persist();
  renderAll();
  draw();
}

function openGraph() {
  if (window.NumioMath && typeof window.NumioMath.close === "function") window.NumioMath.close();
  if (window.NumioSci && typeof window.NumioSci.close === "function") window.NumioSci.close();
  if (window.NumioProb && typeof window.NumioProb.close === "function") window.NumioProb.close();
  if (window.NumioCas && typeof window.NumioCas.close === "function") window.NumioCas.close();
  if (window.NumioSpace3 && typeof window.NumioSpace3.close === "function") window.NumioSpace3.close();
  const doc = kernel() && kernel().peekDocument();
  if (doc && doc.graphState && doc.graphState.table) tableSpec = { ...tableSpec, ...doc.graphState.table };
  if (doc && doc.viewState && doc.viewState.k) view = createViewport(doc.viewState);
  root.hidden = false;
  renderAll();
  resize();
  canvas.focus();
}
function closeGraph() {
  stopAnim();
  persist();
  root.hidden = true;
}

root.querySelector("#mgBack").onclick = closeGraph;
root.querySelector("#mgGeom").onclick = () => {
  closeGraph();
  if (window.NumioMath) window.NumioMath.open();
};
root.querySelector("#mgSci").onclick = () => {
  closeGraph();
  if (window.NumioSci && typeof window.NumioSci.open === "function") window.NumioSci.open();
};
root.querySelector("#mgProb").onclick = () => {
  closeGraph();
  if (window.NumioProb && typeof window.NumioProb.open === "function") window.NumioProb.open();
};
root.querySelector("#mgUndo").onclick = () => { kernel().undo(); persist(); renderAll(); draw(); };
root.querySelector("#mgRedo").onclick = () => { kernel().redo(); persist(); renderAll(); draw(); };
root.querySelector("#mgFit").onclick = () => {
  const pts = [];
  const vis = visibleInterval(view, canvas.clientWidth, canvas.clientHeight);
  for (const obj of functions()) {
    const ev = kernel().getEval(obj.id);
    if (!ev || ev.status !== "valid") continue;
    for (let i = 0; i <= 20; i++) {
      const x = vis.x0 + ((vis.x1 - vis.x0) * i) / 20;
      const y = evalFn(ev.value.ast, x, ev.value.params);
      if (Number.isFinite(y)) pts.push({ x, y });
    }
  }
  view = fitPoints(pts.length ? pts : [{ x: -8, y: -6 }, { x: 8, y: 6 }], canvas.clientWidth, canvas.clientHeight, 48);
  persist();
  draw();
};
root.querySelector("#mgReset").onclick = () => {
  view = createViewport({ x: canvas.clientWidth / 2, y: canvas.clientHeight / 2, k: 48 });
  persist();
  draw();
};
root.querySelector("#mgZin").onclick = () => {
  view = zoomAt(view, { x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 }, 1.2);
  draw();
};
root.querySelector("#mgZout").onclick = () => {
  view = zoomAt(view, { x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 }, 1 / 1.2);
  draw();
};
root.querySelector("#mgKbToggle").onclick = () => { kbOpen = !kbOpen; setTab("expr"); renderExpr(); renderChrome(); };
root.querySelector("#mgTabExpr").onclick = () => setTab("expr");
root.querySelector("#mgTabTools").onclick = () => setTab("tools");
root.querySelector("#mgTabTable").onclick = () => setTab("table");
root.querySelector("#mgTabSheet").onclick = () => setTab("sheet");
root.querySelector("#mgMore").onclick = () => {
  const on = root.querySelector(".mg-top").dataset.more !== "1";
  root.querySelector(".mg-top").dataset.more = on ? "1" : "0";
  root.querySelector("#mgMore").setAttribute("aria-expanded", String(on));
};
root.querySelector("#mgSave").onclick = () => {
  persist();
  const blob = new Blob([JSON.stringify(kernel().serialize(), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "numio-graf.json";
  a.click();
};
root.querySelector("#mgImport").onclick = () => root.querySelector("#mgImportFile").click();
root.querySelector("#mgImportFile").onchange = async (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    const raw = JSON.parse(await file.text());
    if (!window.NumioMath.loadDocument(raw)) {
      root.querySelector("#mgHint").textContent = t("error");
      return;
    }
    persist();
    renderAll();
    draw();
  } catch (err) {
    root.querySelector("#mgHint").textContent = t("error");
  }
};
root.querySelector("#mgInsert").onclick = () => {
  draw();
  const src = canvas.toDataURL("image/png");
  const doc = kernel().serialize();
  doc.viewState = { ...view };
  if (typeof window.NumioMathInsert === "function") window.NumioMathInsert(src, doc);
  persist();
  closeGraph();
};

canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
  drag = { x: e.offsetX, y: e.offsetY, pan: tool === "pan" || tool === "special" };
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag) return;
  if (drag.pan) {
    view = pan(view, e.offsetX - drag.x, e.offsetY - drag.y);
    drag.x = e.offsetX;
    drag.y = e.offsetY;
    draw();
  }
});
canvas.addEventListener("pointerup", (e) => {
  const k = kernel();
  if (tool === "point" || tool === "line" || tool === "segment") {
    const w = toWorld(view, { x: e.offsetX, y: e.offsetY });
    const p = k.addFreePoint(w.x, w.y);
    pending.push(p.id);
    if ((tool === "line" || tool === "segment") && pending.length >= 2) {
      if (tool === "line") k.addLine(pending[0], pending[1]);
      else k.addSegment(pending[0], pending[1]);
      pending = [];
    }
    persist();
    draw();
  }
  drag = null;
  pointers.delete(e.pointerId);
  persist();
});
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
  view = zoomAt(view, { x: e.offsetX, y: e.offsetY }, factor);
  draw();
}, { passive: false });
canvas.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); kernel().undo(); persist(); renderAll(); draw(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); kernel().redo(); persist(); renderAll(); draw(); }
});

window.addEventListener("resize", () => { if (!root.hidden) resize(); });

if (window.NumioMath) {
  window.NumioMath.subscribeGraph = (fn) => kernel().subscribe(fn);
}

const api = {
  open: openGraph,
  close: closeGraph,
  isOpen: () => !root.hidden,
  kernel: () => kernel(),
  getView: () => ({ ...view }),
  setView: (v) => { view = createViewport(v); draw(); },
  currentTable,
  persist,
  sheetSel: () => sheetSel,
};
window.NumioGraph = api;

const geomBtn = document.getElementById("mwGraph");
if (geomBtn) geomBtn.onclick = () => openGraph();

if (new URLSearchParams(location.search).get("workshop") === "graph") {
  const wait = () => {
    if (window.NumioMath && window.NumioMath.kernel) openGraph();
    else setTimeout(wait, 20);
  };
  wait();
}
