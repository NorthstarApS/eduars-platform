import { createViewport, toScreen, toWorld, fitPoints } from "./viewport.js";
import { localeSpec, formatNumber } from "./expr.js";
import {
  emptyProbDoc,
  cloneProbDoc,
  loadProbDoc,
  currentSet,
  isDiscrete,
  parseParam,
  evaluateDoc,
  evaluateInverse,
  inverseFormulaText,
  formulaText,
  formatProb,
  formatBound,
  errorText,
  twoSidedOrderError,
  samplePlot,
  plotDomain,
  snapBound,
  buildTable,
  tableToCsv,
  cdfAt,
  densityAt,
  LIMITS,
} from "./prob.js";

const STR = {
  da: {
    title: "Matematikværksted · Sandsynlighed",
    back: "Tilbage til tavlen",
    geometry: "Geometri",
    graph: "Graftegning",
    sci: "Videnskabelig",
    undo: "Fortryd",
    redo: "Gentag",
    more: "Flere",
    distTab: "Fordeling",
    normal: "Normal",
    binomial: "Binomial",
    poisson: "Poisson",
    density: "Tæthed / masse",
    cumulative: "Kumulativ",
    left: "Venstre",
    interval: "Interval",
    right: "Højre",
    two: "Tosidet",
    mu: "μ",
    sigma: "σ",
    n: "n",
    p: "p",
    lambda: "λ",
    a: "a",
    b: "b",
    precision: "Høj præcision",
    standard: "Standard",
    decimal: "Decimal",
    percent: "Procent",
    keyboard: "Matematiktastatur",
    hideKb: "Skjul tastatur",
    save: "Gem JSON",
    png: "PNG",
    csv: "CSV",
    insert: "Indsæt på tavlen",
    table: "Sandsynlighedstabel",
    formula: "Formel",
    result: "Sandsynlighed",
    inserted: "Fordelingen er lagt på tavlen.",
    k: "k",
    truncated: "Tabellen er begrænset og virtualiseret.",
    alpha: "α",
    inverse: "Percentil",
    quantile: "Fraktil",
    inverseHint: "Normal: 0 < α < 1. Binomial: 0 < α ≤ 1. Poisson: 0 < α < 1.",
  },
  de: {
    title: "Mathematikwerkstatt · Wahrscheinlichkeit",
    back: "Zurück zur Tafel",
    geometry: "Geometrie",
    graph: "Grafik",
    sci: "Wissenschaftlich",
    undo: "Rückgängig",
    redo: "Wiederholen",
    more: "Mehr",
    distTab: "Verteilung",
    normal: "Normal",
    binomial: "Binomial",
    poisson: "Poisson",
    density: "Dichte / Masse",
    cumulative: "Kumulativ",
    left: "Links",
    interval: "Intervall",
    right: "Rechts",
    two: "Zweiseitig",
    mu: "μ",
    sigma: "σ",
    n: "n",
    p: "p",
    lambda: "λ",
    a: "a",
    b: "b",
    precision: "Hohe Genauigkeit",
    standard: "Standard",
    decimal: "Dezimal",
    percent: "Prozent",
    keyboard: "Mathematiktastatur",
    hideKb: "Tastatur ausblenden",
    save: "JSON speichern",
    png: "PNG",
    csv: "CSV",
    insert: "Auf die Tafel legen",
    table: "Wahrscheinlichkeitstabelle",
    formula: "Formel",
    result: "Wahrscheinlichkeit",
    inserted: "Die Verteilung liegt auf der Tafel.",
    k: "k",
    truncated: "Die Tabelle ist begrenzt und virtualisiert.",
    alpha: "α",
    inverse: "Perzentil",
    quantile: "Quantil",
    inverseHint: "Normal: 0 < α < 1. Binomial: 0 < α ≤ 1. Poisson: 0 < α < 1.",
  },
  en: {
    title: "Math workshop · Probability",
    back: "Back to board",
    geometry: "Geometry",
    graph: "Graphing",
    sci: "Scientific",
    undo: "Undo",
    redo: "Redo",
    more: "More",
    distTab: "Distribution",
    normal: "Normal",
    binomial: "Binomial",
    poisson: "Poisson",
    density: "Density / mass",
    cumulative: "Cumulative",
    left: "Left",
    interval: "Interval",
    right: "Right",
    two: "Two-sided",
    mu: "μ",
    sigma: "σ",
    n: "n",
    p: "p",
    lambda: "λ",
    a: "a",
    b: "b",
    precision: "High precision",
    standard: "Standard",
    decimal: "Decimal",
    percent: "Percent",
    keyboard: "Math keyboard",
    hideKb: "Hide keyboard",
    save: "Save JSON",
    png: "PNG",
    csv: "CSV",
    insert: "Insert on board",
    table: "Probability table",
    formula: "Formula",
    result: "Probability",
    inserted: "The distribution is on the board.",
    k: "k",
    truncated: "The table is limited and virtualized.",
    alpha: "α",
    inverse: "Percentile",
    quantile: "Quantile",
    inverseHint: "Normal: 0 < α < 1. Binomial: 0 < α ≤ 1. Poisson: 0 < α < 1.",
  },
};

function lang() {
  let code = document.documentElement.lang || "da";
  try { code = localStorage.getItem("mathetavle-lang") || code; } catch (e) { /* default */ }
  return STR[code] ? code : "da";
}
function t(key) {
  const packed = "mp." + key;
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
  if (named) return "numio-prob-v1:" + named;
  if (embedded) return null;
  try {
    const existing = sessionStorage.getItem("numio-math-tab");
    if (existing) return "numio-prob-v1:standalone-" + existing;
    const id = Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem("numio-math-tab", id);
    return "numio-prob-v1:standalone-" + id;
  } catch (e) {
    return "numio-prob-v1:standalone";
  }
})();

function loadDoc() {
  if (!persistKey) return emptyProbDoc();
  try {
    const raw = JSON.parse(localStorage.getItem(persistKey) || "null");
    if (raw && raw.schema === "numio-prob-v1") return loadProbDoc(raw);
  } catch (e) { /* fresh */ }
  return emptyProbDoc();
}

let doc = loadDoc();
let undoStack = [];
let redoStack = [];
let kbOpen = false;
let view = createViewport({ x: 0, y: 0, k: 48 });
let drag = null;
let lastEval = null;
let lastInverse = null;
let pendingInvalid = false;
let pendingInverseInvalid = false;
let tableScroll = 0;

const root = document.createElement("div");
root.id = "mathProb";
root.hidden = true;
root.setAttribute("role", "application");
root.innerHTML = `
  <div class="mp-top">
    <strong id="mpTitle"></strong>
    <div class="mp-top-bar">
      <button type="button" id="mpUndo"></button>
      <button type="button" id="mpRedo"></button>
      <button type="button" id="mpMore" class="mp-more" aria-expanded="false"></button>
      <button type="button" id="mpGeom"></button>
      <button type="button" id="mpGraph"></button>
      <button type="button" id="mpSci"></button>
      <button type="button" id="mpBack"></button>
    </div>
    <div class="mp-top-actions" id="mpMoreMenu">
      <button type="button" id="mpKbToggle"></button>
      <button type="button" id="mpSave"></button>
      <button type="button" id="mpPng"></button>
      <button type="button" id="mpCsv"></button>
      <button type="button" id="mpInsert"></button>
    </div>
  </div>
  <div class="mp-body">
    <aside class="mp-panel">
      <div class="mp-tabs" role="tablist">
        <button type="button" id="mpTabDist" role="tab" aria-selected="true"></button>
      </div>
      <div class="mp-rowbtns" id="mpDistBtns">
        <button type="button" id="mpNormal"></button>
        <button type="button" id="mpBinomial"></button>
        <button type="button" id="mpPoisson"></button>
      </div>
      <div class="mp-rowbtns">
        <button type="button" id="mpDensity"></button>
        <button type="button" id="mpCumul"></button>
      </div>
      <div class="mp-rowbtns">
        <button type="button" id="mpLeft"></button>
        <button type="button" id="mpInterval"></button>
        <button type="button" id="mpRight"></button>
        <button type="button" id="mpTwo"></button>
      </div>
      <div class="mp-fields" id="mpFields"></div>
      <div class="mp-formula" id="mpFormula" aria-live="polite"></div>
      <div class="mp-result" id="mpResult" aria-live="polite"></div>
      <div class="mp-err" id="mpErr" role="status"></div>
      <strong id="mpInvTitle"></strong>
      <div class="mp-fields" id="mpInvFields"></div>
      <div class="mp-formula" id="mpInvFormula" aria-live="polite"></div>
      <div class="mp-result" id="mpInvResult" aria-live="polite"></div>
      <div class="mp-err" id="mpInvErr" role="status"></div>
      <div class="mp-hint" id="mpInvHint"></div>
      <div class="mp-rowbtns">
        <button type="button" id="mpStd"></button>
        <button type="button" id="mpHigh"></button>
        <button type="button" id="mpDec"></button>
        <button type="button" id="mpPct"></button>
      </div>
      <strong id="mpTableTitle"></strong>
      <div class="mp-table-wrap" id="mpTableWrap" tabindex="0" role="region" aria-labelledby="mpTableTitle">
        <table class="mp-table" id="mpTable"></table>
      </div>
      <div class="mp-hint" id="mpTableHint" hidden></div>
    </aside>
    <div class="mp-stage" id="mpStage">
      <canvas id="mpCanvas" tabindex="0"></canvas>
      <div class="mp-label" id="mpLabA" hidden></div>
      <div class="mp-label" id="mpLabB" hidden></div>
    </div>
  </div>
  <div class="mp-kbd" id="mpKeyboard" hidden></div>
  <div class="mp-hint" id="mpHint" aria-live="polite"></div>
`;
document.body.appendChild(root);

const canvas = root.querySelector("#mpCanvas");
const ctx = canvas.getContext("2d");

function persist() {
  if (persistKey) {
    try { localStorage.setItem(persistKey, JSON.stringify(doc)); } catch (e) { /* quota */ }
  }
}

function snapshot() {
  undoStack.push(cloneProbDoc(doc));
  if (undoStack.length > 80) undoStack.shift();
  redoStack = [];
}

function bump() {
  doc.revision = (doc.revision || 0) + 1;
}

function fieldValue(id) {
  const el = root.querySelector("#" + id);
  return el ? el.value : "";
}

function paramKeys() {
  if (doc.dist === "normal") return [["mu", "mpMu"], ["sigma", "mpSigma"], ["a", "mpA"], ["b", "mpB"], ["alpha", "mpAlpha"]];
  if (doc.dist === "binomial") return [["n", "mpN"], ["p", "mpP"], ["a", "mpA"], ["b", "mpB"], ["alpha", "mpAlpha"]];
  return [["lambda", "mpLambda"], ["a", "mpA"], ["b", "mpB"], ["alpha", "mpAlpha"]];
}

function renderFields() {
  const box = root.querySelector("#mpFields");
  const set = currentSet(doc);
  const loc = lang();
  const rows = [];
  if (doc.dist === "normal") {
    rows.push(["mu", t("mu"), formatNumber(set.mu, loc, 8)]);
    rows.push(["sigma", t("sigma"), formatNumber(set.sigma, loc, 8)]);
  } else if (doc.dist === "binomial") {
    rows.push(["n", t("n"), String(set.n)]);
    rows.push(["p", t("p"), formatNumber(set.p, loc, 8)]);
  } else {
    rows.push(["lambda", t("lambda"), formatNumber(set.lambda, loc, 8)]);
  }
  if (doc.mode !== "left") rows.push(["a", t("a"), formatBound(set.a, loc, isDiscrete(doc.dist))]);
  if (doc.mode !== "right") rows.push(["b", t("b"), formatBound(set.b, loc, isDiscrete(doc.dist))]);
  const active = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.param;
  const existing = [...box.querySelectorAll("input")].map((el) => el.dataset.param).join(",");
  const next = rows.map(([key]) => key).join(",");
  if (existing !== next) {
    box.innerHTML = rows.map(([key, label, value]) => {
      const id = "mp" + key[0].toUpperCase() + key.slice(1);
      return `<label>${label}<input id="${id}" data-param="${key}" data-expr="1" inputmode="decimal" value="${value}"></label>`;
    }).join("");
    for (const input of box.querySelectorAll("input")) {
      input.onchange = () => commitParam(input);
      input.onkeydown = (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commitParam(input);
        }
      };
      input.onfocus = () => { if (!kbOpen) { /* keyboard stays hidden until asked */ } };
    }
  } else {
    for (const [key, , value] of rows) {
      const input = box.querySelector(`[data-param="${key}"]`);
      if (input && document.activeElement !== input) input.value = value;
    }
  }
  if (active) {
    const again = box.querySelector(`[data-param="${active}"]`);
    if (again) again.focus();
  }
}

function clearStaleResult(reason) {
  pendingInvalid = true;
  pendingInverseInvalid = true;
  lastEval = { ok: false, reason };
  lastInverse = { ok: false, reason };
  root.querySelector("#mpFormula").textContent = "";
  root.querySelector("#mpResult").textContent = "";
  root.querySelector("#mpErr").textContent = errorText(reason, lang());
  root.querySelector("#mpInvFormula").textContent = "";
  root.querySelector("#mpInvResult").textContent = "";
  root.querySelector("#mpInvErr").textContent = errorText(reason, lang());
  renderTable();
  draw();
}

function clearStaleInverse(reason) {
  pendingInverseInvalid = true;
  lastInverse = { ok: false, reason };
  root.querySelector("#mpInvFormula").textContent = "";
  root.querySelector("#mpInvResult").textContent = "";
  root.querySelector("#mpInvErr").textContent = errorText(reason, lang());
  draw();
}

function commitParam(input) {
  const key = input.dataset.param;
  const parsed = parseParam(input.value, lang());
  if (!parsed.ok) {
    if (key === "alpha") clearStaleInverse(parsed.reason);
    else clearStaleResult(parsed.reason);
    return;
  }
  let value = parsed.value;
  if (key === "n" && !Number.isInteger(value)) {
    clearStaleResult("n-domain");
    return;
  }
  if (key === "alpha") {
    const dist = doc.dist;
    const okAlpha = dist === "binomial" ? (value > 0 && value <= 1) : (value > 0 && value < 1);
    if (!okAlpha) {
      clearStaleInverse(dist === "binomial" ? "alpha-domain-discrete" : "alpha-domain");
      return;
    }
  }
  if ((key === "a" || key === "b") && isDiscrete(doc.dist)) value = snapBound(doc.dist, value);
  const set = currentSet(doc);
  if (set[key] === value) {
    renderAll();
    return;
  }
  snapshot();
  set[key] = value;
  bump();
  persist();
  renderAll();
}

function applyLiveFields() {
  const set = currentSet(doc);
  for (const [key, id] of paramKeys()) {
    const el = root.querySelector("#" + id);
    if (!el) continue;
    const parsed = parseParam(el.value, lang());
    if (parsed.ok) {
      let value = parsed.value;
      if (key === "n" && !Number.isInteger(value)) continue;
      set[key] = value;
    }
  }
}

function renderChrome() {
  root.querySelector("#mpTitle").textContent = t("title");
  root.querySelector("#mpUndo").textContent = t("undo");
  root.querySelector("#mpRedo").textContent = t("redo");
  root.querySelector("#mpMore").textContent = t("more");
  root.querySelector("#mpGeom").textContent = t("geometry");
  root.querySelector("#mpGraph").textContent = t("graph");
  root.querySelector("#mpSci").textContent = t("sci");
  root.querySelector("#mpBack").textContent = t("back");
  root.querySelector("#mpKbToggle").textContent = kbOpen ? t("hideKb") : t("keyboard");
  root.querySelector("#mpSave").textContent = t("save");
  root.querySelector("#mpPng").textContent = t("png");
  root.querySelector("#mpCsv").textContent = t("csv");
  root.querySelector("#mpInsert").textContent = t("insert");
  root.querySelector("#mpTabDist").textContent = t("distTab");
  root.querySelector("#mpNormal").textContent = t("normal");
  root.querySelector("#mpBinomial").textContent = t("binomial");
  root.querySelector("#mpPoisson").textContent = t("poisson");
  root.querySelector("#mpDensity").textContent = t("density");
  root.querySelector("#mpCumul").textContent = t("cumulative");
  root.querySelector("#mpLeft").textContent = t("left");
  root.querySelector("#mpInterval").textContent = t("interval");
  root.querySelector("#mpRight").textContent = t("right");
  root.querySelector("#mpTwo").textContent = t("two");
  root.querySelector("#mpStd").textContent = t("standard");
  root.querySelector("#mpHigh").textContent = t("precision");
  root.querySelector("#mpDec").textContent = t("decimal");
  root.querySelector("#mpPct").textContent = t("percent");
  root.querySelector("#mpTableTitle").textContent = t("table");
  root.querySelector("#mpInvTitle").textContent = t("inverse");
  root.querySelector("#mpInvHint").textContent = t("inverseHint");
  const tableWrap = root.querySelector("#mpTableWrap");
  tableWrap.setAttribute("tabindex", "0");
  tableWrap.setAttribute("role", "region");
  tableWrap.setAttribute("aria-labelledby", "mpTableTitle");
  tableWrap.setAttribute("aria-label", t("table"));
  root.querySelector("#mpNormal").setAttribute("aria-pressed", String(doc.dist === "normal"));
  root.querySelector("#mpBinomial").setAttribute("aria-pressed", String(doc.dist === "binomial"));
  root.querySelector("#mpPoisson").setAttribute("aria-pressed", String(doc.dist === "poisson"));
  root.querySelector("#mpDensity").setAttribute("aria-pressed", String(doc.view === "density"));
  root.querySelector("#mpCumul").setAttribute("aria-pressed", String(doc.view === "cumulative"));
  root.querySelector("#mpLeft").setAttribute("aria-pressed", String(doc.mode === "left"));
  root.querySelector("#mpInterval").setAttribute("aria-pressed", String(doc.mode === "interval"));
  root.querySelector("#mpRight").setAttribute("aria-pressed", String(doc.mode === "right"));
  root.querySelector("#mpTwo").setAttribute("aria-pressed", String(doc.mode === "two"));
  root.querySelector("#mpStd").setAttribute("aria-pressed", String(doc.precision === "standard"));
  root.querySelector("#mpHigh").setAttribute("aria-pressed", String(doc.precision === "high"));
  root.querySelector("#mpDec").setAttribute("aria-pressed", String(doc.display === "decimal"));
  root.querySelector("#mpPct").setAttribute("aria-pressed", String(doc.display === "percent"));
}

function renderResult() {
  lastEval = evaluateDoc(doc);
  const formula = root.querySelector("#mpFormula");
  const result = root.querySelector("#mpResult");
  const err = root.querySelector("#mpErr");
  formula.textContent = t("formula") + ": " + formulaText(doc, lang());
  if (!lastEval.ok) {
    result.textContent = "";
    err.textContent = lastEval.reason === "bounds-order" && doc.mode === "two"
      ? twoSidedOrderError(lang())
      : errorText(lastEval.reason, lang());
    return;
  }
  err.textContent = "";
  result.textContent = t("result") + ": " + formatProb(lastEval.value, lang(), doc.precision, doc.display);
}

function renderInverseFields() {
  const box = root.querySelector("#mpInvFields");
  const set = currentSet(doc);
  const loc = lang();
  const active = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.param === "alpha";
  let input = box.querySelector("#mpAlpha");
  if (!input) {
    box.innerHTML = `<label>${t("alpha")}<input id="mpAlpha" data-param="alpha" data-expr="1" inputmode="decimal" value="${formatNumber(set.alpha, loc, 8)}"></label>`;
    input = box.querySelector("input");
    input.onchange = () => commitParam(input);
    input.onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        commitParam(input);
      }
    };
  } else if (document.activeElement !== input) {
    input.value = formatNumber(set.alpha, loc, 8);
  }
  if (active) input.focus();
}

function renderInverse() {
  lastInverse = evaluateInverse(doc);
  const formula = root.querySelector("#mpInvFormula");
  const result = root.querySelector("#mpInvResult");
  const err = root.querySelector("#mpInvErr");
  formula.textContent = t("formula") + ": " + inverseFormulaText(doc, lang());
  if (!lastInverse.ok) {
    result.textContent = "";
    err.textContent = errorText(lastInverse.reason, lang());
    return;
  }
  err.textContent = "";
  const discrete = isDiscrete(doc.dist);
  const shown = discrete
    ? String(lastInverse.value)
    : formatNumber(lastInverse.value, lang(), doc.precision === "high" ? 12 : 6);
  result.textContent = t("quantile") + ": " + shown;
}

function renderTable() {
  const wrap = root.querySelector("#mpTableWrap");
  const table = root.querySelector("#mpTable");
  const hint = root.querySelector("#mpTableHint");
  if (!isDiscrete(doc.dist) || !lastEval || !lastEval.ok) {
    wrap.hidden = !isDiscrete(doc.dist);
    table.innerHTML = "";
    hint.hidden = true;
    return;
  }
  wrap.hidden = false;
  const built = buildTable(doc);
  if (!built.ok) {
    table.innerHTML = "";
    return;
  }
  hint.hidden = !built.truncated;
  hint.textContent = t("truncated");
  const keepScroll = wrap.scrollTop;
  const rowH = 36;
  const viewH = wrap.clientHeight || 180;
  const start = Math.max(0, Math.floor(tableScroll / rowH) - 2);
  const count = Math.min(built.rows.length - start, Math.ceil(viewH / rowH) + 6);
  const slice = built.rows.slice(start, start + count);
  const topPad = start * rowH;
  const botPad = Math.max(0, (built.rows.length - start - slice.length) * rowH);
  table.innerHTML = `<thead><tr><th>${t("k")}</th><th>P(X=k)</th><th>P(X≤k)</th></tr></thead><tbody>
    <tr aria-hidden="true"><td colspan="3" style="height:${topPad}px;padding:0;border:0"></td></tr>
    ${slice.map((row) => `<tr data-k="${row.k}" aria-current="${row.selected ? "true" : "false"}">
      <td>${row.k}</td>
      <td>${formatNumber(row.pmf, lang(), doc.precision === "high" ? 10 : 6)}</td>
      <td>${formatNumber(row.cdf, lang(), doc.precision === "high" ? 10 : 6)}</td>
    </tr>`).join("")}
    <tr aria-hidden="true"><td colspan="3" style="height:${botPad}px;padding:0;border:0"></td></tr>
  </tbody>`;
  wrap.scrollTop = keepScroll;
}

function revealSelectedRows() {
  const wrap = root.querySelector("#mpTableWrap");
  if (!wrap || wrap.hidden) return;
  const row = wrap.querySelector("tr[aria-current='true']");
  if (!row) return;
  const wrapBox = wrap.getBoundingClientRect();
  const rowBox = row.getBoundingClientRect();
  if (rowBox.top < wrapBox.top + 1 || rowBox.bottom > wrapBox.bottom - 1) {
    wrap.scrollTop += rowBox.top - wrapBox.top - 4;
    tableScroll = wrap.scrollTop;
    renderTable();
  }
}

function fitView() {
  const domain = plotDomain(doc);
  const w = canvas.clientWidth || 640;
  const h = canvas.clientHeight || 360;
  view = fitPoints(
    [{ x: domain.x0, y: domain.y0 }, { x: domain.x1, y: domain.y1 }],
    w, h, 36,
  );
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
  fitView();
  draw();
}

function draw() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (w < 2 || h < 2) return;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  const ev = lastEval || evaluateDoc(doc);
  const sampled = samplePlot(doc, Math.min(LIMITS.plotSamplesMax, Math.max(80, w)));
  ctx.strokeStyle = "#E4E0F4";
  ctx.lineWidth = 1;
  const origin = toScreen(view, { x: 0, y: 0 });
  ctx.beginPath();
  ctx.moveTo(0, origin.y); ctx.lineTo(w, origin.y);
  ctx.moveTo(origin.x, 0); ctx.lineTo(origin.x, h);
  ctx.stroke();
  ctx.fillStyle = "#18181B";
  ctx.font = "12px Plus Jakarta Sans, sans-serif";
  if (!sampled.ok || (!ev.ok && ev.reason !== "bounds-order")) {
    placeLabels(false);
    return;
  }
  const set = currentSet(doc);
  if (ev.ok) shadeRegion(ev.shade, sampled, w, h);
  if (sampled.kind === "curve") {
    ctx.strokeStyle = "#5546D9";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    sampled.points.forEach((p, i) => {
      const s = toScreen(view, p);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    });
    ctx.stroke();
  } else {
    const barW = Math.max(3, Math.abs(toScreen(view, { x: 1, y: 0 }).x - toScreen(view, { x: 0, y: 0 }).x) * 0.7);
    for (const p of sampled.points) {
      const s0 = toScreen(view, { x: p.x, y: 0 });
      const s1 = toScreen(view, { x: p.x, y: p.y });
      const selected = ev.ok && ((doc.mode === "left" && p.x <= Math.floor(set.b))
        || (doc.mode === "right" && p.x >= Math.ceil(set.a))
        || (doc.mode === "interval" && set.a <= set.b && p.x >= Math.ceil(set.a) && p.x <= Math.floor(set.b))
        || (doc.mode === "two" && set.a < set.b && (p.x <= Math.floor(set.a) || p.x >= Math.ceil(set.b))));
      ctx.fillStyle = selected ? "#5546D9" : "#C5BCFF";
      ctx.fillRect(s0.x - barW / 2, s1.y, barW, s0.y - s1.y);
    }
  }
  if (ev.ok) drawBounds(ev.shade, h);
  else placeLabels(false);
  const inv = lastInverse || evaluateInverse(doc);
  if (inv.ok && sampled.ok) drawQuantile(inv.value, h);
}

function shadeRegion(shade, sampled, w, h) {
  if (!shade) return;
  ctx.fillStyle = "rgba(85,70,217,0.18)";
  const set = currentSet(doc);
  if (sampled.kind === "curve") {
    const fillBetween = (x0, x1) => {
      ctx.beginPath();
      const pts = sampled.points.filter((p) => p.x >= x0 && p.x <= x1);
      if (!pts.length) return;
      const first = toScreen(view, { x: pts[0].x, y: 0 });
      ctx.moveTo(first.x, first.y);
      for (const p of pts) {
        const s = toScreen(view, p);
        ctx.lineTo(s.x, s.y);
      }
      const last = toScreen(view, { x: pts[pts.length - 1].x, y: 0 });
      ctx.lineTo(last.x, last.y);
      ctx.closePath();
      ctx.fill();
    };
    const domain = sampled.domain;
    if (shade.kind === "interval") fillBetween(shade.a, shade.b);
    if (shade.kind === "left") fillBetween(domain.x0, shade.b);
    if (shade.kind === "right") fillBetween(shade.a, domain.x1);
    if (shade.kind === "two") {
      fillBetween(domain.x0, shade.a);
      fillBetween(shade.b, domain.x1);
    }
  }
  void set; void w; void h;
}

function drawQuantile(x, h) {
  const s = toScreen(view, { x, y: 0 });
  ctx.strokeStyle = "#0F766E";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(s.x, 0);
  ctx.lineTo(s.x, h);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawBounds(shade, h) {
  const marks = [];
  if (shade.kind === "left") marks.push(["b", shade.b]);
  else if (shade.kind === "right") marks.push(["a", shade.a]);
  else {
    marks.push(["a", shade.a]);
    marks.push(["b", shade.b]);
  }
  ctx.strokeStyle = "#d1343b";
  ctx.lineWidth = 2;
  for (const [, x] of marks) {
    const s = toScreen(view, { x, y: 0 });
    ctx.beginPath();
    ctx.moveTo(s.x, 0);
    ctx.lineTo(s.x, h);
    ctx.stroke();
  }
  placeLabels(true, marks);
}

function placeLabels(show, marks = []) {
  const labA = root.querySelector("#mpLabA");
  const labB = root.querySelector("#mpLabB");
  labA.hidden = true;
  labB.hidden = true;
  if (!show) return;
  const stage = root.querySelector("#mpStage").getBoundingClientRect();
  const canvasBox = canvas.getBoundingClientRect();
  for (const [name, x] of marks) {
    const s = toScreen(view, { x, y: 0 });
    const lab = name === "a" ? labA : labB;
    lab.hidden = false;
    lab.textContent = name + " = " + formatBound(x, lang(), isDiscrete(doc.dist));
    lab.style.left = (canvasBox.left - stage.left + s.x) + "px";
    lab.style.top = (canvasBox.top - stage.top + Math.max(24, s.y - 8)) + "px";
  }
}

function hitBound(screenX) {
  const ev = lastEval;
  if (!ev || !ev.ok) return null;
  const shade = ev.shade;
  const candidates = [];
  if (shade.kind !== "left") candidates.push(["a", shade.a]);
  if (shade.kind !== "right") candidates.push(["b", shade.b]);
  let best = null;
  let bestD = 14;
  for (const [name, x] of candidates) {
    const s = toScreen(view, { x, y: 0 });
    const d = Math.abs(s.x - screenX);
    if (d < bestD) {
      bestD = d;
      best = name;
    }
  }
  return best;
}

function renderKeyboard() {
  const kbd = root.querySelector("#mpKeyboard");
  kbd.hidden = !kbOpen;
  kbd.dataset.open = kbOpen ? "1" : "0";
  kbd.innerHTML = "";
  if (!kbOpen) return;
  const dec = localeSpec(lang()).decimal;
  const keys = [
    "7", "8", "9", "/", "(", ")",
    "4", "5", "6", "*", "^", "sqrt(",
    "1", "2", "3", "-", "pi", "e",
    "0", dec, "+", "←", "→", "⌫",
    "sin(", "cos(", "ln(", "Enter", "%", "1/(",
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
  return root.querySelector("[data-expr]");
}

function insertKey(key) {
  const el = focusedExpr();
  if (!el) return;
  if (key === "Enter") {
    commitParam(el);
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
    return;
  }
  el.value = el.value.slice(0, start) + key + el.value.slice(end);
  el.focus();
  const pos = start + key.length;
  el.setSelectionRange(pos, pos);
}

function renderAll() {
  pendingInvalid = false;
  pendingInverseInvalid = false;
  renderChrome();
  renderFields();
  renderInverseFields();
  renderResult();
  renderInverse();
  renderTable();
  revealSelectedRows();
  renderKeyboard();
  fitView();
  draw();
}

function download(name, blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
}

function surfacePng() {
  const c = document.createElement("canvas");
  c.width = Math.max(640, canvas.width);
  c.height = Math.max(360, canvas.height);
  const cctx = c.getContext("2d");
  cctx.fillStyle = "#fff";
  cctx.fillRect(0, 0, c.width, c.height);
  cctx.drawImage(canvas, 0, 0, c.width, c.height);
  cctx.fillStyle = "#18181B";
  cctx.font = "20px sans-serif";
  const ev = evaluateDoc(doc);
  const line = ev.ok ? formatProb(ev.value, lang(), doc.precision, doc.display) : errorText(ev.reason, lang());
  cctx.fillText(formulaText(doc, lang()), 16, 28);
  cctx.fillText(line, 16, 54);
  return c.toDataURL("image/png");
}

function closeOthers() {
  if (window.NumioMath && typeof window.NumioMath.close === "function") window.NumioMath.close();
  if (window.NumioGraph && typeof window.NumioGraph.close === "function") window.NumioGraph.close();
  if (window.NumioSci && typeof window.NumioSci.close === "function") window.NumioSci.close();
  if (window.NumioCas && typeof window.NumioCas.close === "function") window.NumioCas.close();
  if (window.NumioSpace3 && typeof window.NumioSpace3.close === "function") window.NumioSpace3.close();
}

function openProb() {
  closeOthers();
  doc = loadDoc();
  root.hidden = false;
  renderAll();
  resize();
  canvas.focus();
}
function closeProb() {
  persist();
  root.hidden = true;
}

function setDist(dist) {
  if (doc.dist === dist) return;
  snapshot();
  doc.dist = dist;
  bump();
  persist();
  renderAll();
}
function setView(viewName) {
  if (doc.view === viewName) return;
  snapshot();
  doc.view = viewName;
  bump();
  persist();
  renderAll();
}
function setMode(mode) {
  if (doc.mode === mode) return;
  snapshot();
  doc.mode = mode;
  bump();
  persist();
  renderAll();
}

root.querySelector("#mpBack").onclick = closeProb;
root.querySelector("#mpGeom").onclick = () => {
  closeProb();
  if (window.NumioMath && typeof window.NumioMath.open === "function") window.NumioMath.open();
};
root.querySelector("#mpGraph").onclick = () => {
  closeProb();
  if (window.NumioGraph && typeof window.NumioGraph.open === "function") window.NumioGraph.open();
};
root.querySelector("#mpSci").onclick = () => {
  closeProb();
  if (window.NumioSci && typeof window.NumioSci.open === "function") window.NumioSci.open();
};
root.querySelector("#mpUndo").onclick = () => {
  if (!undoStack.length) return;
  redoStack.push(cloneProbDoc(doc));
  doc = loadProbDoc(undoStack.pop());
  persist();
  renderAll();
};
root.querySelector("#mpRedo").onclick = () => {
  if (!redoStack.length) return;
  undoStack.push(cloneProbDoc(doc));
  doc = loadProbDoc(redoStack.pop());
  persist();
  renderAll();
};
root.querySelector("#mpMore").onclick = () => {
  const top = root.querySelector(".mp-top");
  const open = top.dataset.more !== "1";
  top.dataset.more = open ? "1" : "0";
  root.querySelector("#mpMore").setAttribute("aria-expanded", String(open));
};
root.querySelector("#mpKbToggle").onclick = () => {
  kbOpen = !kbOpen;
  renderKeyboard();
  renderChrome();
};
root.querySelector("#mpNormal").onclick = () => setDist("normal");
root.querySelector("#mpBinomial").onclick = () => setDist("binomial");
root.querySelector("#mpPoisson").onclick = () => setDist("poisson");
root.querySelector("#mpDensity").onclick = () => setView("density");
root.querySelector("#mpCumul").onclick = () => setView("cumulative");
root.querySelector("#mpLeft").onclick = () => setMode("left");
root.querySelector("#mpInterval").onclick = () => setMode("interval");
root.querySelector("#mpRight").onclick = () => setMode("right");
root.querySelector("#mpTwo").onclick = () => setMode("two");
root.querySelector("#mpStd").onclick = () => { doc.precision = "standard"; persist(); renderAll(); };
root.querySelector("#mpHigh").onclick = () => { doc.precision = "high"; persist(); renderAll(); };
root.querySelector("#mpDec").onclick = () => { doc.display = "decimal"; persist(); renderAll(); };
root.querySelector("#mpPct").onclick = () => { doc.display = "percent"; persist(); renderAll(); };
root.querySelector("#mpSave").onclick = () => {
  download("numio-sandsynlighed.json", new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" }));
};
root.querySelector("#mpPng").onclick = () => {
  const a = document.createElement("a");
  a.href = surfacePng();
  a.download = "numio-sandsynlighed.png";
  a.click();
};
root.querySelector("#mpCsv").onclick = () => {
  const table = isDiscrete(doc.dist) ? buildTable(doc) : { rows: samplePlot(doc).points.map((p) => ({ k: p.x, pmf: densityAt(doc.dist, currentSet(doc), p.x), cdf: cdfAt(doc.dist, currentSet(doc), p.x) })) };
  download("numio-sandsynlighed.csv", new Blob([tableToCsv(table, lang())], { type: "text/csv" }));
};
root.querySelector("#mpInsert").onclick = () => {
  const src = surfacePng();
  const payload = cloneProbDoc(doc);
  payload.kind = "probability";
  if (typeof window.NumioMathInsert === "function") window.NumioMathInsert(src, payload);
  persist();
  root.querySelector("#mpHint").textContent = t("inserted");
  closeProb();
};

canvas.addEventListener("pointerdown", (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const which = hitBound(x);
  if (!which) return;
  canvas.setPointerCapture(e.pointerId);
  drag = { which, pointer: e.pointerId, moved: false, start: currentSet(doc)[which] };
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const rect = canvas.getBoundingClientRect();
  const world = toWorld(view, { x: e.clientX - rect.left, y: e.clientY - rect.top });
  let x = snapBound(doc.dist, world.x);
  if (Math.abs(x) > LIMITS.boundAbsMax) x = Math.sign(x) * LIMITS.boundAbsMax;
  if (!drag.moved) {
    snapshot();
    drag.moved = true;
    bump();
  }
  currentSet(doc)[drag.which] = x;
  renderFields();
  renderResult();
  renderTable();
  revealSelectedRows();
  draw();
});
function endDrag(e) {
  if (!drag) return;
  if (drag.moved) persist();
  drag = null;
  try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
}
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);

root.querySelector("#mpTableWrap").addEventListener("scroll", (e) => {
  tableScroll = e.target.scrollTop;
  renderTable();
});

root.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    root.querySelector("#mpUndo").click();
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
    e.preventDefault();
    root.querySelector("#mpRedo").click();
  }
});

window.addEventListener("resize", () => { if (!root.hidden) resize(); });

window.NumioProb = {
  open: openProb,
  close: closeProb,
  isOpen: () => !root.hidden,
  getDoc: () => cloneProbDoc(doc),
  persist,
  evaluate: () => (pendingInvalid && lastEval ? lastEval : evaluateDoc(doc)),
  evaluateInverse: () => (pendingInverseInvalid && lastInverse ? lastInverse : evaluateInverse(doc)),
  load: (raw) => {
    doc = loadProbDoc(raw);
    persist();
    if (!root.hidden) renderAll();
  },
  setBound: (which, value) => {
    snapshot();
    currentSet(doc)[which] = snapBound(doc.dist, value);
    bump();
    persist();
    renderAll();
  },
};

if (new URLSearchParams(location.search).get("workshop") === "prob") {
  const wait = () => {
    if (document.body) openProb();
    else setTimeout(wait, 20);
  };
  wait();
}
