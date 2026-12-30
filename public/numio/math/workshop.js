import { createKernel, validateDocument, emptyDocument } from "./kernel.js";
import { createViewport, toScreen, toWorld, zoomAt, pan, fitPoints, adaptiveStep } from "./viewport.js";
import { dist, distToSegment, distToLine, pointInPolygon, projectParam, clamp } from "./geom.js";
import { ICONS } from "./icons.js";

const STR = {
  da: {
    title: "Matematikværksted · Geometri",
    back: "Tilbage til tavlen",
    tools: "Værktøjer",
    objects: "Objekter",
    undo: "Fortryd",
    redo: "Gentag",
    settings: "Indstillinger",
    more: "Flere",
    close: "Luk",
    fit: "Tilpas",
    reset: "Nulstil visning",
    zoomIn: "Zoom ind",
    zoomOut: "Zoom ud",
    grid: "Rudenet",
    axes: "Akser",
    snap: "Snap",
    coords: "Koordinater",
    board: "Tavletilstand",
    move: "Flyt",
    point: "Punkt",
    pointOn: "Punkt på objekt",
    segment: "Linjestykke",
    line: "Linje",
    ray: "Halvlinje",
    vector: "Vektor",
    polygon: "Polygon",
    circle: "Cirkel centrum + punkt",
    circleR: "Cirkel centrum + radius",
    construct: "Konstruér",
    measure: "Mål",
    transform: "Transformationer",
    midpoint: "Midtpunkt",
    parallel: "Parallel linje",
    perp: "Vinkelret linje",
    bisector: "Midtnormal",
    angleBisector: "Vinkelhalveringslinje",
    intersect: "Skæring",
    reflect: "Spejling",
    translate: "Parallelforskydning",
    rotate: "Drejning",
    distance: "Længde",
    radius: "Radius",
    angle: "Vinkel",
    area: "Areal",
    peri: "Omkreds",
    closePoly: "Luk polygon",
    fullscreen: "Fuldskærm",
    exportPng: "PNG",
    exportJson: "JSON",
    insertBoard: "Indsæt på tavlen",
    importJson: "Importér JSON",
    importFail: "JSON-filen kunne ikke indlæses.",
    inserted: "Figuren er lagt på tavlen. Dobbeltklik for at redigere.",
    active: "Aktivt værktøj",
    label: "Vis navn",
    graph: "Graftegning",
    sci: "Videnskabelig",
    prob: "Sandsynlighed",
    cas: "CAS",
    space3: "3D",
    hintMove: "Vælg et punkt eller træk i et frit punkt. Tomt område flytter visningen.",
    hintPoint: "Tryk for at oprette et punkt.",
    hintFirst: "Vælg første punkt.",
    hintNext: "Vælg næste punkt.",
    hintPoly: "Vælg næste hjørne. Tryk på første punkt for at afslutte.",
    hintCircleR: "Vælg centrum, og angiv en positiv radius.",
    hintIntersect: "Vælg linje eller cirkel.",
    hintAngleBisector: "Vælg vinkel: første punkt, toppunkt, tredje punkt.",
    hintReflectObj: "Vælg punkt eller polygon, der skal spejles.",
    hintReflectMirror: "Vælg spejl: linje eller punkt.",
    hintTranslateObj: "Vælg punkt eller polygon, der skal flyttes.",
    hintTranslateFrom: "Vælg startpunkt for flytningen.",
    hintTranslateTo: "Vælg slutpunkt for flytningen.",
    hintRotateObj: "Vælg punkt eller polygon, der skal drejes.",
    hintRotateCenter: "Vælg drejningscentrum.",
    angleAsk: "Vinkel i grader",
    free: "Frit punkt",
    dep: "Afhængigt objekt",
    hide: "Skjul",
    lock: "Lås",
    del: "Slet",
    name: "Navn",
    color: "Farve",
    width: "Tykkelse",
    opacity: "Gennemsigtighed",
    confirmDel: "Slet objektet og afhængige objekter?",
    radiusAsk: "Radius",
    coordAsk: "Koordinater x,y",
    invalid: "Ugyldigt eller udefineret",
    cancel: "Konstruktionen blev annulleret.",
    locked: "Afhængige punkter kan ikke flyttes frit.",
    panelTabs: "Værkstedspanel",
    resize: "Tilpas panelbredde",
  },
  de: {
    title: "Mathematikwerkstatt · Geometrie",
    back: "Zurück zur Tafel",
    tools: "Werkzeuge",
    objects: "Objekte",
    undo: "Rückgängig",
    redo: "Wiederholen",
    settings: "Einstellungen",
    more: "Mehr",
    close: "Schließen",
    fit: "Einpassen",
    reset: "Ansicht zurücksetzen",
    zoomIn: "Vergrößern",
    zoomOut: "Verkleinern",
    grid: "Raster",
    axes: "Achsen",
    snap: "Fangen",
    coords: "Koordinaten",
    board: "Tafelmodus",
    move: "Verschieben",
    point: "Punkt",
    pointOn: "Punkt auf Objekt",
    segment: "Strecke",
    line: "Gerade",
    ray: "Halbgerade",
    vector: "Vektor",
    polygon: "Vieleck",
    circle: "Kreis Mitte + Punkt",
    circleR: "Kreis Mitte + Radius",
    construct: "Konstruieren",
    measure: "Messen",
    transform: "Transformationen",
    midpoint: "Mittelpunkt",
    parallel: "Parallele",
    perp: "Lotgerade",
    bisector: "Mittelsenkrechte",
    angleBisector: "Winkelhalbierende",
    intersect: "Schnittpunkt",
    reflect: "Spiegelung",
    translate: "Verschiebung",
    rotate: "Drehung",
    distance: "Länge",
    radius: "Radius",
    angle: "Winkel",
    area: "Fläche",
    peri: "Umfang",
    closePoly: "Vieleck schließen",
    fullscreen: "Vollbild",
    exportPng: "PNG",
    exportJson: "JSON",
    insertBoard: "Auf die Tafel legen",
    importJson: "JSON importieren",
    importFail: "Die JSON-Datei konnte nicht geladen werden.",
    inserted: "Die Figur liegt auf der Tafel. Doppelklick zum Bearbeiten.",
    active: "Aktives Werkzeug",
    label: "Name zeigen",
    graph: "Grafik",
    sci: "Wissenschaftlich",
    prob: "Wahrscheinlichkeit",
    cas: "CAS",
    space3: "3D",
    hintMove: "Punkt wählen oder freien Punkt ziehen. Leere Fläche verschiebt die Ansicht.",
    hintPoint: "Tippen, um einen Punkt zu setzen.",
    hintFirst: "Ersten Punkt wählen.",
    hintNext: "Nächsten Punkt wählen.",
    hintPoly: "Nächste Ecke wählen. Zum Schließen den ersten Punkt tippen.",
    hintCircleR: "Mittelpunkt wählen und positiven Radius angeben.",
    hintIntersect: "Gerade oder Kreis wählen.",
    hintAngleBisector: "Winkel wählen: erster Punkt, Scheitel, dritter Punkt.",
    hintReflectObj: "Punkt oder Vieleck zum Spiegeln wählen.",
    hintReflectMirror: "Spiegel wählen: Gerade oder Punkt.",
    hintTranslateObj: "Punkt oder Vieleck zum Verschieben wählen.",
    hintTranslateFrom: "Startpunkt der Verschiebung wählen.",
    hintTranslateTo: "Zielpunkt der Verschiebung wählen.",
    hintRotateObj: "Punkt oder Vieleck zum Drehen wählen.",
    hintRotateCenter: "Drehzentrum wählen.",
    angleAsk: "Winkel in Grad",
    free: "Freier Punkt",
    dep: "Abhängiges Objekt",
    hide: "Ausblenden",
    lock: "Sperren",
    del: "Löschen",
    name: "Name",
    color: "Farbe",
    width: "Stärke",
    opacity: "Deckkraft",
    confirmDel: "Objekt und abhängige Objekte löschen?",
    radiusAsk: "Radius",
    coordAsk: "Koordinaten x,y",
    invalid: "Ungültig oder undefiniert",
    cancel: "Konstruktion abgebrochen.",
    locked: "Abhängige Punkte können nicht frei verschoben werden.",
    panelTabs: "Werkstattbereich",
    resize: "Panelbreite anpassen",
  },
  en: {
    title: "Math workshop · Geometry",
    back: "Back to board",
    tools: "Tools",
    objects: "Objects",
    undo: "Undo",
    redo: "Redo",
    settings: "Settings",
    more: "More",
    close: "Close",
    fit: "Fit",
    reset: "Reset view",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    grid: "Grid",
    axes: "Axes",
    snap: "Snap",
    coords: "Coordinates",
    board: "Board mode",
    move: "Move",
    point: "Point",
    pointOn: "Point on object",
    segment: "Segment",
    line: "Line",
    ray: "Ray",
    vector: "Vector",
    polygon: "Polygon",
    circle: "Circle centre + point",
    circleR: "Circle centre + radius",
    construct: "Construct",
    measure: "Measure",
    transform: "Transformations",
    midpoint: "Midpoint",
    parallel: "Parallel line",
    perp: "Perpendicular line",
    bisector: "Perpendicular bisector",
    angleBisector: "Angle bisector",
    intersect: "Intersection",
    reflect: "Reflect",
    translate: "Translate",
    rotate: "Rotate",
    distance: "Length",
    radius: "Radius",
    angle: "Angle",
    area: "Area",
    peri: "Perimeter",
    closePoly: "Close polygon",
    fullscreen: "Full screen",
    exportPng: "PNG",
    exportJson: "JSON",
    insertBoard: "Insert on board",
    importJson: "Import JSON",
    importFail: "The JSON file could not be loaded.",
    inserted: "The figure is on the board. Double-click to edit.",
    active: "Active tool",
    label: "Show name",
    graph: "Graphing",
    sci: "Scientific",
    prob: "Probability",
    cas: "CAS",
    space3: "3D",
    hintMove: "Select a point or drag a free point. Empty space pans the view.",
    hintPoint: "Tap to create a point.",
    hintFirst: "Choose the first point.",
    hintNext: "Choose the next point.",
    hintPoly: "Choose the next vertex. Tap the first point to finish.",
    hintCircleR: "Choose the centre, then enter a positive radius.",
    hintIntersect: "Choose a line or a circle.",
    hintAngleBisector: "Choose the angle: first point, vertex, third point.",
    hintReflectObj: "Choose the point or polygon to reflect.",
    hintReflectMirror: "Choose the mirror: a line or a point.",
    hintTranslateObj: "Choose the point or polygon to translate.",
    hintTranslateFrom: "Choose the start point of the translation.",
    hintTranslateTo: "Choose the end point of the translation.",
    hintRotateObj: "Choose the point or polygon to rotate.",
    hintRotateCenter: "Choose the centre of rotation.",
    angleAsk: "Angle in degrees",
    free: "Free point",
    dep: "Dependent object",
    hide: "Hide",
    lock: "Lock",
    del: "Delete",
    name: "Name",
    color: "Colour",
    width: "Width",
    opacity: "Opacity",
    confirmDel: "Delete this object and its dependents?",
    radiusAsk: "Radius",
    coordAsk: "Coordinates x,y",
    invalid: "Invalid or undefined",
    cancel: "Construction cancelled.",
    locked: "Dependent points cannot be dragged freely.",
    panelTabs: "Workshop panel",
    resize: "Resize panel",
  },
};

function lang() {
  let code = document.documentElement.lang || "da";
  try { code = localStorage.getItem("mathetavle-lang") || code; } catch (e) { /* default */ }
  return STR[code] ? code : "da";
}
function t(key) {
  const packed = "mw." + key;
  if (typeof globalThis.t === "function") {
    const v = globalThis.t(packed);
    if (v && v !== packed) return v;
  }
  return STR[lang()][key] || STR.da[key] || key;
}

const embedded = window.parent !== window;
const params = new URLSearchParams(location.search);
const namedInstance = params.get("mtInstance");
function standaloneTabId() {
  try {
    const existing = sessionStorage.getItem("numio-math-tab");
    if (existing) return existing;
    const id = Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem("numio-math-tab", id);
    return id;
  } catch (e) {
    return Math.random().toString(36).slice(2, 10);
  }
}
const standaloneTab = !namedInstance && !embedded;
const instanceId = namedInstance || (embedded ? "embed-" + Math.random().toString(36).slice(2, 10) : "standalone-" + standaloneTabId());
const persistKey = embedded && !namedInstance ? null : "numio-math-v1:" + instanceId;
const LEGACY_PERSIST_KEY = "numio-math-v1";
const SHARED_STANDALONE_KEY = "numio-math-v1:standalone";

function loadInitial() {
  if (!persistKey) return emptyDocument("math-" + instanceId, { instanceId, boardId: params.get("boardId") || "board-embed" });
  try {
    const raw = JSON.parse(localStorage.getItem(persistKey) || "null");
    if (raw && validateDocument(raw).ok) return raw;
    if (standaloneTab) {
      const shared = JSON.parse(localStorage.getItem(SHARED_STANDALONE_KEY) || "null");
      if (shared && validateDocument(shared).ok) {
        try {
          localStorage.setItem(persistKey, JSON.stringify(shared));
          localStorage.removeItem(SHARED_STANDALONE_KEY);
        } catch (e) { /* quota */ }
        return shared;
      }
      const legacy = JSON.parse(localStorage.getItem(LEGACY_PERSIST_KEY) || "null");
      if (legacy && validateDocument(legacy).ok) {
        try { localStorage.setItem(persistKey, JSON.stringify(legacy)); } catch (e) { /* quota */ }
        return legacy;
      }
    }
  } catch (e) { /* start empty */ }
  return emptyDocument("math-" + instanceId, { instanceId, boardId: "board-local" });
}

const kernel = createKernel(loadInitial());
let view = createViewport(kernel.getDocument().viewState);
let tool = "move";
let selected = null;
let pending = [];
let preview = null;
let polyDraft = [];
let drag = null;
let pinch = null;
const pointers = new Map();

const root = document.createElement("div");
root.id = "mathWorkshop";
root.hidden = true;
root.setAttribute("role", "application");
root.innerHTML = `
  <div class="mw-top">
    <strong id="mwTitle"></strong>
    <div class="mw-top-bar">
      <button type="button" id="mwUndo"></button>
      <button type="button" id="mwRedo"></button>
      <button type="button" id="mwSettings" aria-expanded="false" aria-controls="mwSettingsPanel"></button>
      <button type="button" id="mwMore" class="mw-more" aria-expanded="false" aria-controls="mwMoreMenu"></button>
      <button type="button" id="mwGraph"></button>
      <button type="button" id="mwSci"></button>
      <button type="button" id="mwProb"></button>
      <button type="button" id="mwCas"></button>
      <button type="button" id="mwSpace3"></button>
      <button type="button" id="mwBack"></button>
    </div>
    <div class="mw-top-actions" id="mwMoreMenu">
      <button type="button" id="mwGrid"></button>
      <button type="button" id="mwAxes"></button>
      <button type="button" id="mwSnap"></button>
      <button type="button" id="mwCoords"></button>
      <button type="button" id="mwFit"></button>
      <button type="button" id="mwReset"></button>
      <button type="button" id="mwZout"></button>
      <button type="button" id="mwZin"></button>
      <button type="button" id="mwBoard"></button>
      <button type="button" id="mwFull"></button>
      <button type="button" id="mwPng"></button>
      <button type="button" id="mwJson"></button>
      <button type="button" id="mwImport"></button>
      <input type="file" id="mwImportFile" accept="application/json,.json" hidden>
      <button type="button" id="mwInsert"></button>
    </div>
    <span id="mwActive" class="mw-active"></span>
  </div>
  <div class="mw-body">
    <aside class="mw-panel" id="mwPanel">
      <div class="mw-tabs">
        <div class="mw-tablist" id="mwTabList" role="tablist">
          <button type="button" id="mwTabTools" role="tab" aria-selected="true" aria-controls="mwTools" tabindex="0"></button>
          <button type="button" id="mwTabObjs" role="tab" aria-selected="false" aria-controls="mwObjects" tabindex="-1"></button>
        </div>
        <button type="button" id="mwClosePoly" hidden></button>
      </div>
      <div class="mw-tools" id="mwTools" role="tabpanel" aria-labelledby="mwTabTools"></div>
      <div class="mw-objects" id="mwObjects" role="tabpanel" aria-labelledby="mwTabObjs" hidden></div>
      <div class="mw-inspect" id="mwInspect" hidden></div>
    </aside>
    <div class="mw-resizer" id="mwResize" role="separator" aria-orientation="vertical" aria-valuemin="240" aria-valuemax="480" aria-valuenow="320" tabindex="0"></div>
    <div class="mw-stage"><canvas id="mwCanvas" tabindex="0"></canvas></div>
  </div>
  <div class="mw-hint" id="mwHint" aria-live="polite"></div>
  <div class="mw-settings" id="mwSettingsPanel" hidden role="dialog" aria-modal="true" aria-labelledby="mwSettingsTitle">
    <div class="mw-settings-card">
      <h2 id="mwSettingsTitle"></h2>
      <label><input type="checkbox" id="mwSetGrid"> <span id="mwSetGridLbl"></span></label>
      <label><input type="checkbox" id="mwSetAxes"> <span id="mwSetAxesLbl"></span></label>
      <label><input type="checkbox" id="mwSetSnap"> <span id="mwSetSnapLbl"></span></label>
      <label><input type="checkbox" id="mwSetCoords"> <span id="mwSetCoordsLbl"></span></label>
      <label><input type="checkbox" id="mwSetBoard"> <span id="mwSetBoardLbl"></span></label>
      <div class="mw-settings-actions">
        <button type="button" id="mwSetFit"></button>
        <button type="button" id="mwSetReset"></button>
        <button type="button" id="mwSettingsClose"></button>
      </div>
    </div>
  </div>
`;
document.body.appendChild(root);

const canvas = root.querySelector("#mwCanvas");
const ctx = canvas.getContext("2d");

const TOOLS = [
  ["move", "move"], ["point", "point"], ["pointOn", "pointOn"], ["segment", "segment"],
  ["line", "line"], ["ray", "ray"], ["vector", "vector"], ["polygon", "polygon"],
  ["circle", "circle"], ["circleR", "circleR"],
];
const CONSTRUCT = [["midpoint", "midpoint"], ["parallel", "parallel"], ["perp", "perp"], ["bisector", "bisector"], ["angleBisector", "angleBisector"], ["intersect", "intersect"]];
const MEASURE = [["distance", "distance"], ["radius", "radius"], ["angle", "angle"], ["area", "area"], ["peri", "peri"]];
const TRANSFORM = [["reflect", "reflect"], ["translate", "translate"], ["rotate", "rotate"]];

function persist() {
  const doc = kernel.serialize();
  doc.viewState = { ...view };
  doc.instanceId = instanceId;
  kernel.setView(view);
  if (persistKey) {
    try { localStorage.setItem(persistKey, JSON.stringify(doc)); } catch (e) { /* quota */ }
  }
  window.NumioMath = api;
}

function fmt(n) {
  if (!Number.isFinite(n)) return "–";
  return String(Math.round(n * 1000) / 1000).replace(".", lang() === "en" ? "." : ",");
}

function centerIfDefault() {
  if (view.x === 0 && view.y === 0 && canvas.clientWidth > 8) {
    view = createViewport({ x: canvas.clientWidth / 2, y: canvas.clientHeight / 2, k: view.k || 48 });
  }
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
  centerIfDefault();
  syncResizeAria();
  draw();
}

function syncResizeAria() {
  const handle = root.querySelector("#mwResize");
  const panel = root.querySelector("#mwPanel");
  if (!handle || !panel) return;
  const w = Math.round(panel.getBoundingClientRect().width) || 320;
  handle.setAttribute("aria-valuenow", String(Math.max(240, Math.min(480, w))));
}

function settings() {
  return kernel.peekDocument().settings;
}

function drawGrid(w, h) {
  const s = settings();
  if (!s.grid && !s.axes) return;
  const step = adaptiveStep(view.k);
  const tl = toWorld(view, { x: 0, y: 0 });
  const br = toWorld(view, { x: w, y: h });
  const x0 = Math.floor(Math.min(tl.x, br.x) / step) * step;
  const x1 = Math.ceil(Math.max(tl.x, br.x) / step) * step;
  const y0 = Math.floor(Math.min(tl.y, br.y) / step) * step;
  const y1 = Math.ceil(Math.max(tl.y, br.y) / step) * step;
  ctx.save();
  if (s.grid) {
    ctx.strokeStyle = "#E4E0F4";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = x0; x <= x1; x += step) {
      const a = toScreen(view, { x, y: y0 });
      const b = toScreen(view, { x, y: y1 });
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    }
    for (let y = y0; y <= y1; y += step) {
      const a = toScreen(view, { x: x0, y });
      const b = toScreen(view, { x: x1, y });
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  }
  if (s.axes) {
    ctx.strokeStyle = "#18181B";
    ctx.lineWidth = 1.5;
    const o = toScreen(view, { x: 0, y: 0 });
    ctx.beginPath();
    ctx.moveTo(0, o.y); ctx.lineTo(w, o.y);
    ctx.moveTo(o.x, 0); ctx.lineTo(o.x, h);
    ctx.stroke();
  }
  ctx.restore();
}

function draw() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  drawGrid(w, h);
  const doc = kernel.peekDocument();
  for (const obj of doc.objects) {
    if (obj.style.hidden) continue;
    const ev = kernel.getEval(obj.id);
    if (!ev || ev.status !== "valid") continue;
    paint(obj, ev, obj.id === selected);
  }
  if (preview) paintPreview(preview);
  paintDraft();
}

function paint(obj, ev, sel) {
  const st = obj.style;
  ctx.save();
  ctx.globalAlpha = st.opacity;
  ctx.strokeStyle = st.color;
  ctx.fillStyle = st.color;
  ctx.lineWidth = sel ? st.width + 1.5 : st.width;
  const v = ev.value;
  if (v.type === "point") {
    const s = toScreen(view, v);
    ctx.beginPath();
    ctx.arc(s.x, s.y, sel ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    if (!v.free || obj.style.locked) {
      ctx.strokeStyle = "#18181B";
      ctx.lineWidth = 1.4;
      ctx.strokeRect(s.x + 6, s.y + 4, 7, 6);
    }
    if (st.labelVisible) {
      ctx.fillStyle = "#18181B";
      ctx.font = "600 13px Plus Jakarta Sans, sans-serif";
      const extra = settings().showCoords ? ` (${fmt(v.x)}; ${fmt(v.y)})` : "";
      ctx.fillText(obj.label + extra, s.x + 8, s.y - 8);
    }
  } else if (v.type === "segment" || v.type === "vector" || v.type === "ray" || v.type === "line") {
    strokeLinear(v);
    if (v.type === "vector") arrowHead(v.A, v.B);
  } else if (v.type === "circle") {
    const c = toScreen(view, { x: v.cx, y: v.cy });
    ctx.beginPath();
    ctx.arc(c.x, c.y, v.r * view.k, 0, Math.PI * 2);
    ctx.stroke();
  } else if (v.type === "polygon") {
    ctx.beginPath();
    v.pts.forEach((p, i) => {
      const s = toScreen(view, p);
      if (i) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y);
    });
    ctx.closePath();
    ctx.globalAlpha = Math.min(0.28, st.opacity);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
  } else if (v.type === "measure") {
    ctx.fillStyle = "#1f8a4c";
    ctx.font = "600 13px Plus Jakarta Sans, sans-serif";
    let at = { x: 12, y: 18 };
    if (v.A && v.B) at = toScreen(view, { x: (v.A.x + v.B.x) / 2, y: (v.A.y + v.B.y) / 2 });
    if (v.B && v.kind === "angle") at = toScreen(view, v.B);
    const unit = v.kind === "angle" ? "°" : "";
    ctx.fillText(obj.label + " = " + fmt(v.value) + unit, at.x + 8, at.y - 8);
  }
  ctx.restore();
}

function strokeLinear(v) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (v.type === "segment" || v.type === "vector") {
    const a = toScreen(view, v.A), b = toScreen(view, v.B);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    return;
  }
  const A = v.A, B = v.B;
  const dx = B.x - A.x, dy = B.y - A.y;
  const span = 1e4;
  let p1, p2;
  if (v.type === "ray") {
    p1 = A; p2 = { x: A.x + dx * span, y: A.y + dy * span };
  } else {
    p1 = { x: A.x - dx * span, y: A.y - dy * span };
    p2 = { x: A.x + dx * span, y: A.y + dy * span };
  }
  const a = toScreen(view, p1), b = toScreen(view, p2);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  void w; void h;
}

function arrowHead(A, B) {
  const a = toScreen(view, A), b = toScreen(view, B);
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  ctx.beginPath();
  ctx.moveTo(b.x, b.y);
  ctx.lineTo(b.x - 12 * Math.cos(ang - 0.4), b.y - 12 * Math.sin(ang - 0.4));
  ctx.lineTo(b.x - 12 * Math.cos(ang + 0.4), b.y - 12 * Math.sin(ang + 0.4));
  ctx.closePath();
  ctx.fill();
}

function paintPreview(p) {
  ctx.save();
  ctx.setLineDash([6, 4]);
  ctx.strokeStyle = "#5546D9";
  ctx.beginPath();
  ctx.moveTo(p.a.x, p.a.y);
  ctx.lineTo(p.b.x, p.b.y);
  ctx.stroke();
  ctx.restore();
}

function paintDraft() {
  if (!polyDraft.length) return;
  ctx.save();
  ctx.strokeStyle = "#5546D9";
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  polyDraft.forEach((id, i) => {
    const ev = kernel.getEval(id);
    if (!ev || ev.status !== "valid") return;
    const s = toScreen(view, ev.value);
    if (i) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y);
  });
  ctx.stroke();
  const first = kernel.getEval(polyDraft[0]);
  if (first && first.status === "valid") {
    const s = toScreen(view, first.value);
    ctx.setLineDash([]);
    ctx.strokeStyle = "#f5820a";
    ctx.beginPath();
    ctx.arc(s.x, s.y, 10, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function snapWorld(p) {
  if (!settings().snap) return p;
  const step = adaptiveStep(view.k);
  return { x: Math.round(p.x / step) * step, y: Math.round(p.y / step) * step };
}

function hitTol() {
  return 10 / view.k;
}

function pick(world) {
  const pt = kernel.findPointNear(world, hitTol());
  if (pt) return pt;
  const doc = kernel.peekDocument();
  let best = null;
  for (const obj of doc.objects) {
    if (obj.style.hidden) continue;
    const ev = kernel.getEval(obj.id);
    if (!ev || ev.status !== "valid") continue;
    const v = ev.value;
    let d = Infinity;
    if (v.type === "segment" || v.type === "vector") d = distToSegment(world, v.A, v.B);
    else if (v.type === "line" || v.type === "ray") d = distToLine(world, v.line);
    else if (v.type === "circle") d = Math.abs(dist(world, { x: v.cx, y: v.cy }) - v.r);
    else if (v.type === "polygon") {
      if (pointInPolygon(world, v.pts)) d = 0;
      else {
        d = Infinity;
        for (let i = 0; i < v.pts.length; i++) d = Math.min(d, distToSegment(world, v.pts[i], v.pts[(i + 1) % v.pts.length]));
      }
    }
    if (d <= hitTol()) best = obj;
  }
  return best;
}

function ensurePoint(world, existing) {
  if (existing && existing.kind === "point") return existing.id;
  const p = snapWorld(world);
  const created = kernel.addFreePoint(p.x, p.y);
  return created.ok ? created.id : null;
}

function hint() {
  const map = {
    move: "hintMove", point: "hintPoint", pointOn: "hintFirst", segment: pending.length ? "hintNext" : "hintFirst",
    line: pending.length ? "hintNext" : "hintFirst", ray: pending.length ? "hintNext" : "hintFirst",
    vector: pending.length ? "hintNext" : "hintFirst", polygon: "hintPoly", circle: pending.length ? "hintNext" : "hintFirst",
    circleR: "hintCircleR", midpoint: pending.length ? "hintNext" : "hintFirst",
    parallel: pending.length ? "hintNext" : "hintFirst", perp: pending.length ? "hintNext" : "hintFirst",
    bisector: pending.length ? "hintNext" : "hintFirst",
    angleBisector: pending.length ? "hintNext" : "hintAngleBisector",
    intersect: "hintIntersect",
    reflect: pending.length ? "hintReflectMirror" : "hintReflectObj",
    translate: pending.length === 0 ? "hintTranslateObj" : pending.length === 1 ? "hintTranslateFrom" : "hintTranslateTo",
    rotate: pending.length === 0 ? "hintRotateObj" : "hintRotateCenter",
    distance: pending.length ? "hintNext" : "hintFirst", radius: "hintFirst", angle: pending.length ? "hintNext" : "hintFirst",
    area: "hintFirst", peri: "hintFirst",
  };
  root.querySelector("#mwHint").textContent = t(map[tool] || "hintMove");
}

function refreshChrome() {
  root.querySelector("#mwTitle").textContent = t("title");
  root.querySelector("#mwUndo").textContent = t("undo");
  root.querySelector("#mwRedo").textContent = t("redo");
  root.querySelector("#mwSettings").textContent = t("settings");
  root.querySelector("#mwMore").textContent = t("more");
  root.querySelector("#mwGrid").textContent = t("grid");
  root.querySelector("#mwAxes").textContent = t("axes");
  root.querySelector("#mwSnap").textContent = t("snap");
  root.querySelector("#mwCoords").textContent = t("coords");
  root.querySelector("#mwFit").textContent = t("fit");
  root.querySelector("#mwReset").textContent = t("reset");
  root.querySelector("#mwZout").textContent = t("zoomOut");
  root.querySelector("#mwZin").textContent = t("zoomIn");
  root.querySelector("#mwBoard").textContent = t("board");
  root.querySelector("#mwFull").textContent = t("fullscreen");
  root.querySelector("#mwPng").textContent = t("exportPng");
  root.querySelector("#mwJson").textContent = t("exportJson");
  root.querySelector("#mwImport").textContent = t("importJson");
  root.querySelector("#mwInsert").textContent = t("insertBoard");
  root.querySelector("#mwBack").textContent = t("back");
  const graphBtn = root.querySelector("#mwGraph");
  if (graphBtn) graphBtn.textContent = t("graph");
  const sciBtn = root.querySelector("#mwSci");
  if (sciBtn) sciBtn.textContent = t("sci");
  const probBtn = root.querySelector("#mwProb");
  if (probBtn) probBtn.textContent = t("prob");
  const casBtn = root.querySelector("#mwCas");
  if (casBtn) casBtn.textContent = t("cas");
  const spaceBtn = root.querySelector("#mwSpace3");
  if (spaceBtn) spaceBtn.textContent = t("space3");
  root.querySelector("#mwActive").textContent = t("active") + ": " + t(tool);
  root.querySelector("#mwTabTools").textContent = t("tools");
  root.querySelector("#mwTabObjs").textContent = t("objects");
  root.querySelector("#mwTabList").setAttribute("aria-label", t("panelTabs"));
  root.querySelector("#mwResize").setAttribute("aria-label", t("resize"));
  root.querySelector("#mwClosePoly").textContent = t("closePoly");
  root.querySelector("#mwSettingsTitle").textContent = t("settings");
  root.querySelector("#mwSetGridLbl").textContent = t("grid");
  root.querySelector("#mwSetAxesLbl").textContent = t("axes");
  root.querySelector("#mwSetSnapLbl").textContent = t("snap");
  root.querySelector("#mwSetCoordsLbl").textContent = t("coords");
  root.querySelector("#mwSetBoardLbl").textContent = t("board");
  root.querySelector("#mwSetFit").textContent = t("fit");
  root.querySelector("#mwSetReset").textContent = t("reset");
  root.querySelector("#mwSettingsClose").textContent = t("close");
  const s = settings();
  root.querySelector("#mwGrid").setAttribute("aria-pressed", String(!!s.grid));
  root.querySelector("#mwAxes").setAttribute("aria-pressed", String(!!s.axes));
  root.querySelector("#mwSnap").setAttribute("aria-pressed", String(!!s.snap));
  root.querySelector("#mwCoords").setAttribute("aria-pressed", String(!!s.showCoords));
  root.querySelector("#mwBoard").setAttribute("aria-pressed", String(!!s.boardMode));
  root.querySelector("#mwSetGrid").checked = !!s.grid;
  root.querySelector("#mwSetAxes").checked = !!s.axes;
  root.querySelector("#mwSetSnap").checked = !!s.snap;
  root.querySelector("#mwSetCoords").checked = !!s.showCoords;
  root.querySelector("#mwSetBoard").checked = !!s.boardMode;
  root.dataset.board = s.boardMode ? "1" : "0";
  renderTools();
  renderObjects();
  hint();
}

function renderTools() {
  const box = root.querySelector("#mwTools");
  box.innerHTML = "";
  const addBtn = (id, key) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mw-tool";
    b.dataset.tool = id;
    b.setAttribute("aria-pressed", String(tool === id));
    b.innerHTML = `${ICONS[id] || ICONS.point}<span>${t(key)}</span>`;
    b.setAttribute("aria-label", t(key));
    b.onclick = () => setTool(id);
    box.appendChild(b);
  };
  TOOLS.forEach(([id, key]) => addBtn(id, key));
  const c = document.createElement("details");
  c.className = "mw-cat";
  c.open = true;
  c.innerHTML = `<summary>${t("construct")}</summary>`;
  box.appendChild(c);
  CONSTRUCT.forEach(([id, key]) => {
    addBtn(id, key);
    c.appendChild(box.lastChild);
  });
  const m = document.createElement("details");
  m.className = "mw-cat";
  m.open = true;
  m.innerHTML = `<summary>${t("measure")}</summary>`;
  box.appendChild(m);
  MEASURE.forEach(([id, key]) => {
    addBtn(id, key);
    m.appendChild(box.lastChild);
  });
  const tr = document.createElement("details");
  tr.className = "mw-cat";
  tr.open = true;
  tr.innerHTML = `<summary>${t("transform")}</summary>`;
  box.appendChild(tr);
  TRANSFORM.forEach(([id, key]) => {
    addBtn(id, key);
    tr.appendChild(box.lastChild);
  });
}

function measureText(obj, ev) {
  if (!ev || ev.status !== "valid") return t("invalid") + (ev && ev.reason ? " · " + ev.reason : "");
  const v = ev.value;
  if (v.type === "point") return `(${fmt(v.x)}; ${fmt(v.y)})`;
  if (v.type === "circle") return "r = " + fmt(v.r);
  if (v.type === "polygon") return t("area") + " " + fmt(v.area);
  if (v.type === "measure") return fmt(v.value) + (v.kind === "angle" ? "°" : "");
  if (v.A && v.B) return fmt(dist(v.A, v.B));
  return obj.definition.op;
}

function renderObjects() {
  const box = root.querySelector("#mwObjects");
  box.innerHTML = "";
  const doc = kernel.peekDocument();
  for (const obj of doc.objects) {
    const ev = kernel.getEval(obj.id);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mw-obj";
    b.setAttribute("aria-current", String(obj.id === selected));
    const free = obj.definition.op === "freePoint" || obj.definition.op === "pointOn";
    const def = kernel.definitionText(obj.id);
    b.innerHTML = `<span><strong>${obj.label}</strong><small>${free ? t("free") : t("dep")} · ${def} · ${measureText(obj, ev)}</small></span>`;
    b.onclick = () => { selected = obj.id; renderObjects(); renderInspect(); draw(); };
    box.appendChild(b);
  }
  renderInspect();
}

function renderInspect() {
  const box = root.querySelector("#mwInspect");
  const obj = selected && kernel.byId(selected);
  if (!obj) { box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = `
    <label>${t("name")}<input id="mwName" value="${obj.label}"></label>
    <label>${t("color")}<input id="mwColor" type="color" value="${obj.style.color}"></label>
    <label>${t("width")}<input id="mwWidth" type="number" min="1" max="8" value="${obj.style.width}"></label>
    <label>${t("opacity")}<input id="mwOpacity" type="range" min="0.1" max="1" step="0.05" value="${obj.style.opacity}"></label>
    <label><input id="mwLabelVis" type="checkbox" ${obj.style.labelVisible ? "checked" : ""}> ${t("label")}</label>
    <button type="button" id="mwHide">${t("hide")}</button>
    <button type="button" id="mwLock">${t("lock")}</button>
    <button type="button" id="mwDel">${t("del")}</button>
    <button type="button" id="mwCoord">${t("coordAsk")}</button>
  `;
  box.querySelector("#mwName").onchange = (e) => { kernel.setStyle(obj.id, { label: e.target.value.trim() }); persist(); refreshChrome(); draw(); };
  box.querySelector("#mwColor").onchange = (e) => { kernel.setStyle(obj.id, { color: e.target.value }); persist(); draw(); };
  box.querySelector("#mwWidth").onchange = (e) => { kernel.setStyle(obj.id, { width: Number(e.target.value) || 2 }); persist(); draw(); };
  box.querySelector("#mwOpacity").onchange = (e) => { kernel.setStyle(obj.id, { opacity: Number(e.target.value) }); persist(); draw(); };
  box.querySelector("#mwLabelVis").onchange = (e) => { kernel.setStyle(obj.id, { labelVisible: e.target.checked }); persist(); draw(); };
  box.querySelector("#mwHide").onclick = () => { kernel.setStyle(obj.id, { hidden: !obj.style.hidden }); persist(); refreshChrome(); draw(); };
  box.querySelector("#mwLock").onclick = () => { kernel.setStyle(obj.id, { locked: !obj.style.locked }); persist(); refreshChrome(); };
  box.querySelector("#mwDel").onclick = () => deleteSelected();
  box.querySelector("#mwCoord").onclick = () => {
    if (obj.kind !== "point") return;
    const ev = kernel.getEval(obj.id);
    const cur = ev && ev.status === "valid" ? `${ev.value.x},${ev.value.y}` : "0,0";
    const raw = prompt(t("coordAsk"), cur);
    if (!raw) return;
    const parts = raw.replace(";", ",").split(",").map((x) => Number(String(x).trim().replace(",", ".")));
    if (parts.length < 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) return;
    kernel.moveFreePoint(obj.id, parts[0], parts[1]);
    persist(); refreshChrome(); draw();
  };
}

function setTool(id) {
  cancelDraft(false);
  tool = id;
  pending = [];
  preview = null;
  refreshChrome();
  draw();
}

function cancelDraft(toastCancel) {
  if (polyDraft.length) {
    const keep = new Set(kernel.getDocument().objects.filter((o) => !polyDraft.includes(o.id) || o.definition.op !== "freePoint").map((o) => o.id));
    // rollback only points created during this draft that were free and unused before
  }
  if (draftCreated.length) {
    kernel.transact(() => {
      for (const id of draftCreated.slice().reverse()) kernel.deleteCascade(id);
      return { ok: true };
    });
  }
  polyDraft = [];
  pending = [];
  preview = null;
  draftCreated = [];
  root.querySelector("#mwClosePoly").hidden = true;
  if (toastCancel) root.querySelector("#mwHint").textContent = t("cancel");
}

let draftCreated = [];

function noteCreated(id, existed) {
  if (!existed) draftCreated.push(id);
}

function closePolygon() {
  if (polyDraft.length < 3) return;
  const ids = polyDraft.slice();
  const res = kernel.transact(() => {
    const poly = kernel.addPolygon(ids);
    if (!poly.ok) return poly;
    kernel.addArea(poly.id);
    kernel.addPerimeter(poly.id);
    return poly;
  });
  polyDraft = [];
  draftCreated = [];
  root.querySelector("#mwClosePoly").hidden = true;
  if (res && res.id) selected = res.id;
  persist(); refreshChrome(); draw();
}

function onWorldTap(world, screen) {
  const hit = pick(world);
  if (tool === "move") {
    selected = hit ? hit.id : null;
    refreshChrome(); draw();
    return;
  }
  if (tool === "point") {
    if (hit && hit.kind === "point") { selected = hit.id; refreshChrome(); draw(); return; }
    const p = snapWorld(world);
    const created = kernel.addFreePoint(p.x, p.y);
    if (created.ok) selected = created.id;
    persist(); refreshChrome(); draw();
    return;
  }
  if (tool === "pointOn") {
    if (!hit) return;
    const ev = kernel.getEval(hit.id);
    if (!ev || ev.status !== "valid") return;
    let tpar = 0.5;
    if (ev.value.type === "segment" || ev.value.type === "line" || ev.value.type === "ray") {
      tpar = projectParam(world, ev.value.A, ev.value.B);
      if (ev.value.type === "segment") tpar = clamp(tpar, 0, 1);
      if (ev.value.type === "ray") tpar = Math.max(0, tpar);
    } else if (ev.value.type === "circle") {
      tpar = Math.atan2(world.y - ev.value.cy, world.x - ev.value.cx);
    } else return;
    const created = kernel.addPointOn(hit.id, tpar);
    if (created.ok) selected = created.id;
    persist(); refreshChrome(); draw();
    return;
  }
  if (tool === "polygon") {
    if (polyDraft.length >= 3 && hit && hit.id === polyDraft[0]) { closePolygon(); return; }
    const existed = hit && hit.kind === "point";
    const id = ensurePoint(world, existed ? hit : null);
    if (!id) return;
    if (polyDraft.includes(id)) return;
    noteCreated(id, existed);
    polyDraft.push(id);
    root.querySelector("#mwClosePoly").hidden = polyDraft.length < 3;
    persist(); refreshChrome(); draw();
    return;
  }
  if (["segment", "line", "ray", "vector", "circle", "midpoint", "distance", "bisector"].includes(tool)) {
    const existed = hit && hit.kind === "point";
    const id = ensurePoint(world, existed ? hit : null);
    if (!id) return;
    pending.push(id);
    if (pending.length === 2) {
      const [a, b] = pending;
      kernel.transact(() => {
        let made = null;
        if (tool === "segment") made = kernel.addSegment(a, b);
        if (tool === "line") made = kernel.addLine(a, b);
        if (tool === "ray") made = kernel.addRay(a, b);
        if (tool === "vector") made = kernel.addVector(a, b);
        if (tool === "circle") made = kernel.addCircleCP(a, b);
        if (tool === "midpoint") made = kernel.addMidpoint(a, b);
        if (tool === "distance") made = kernel.addDistance(a, b);
        if (tool === "bisector") made = kernel.addPerpBisector(a, b);
        return made || { ok: false };
      });
      pending = [];
    }
    persist(); refreshChrome(); draw();
    return;
  }
  if (tool === "circleR") {
    const existed = hit && hit.kind === "point";
    const id = ensurePoint(world, existed ? hit : null);
    if (!id) return;
    const raw = prompt(t("radiusAsk"), "3");
    const r = Number(String(raw || "").replace(",", "."));
    kernel.addCircleCR(id, r);
    persist(); refreshChrome(); draw();
    return;
  }
  if (tool === "parallel" || tool === "perp") {
    if (!pending.length) {
      if (hit && hit.kind === "point") pending.push(hit.id);
      return;
    }
    if (hit && (hit.kind === "line" || hit.kind === "segment" || hit.kind === "ray")) {
      const p = pending[0];
      kernel.transact(() => (tool === "parallel" ? kernel.addParallel(p, hit.id) : kernel.addPerpendicular(p, hit.id)));
      pending = [];
      persist(); refreshChrome(); draw();
    }
    return;
  }
  if (tool === "intersect") {
    if (hit && ["line", "segment", "ray", "circle"].includes(hit.kind)) {
      pending.push(hit.id);
      if (pending.length === 2) {
        const a = kernel.byId(pending[0]);
        const b = kernel.byId(pending[1]);
        const aLine = a && ["line", "segment", "ray"].includes(a.kind);
        const bLine = b && ["line", "segment", "ray"].includes(b.kind);
        const aCirc = a && a.kind === "circle";
        const bCirc = b && b.kind === "circle";
        if (aLine && bLine) kernel.addIntersect(pending[0], pending[1]);
        else if (aLine && bCirc) kernel.addIntersectLC(pending[0], pending[1]);
        else if (aCirc && bLine) kernel.addIntersectLC(pending[1], pending[0]);
        else if (aCirc && bCirc) kernel.addIntersectCC(pending[0], pending[1]);
        pending = [];
      }
      persist(); refreshChrome(); draw();
    }
    return;
  }
  if (tool === "angleBisector") {
    const existed = hit && hit.kind === "point";
    const id = ensurePoint(world, existed ? hit : null);
    if (!id) return;
    pending.push(id);
    if (pending.length === 3) {
      kernel.addAngleBisector(pending[0], pending[1], pending[2]);
      pending = [];
    }
    persist(); refreshChrome(); draw();
    return;
  }
  if (tool === "reflect") {
    if (!pending.length) {
      if (hit && (hit.kind === "point" || hit.kind === "polygon")) pending.push(hit.id);
      persist(); refreshChrome(); draw();
      return;
    }
    if (hit && (hit.kind === "point" || ["line", "segment", "ray"].includes(hit.kind))) {
      const src = kernel.byId(pending[0]);
      if (src && src.kind === "point" && hit.kind === "point") kernel.addReflectPointPoint(src.id, hit.id);
      else if (src && src.kind === "point") kernel.addReflectPointLine(src.id, hit.id);
      else if (src && src.kind === "polygon" && hit.kind === "point") kernel.addReflectPolygonPoint(src.id, hit.id);
      else if (src && src.kind === "polygon") kernel.addReflectPolygonLine(src.id, hit.id);
      pending = [];
    }
    persist(); refreshChrome(); draw();
    return;
  }
  if (tool === "translate") {
    if (!pending.length) {
      if (hit && (hit.kind === "point" || hit.kind === "polygon")) pending.push(hit.id);
      persist(); refreshChrome(); draw();
      return;
    }
    const existed = hit && hit.kind === "point";
    const id = ensurePoint(world, existed ? hit : null);
    if (!id) return;
    pending.push(id);
    if (pending.length === 3) {
      const src = kernel.byId(pending[0]);
      if (src && src.kind === "point") kernel.addTranslatePoint(src.id, pending[1], pending[2]);
      else if (src && src.kind === "polygon") kernel.addTranslatePolygon(src.id, pending[1], pending[2]);
      pending = [];
    }
    persist(); refreshChrome(); draw();
    return;
  }
  if (tool === "rotate") {
    if (!pending.length) {
      if (hit && (hit.kind === "point" || hit.kind === "polygon")) pending.push(hit.id);
      persist(); refreshChrome(); draw();
      return;
    }
    const existed = hit && hit.kind === "point";
    const id = ensurePoint(world, existed ? hit : null);
    if (!id) return;
    const raw = prompt(t("angleAsk"), "90");
    const deg = Number(String(raw || "").replace(",", "."));
    const src = kernel.byId(pending[0]);
    if (Number.isFinite(deg) && src && src.kind === "point") kernel.addRotatePoint(src.id, id, deg);
    else if (Number.isFinite(deg) && src && src.kind === "polygon") kernel.addRotatePolygon(src.id, id, deg);
    pending = [];
    persist(); refreshChrome(); draw();
    return;
  }
  if (tool === "angle") {
    const existed = hit && hit.kind === "point";
    const id = ensurePoint(world, existed ? hit : null);
    if (!id) return;
    pending.push(id);
    if (pending.length === 3) {
      kernel.addAngle(pending[0], pending[1], pending[2]);
      pending = [];
    }
    persist(); refreshChrome(); draw();
    return;
  }
  if (tool === "radius" && hit && hit.kind === "circle") {
    kernel.addRadius(hit.id); persist(); refreshChrome(); draw(); return;
  }
  if ((tool === "area" || tool === "peri") && hit && (hit.kind === "polygon" || hit.kind === "circle")) {
    if (tool === "area") kernel.addArea(hit.id); else kernel.addPerimeter(hit.id);
    persist(); refreshChrome(); draw();
  }
  void screen;
}

function deleteSelected() {
  if (!selected) return;
  const previewDel = kernel.previewDelete(selected);
  const msg = t("confirmDel") + "\n" + previewDel.map((o) => o.label).join(", ");
  if (!confirm(msg)) return;
  kernel.deleteCascade(selected);
  selected = null;
  persist(); refreshChrome(); draw();
}

function openWorkshop() {
  if (window.NumioSci && typeof window.NumioSci.close === "function") window.NumioSci.close();
  if (window.NumioProb && typeof window.NumioProb.close === "function") window.NumioProb.close();
  if (window.NumioCas && typeof window.NumioCas.close === "function") window.NumioCas.close();
  if (window.NumioSpace3 && typeof window.NumioSpace3.close === "function") window.NumioSpace3.close();
  root.hidden = false;
  if (window.innerWidth <= 700) root.querySelector("#mwPanel").dataset.collapsed = "1";
  refreshChrome();
  resize();
  canvas.focus();
}

let painting = false;
kernel.subscribe(() => {
  if (painting || root.hidden) return;
  painting = true;
  try {
    draw();
    if (!drag) renderObjects();
  } finally {
    painting = false;
  }
});
function closeWorkshop() {
  persist();
  closeSettings();
  setMoreOpen(false);
  root.hidden = true;
}

function compactHeader() {
  return window.innerWidth <= 700 || (window.innerWidth <= 800 && window.innerHeight <= 560);
}

function setMoreOpen(open) {
  const top = root.querySelector(".mw-top");
  const more = root.querySelector("#mwMore");
  const menu = root.querySelector("#mwMoreMenu");
  const on = !!open && compactHeader();
  top.dataset.more = on ? "1" : "0";
  more.setAttribute("aria-expanded", String(on));
  if (compactHeader()) menu.hidden = !on;
  else menu.hidden = false;
}

function closeSettings() {
  const panel = root.querySelector("#mwSettingsPanel");
  if (panel.hidden) return;
  panel.hidden = true;
  root.querySelector("#mwSettings").setAttribute("aria-expanded", "false");
}

function openSettings() {
  setMoreOpen(false);
  const panel = root.querySelector("#mwSettingsPanel");
  panel.hidden = false;
  root.querySelector("#mwSettings").setAttribute("aria-expanded", "true");
  refreshChrome();
  root.querySelector("#mwSetGrid").focus();
}

function applySetting(patch) {
  kernel.setSettings(patch);
  persist();
  refreshChrome();
  draw();
}

root.querySelector("#mwBack").onclick = closeWorkshop;
root.querySelector("#mwGraph").onclick = () => {
  persist();
  closeWorkshop();
  if (window.NumioGraph && typeof window.NumioGraph.open === "function") window.NumioGraph.open();
};
root.querySelector("#mwSci").onclick = () => {
  persist();
  closeWorkshop();
  if (window.NumioSci && typeof window.NumioSci.open === "function") window.NumioSci.open();
};
root.querySelector("#mwProb").onclick = () => {
  persist();
  closeWorkshop();
  if (window.NumioProb && typeof window.NumioProb.open === "function") window.NumioProb.open();
};
root.querySelector("#mwCas").onclick = () => {
  persist();
  closeWorkshop();
  if (window.NumioCas && typeof window.NumioCas.open === "function") window.NumioCas.open();
};
root.querySelector("#mwSpace3").onclick = () => {
  persist();
  closeWorkshop();
  if (window.NumioSpace3 && typeof window.NumioSpace3.open === "function") window.NumioSpace3.open();
};
root.querySelector("#mwSettings").onclick = () => {
  if (root.querySelector("#mwSettingsPanel").hidden) openSettings();
  else {
    closeSettings();
    root.querySelector("#mwSettings").focus();
  }
};
root.querySelector("#mwSettingsClose").onclick = () => {
  closeSettings();
  root.querySelector("#mwSettings").focus();
};
root.querySelector("#mwSettingsPanel").addEventListener("click", (e) => {
  if (e.target.id === "mwSettingsPanel") {
    closeSettings();
    root.querySelector("#mwSettings").focus();
  }
});
root.querySelector("#mwMore").onclick = () => {
  const open = root.querySelector(".mw-top").dataset.more !== "1";
  setMoreOpen(open);
};
root.querySelector("#mwSetGrid").onchange = (e) => applySetting({ grid: e.target.checked });
root.querySelector("#mwSetAxes").onchange = (e) => applySetting({ axes: e.target.checked });
root.querySelector("#mwSetSnap").onchange = (e) => applySetting({ snap: e.target.checked });
root.querySelector("#mwSetCoords").onchange = (e) => applySetting({ showCoords: e.target.checked });
root.querySelector("#mwSetBoard").onchange = (e) => applySetting({ boardMode: e.target.checked });
root.querySelector("#mwSetFit").onclick = () => root.querySelector("#mwFit").click();
root.querySelector("#mwSetReset").onclick = () => root.querySelector("#mwReset").click();
setMoreOpen(false);
root.querySelector("#mwUndo").onclick = () => { kernel.undo(); persist(); refreshChrome(); draw(); };
root.querySelector("#mwRedo").onclick = () => { kernel.redo(); persist(); refreshChrome(); draw(); };
root.querySelector("#mwGrid").onclick = () => { kernel.setSettings({ grid: !settings().grid }); persist(); refreshChrome(); draw(); };
root.querySelector("#mwAxes").onclick = () => { kernel.setSettings({ axes: !settings().axes }); persist(); refreshChrome(); draw(); };
root.querySelector("#mwSnap").onclick = () => { kernel.setSettings({ snap: !settings().snap }); persist(); refreshChrome(); draw(); };
root.querySelector("#mwCoords").onclick = () => { kernel.setSettings({ showCoords: !settings().showCoords }); persist(); refreshChrome(); draw(); };
root.querySelector("#mwBoard").onclick = () => { kernel.setSettings({ boardMode: !settings().boardMode }); persist(); refreshChrome(); };
root.querySelector("#mwFull").onclick = () => {
  if (!document.fullscreenElement) root.requestFullscreen?.();
  else document.exitFullscreen?.();
};
root.querySelector("#mwPng").onclick = () => {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "numio-geometri.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }, "image/png");
};
root.querySelector("#mwJson").onclick = () => {
  const blob = new Blob([JSON.stringify(kernel.serialize(), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "numio-geometri.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
};
root.querySelector("#mwImport").onclick = () => root.querySelector("#mwImportFile").click();
root.querySelector("#mwImportFile").onchange = async (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    const raw = JSON.parse(await file.text());
    if (!api.loadDocument(raw)) {
      root.querySelector("#mwHint").textContent = t("importFail");
      return;
    }
    persist();
    refreshChrome();
    draw();
  } catch (err) {
    root.querySelector("#mwHint").textContent = t("importFail");
  }
};
root.querySelector("#mwInsert").onclick = () => {
  const prev = { ...view };
  const pts = [];
  for (const o of kernel.peekDocument().objects) {
    const ev = kernel.getEval(o.id);
    if (ev && ev.status === "valid" && ev.value.type === "point") pts.push(ev.value);
  }
  if (pts.length) view = fitPoints(pts, canvas.clientWidth, canvas.clientHeight, 36);
  draw();
  const src = canvas.toDataURL("image/png");
  view = prev;
  draw();
  const doc = kernel.serialize();
  doc.viewState = { ...prev };
  if (typeof window.NumioMathInsert === "function") {
    const ok = window.NumioMathInsert(src, doc);
    if (ok) {
      persist();
      closeWorkshop();
      return;
    }
  }
  persist();
};
(() => {
  const handle = root.querySelector("#mwResize");
  let startX = 0, startW = 320;
  handle.addEventListener("pointerdown", (e) => {
    startX = e.clientX;
    startW = root.querySelector("#mwPanel").getBoundingClientRect().width;
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener("pointermove", (e) => {
    if (!handle.hasPointerCapture(e.pointerId)) return;
    const w = Math.max(240, Math.min(480, startW + (e.clientX - startX)));
    root.style.setProperty("--mw-panel", w + "px");
    handle.setAttribute("aria-valuenow", String(Math.round(w)));
    resize();
  });
  handle.addEventListener("keydown", (e) => {
    const cur = Number(handle.getAttribute("aria-valuenow")) || 320;
    let next = cur;
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = cur - 16;
    else if (e.key === "ArrowRight" || e.key === "ArrowUp") next = cur + 16;
    else if (e.key === "Home") next = 240;
    else if (e.key === "End") next = 480;
    else return;
    e.preventDefault();
    next = Math.max(240, Math.min(480, next));
    root.style.setProperty("--mw-panel", next + "px");
    handle.setAttribute("aria-valuenow", String(next));
    resize();
  });
})();
document.getElementById("lang")?.addEventListener("change", () => refreshChrome());
root.querySelector("#mwZin").onclick = () => { view = zoomAt(view, { x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 }, 1.2); persist(); draw(); };
root.querySelector("#mwZout").onclick = () => { view = zoomAt(view, { x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 }, 1 / 1.2); persist(); draw(); };
root.querySelector("#mwReset").onclick = () => { view = createViewport({ x: canvas.clientWidth / 2, y: canvas.clientHeight / 2, k: 48 }); persist(); draw(); };
root.querySelector("#mwFit").onclick = () => {
  const pts = [];
  for (const o of kernel.peekDocument().objects) {
    const ev = kernel.getEval(o.id);
    if (ev && ev.status === "valid" && ev.value.type === "point") pts.push(ev.value);
  }
  view = fitPoints(pts, canvas.clientWidth, canvas.clientHeight);
  persist(); draw();
};
function selectWorkshopTab(which) {
  const tools = which === "tools";
  root.querySelector("#mwTools").hidden = !tools;
  root.querySelector("#mwObjects").hidden = tools;
  root.querySelector("#mwTabTools").setAttribute("aria-selected", tools ? "true" : "false");
  root.querySelector("#mwTabObjs").setAttribute("aria-selected", tools ? "false" : "true");
  root.querySelector("#mwTabTools").tabIndex = tools ? 0 : -1;
  root.querySelector("#mwTabObjs").tabIndex = tools ? -1 : 0;
}
root.querySelector("#mwTabTools").onclick = () => selectWorkshopTab("tools");
root.querySelector("#mwTabObjs").onclick = () => selectWorkshopTab("objects");
root.querySelector("#mwTabList").addEventListener("keydown", (e) => {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") return;
  e.preventDefault();
  const next = e.key === "ArrowLeft" || e.key === "Home" ? "tools" : "objects";
  selectWorkshopTab(next);
  root.querySelector(next === "tools" ? "#mwTabTools" : "#mwTabObjs").focus();
});
root.querySelector("#mwClosePoly").onclick = closePolygon;
root.querySelector("#mwPanel").addEventListener("click", (e) => {
  if (window.innerWidth <= 700 && e.target.closest(".mw-tabs")) {
    root.querySelector("#mwPanel").dataset.collapsed = root.querySelector("#mwPanel").dataset.collapsed === "1" ? "0" : "1";
  }
});

canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const pts = [...pointers.values()];
    pinch = { d: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), cx: (pts[0].x + pts[1].x) / 2, cy: (pts[0].y + pts[1].y) / 2 };
    drag = null;
    return;
  }
  const rect = canvas.getBoundingClientRect();
  const screen = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  const world = toWorld(view, screen);
  const hit = pick(world);
  if (tool === "move" && hit && hit.kind !== "point" && hit.kind !== "measure") {
    selected = hit.id;
    const plan = kernel.canTranslate(hit.id);
    if (plan.ok) drag = { kind: "figure", id: hit.id, x: world.x, y: world.y, moved: false };
    else {
      root.querySelector("#mwHint").textContent = t("locked");
      refreshChrome();
      draw();
    }
    return;
  }
  if (tool === "move" && hit && hit.kind === "point") {
    const ev = kernel.getEval(hit.id);
    if (hit.definition.op !== "freePoint" && hit.definition.op !== "pointOn") {
      root.querySelector("#mwHint").textContent = t("locked");
      selected = hit.id;
      refreshChrome(); draw();
      return;
    }
    drag = { kind: "point", id: hit.id, moved: false };
    selected = hit.id;
    return;
  }
  if (tool === "move") drag = { kind: "pan", x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
  else drag = { kind: "tap", x: e.clientX, y: e.clientY, world, screen, moved: false };
});

canvas.addEventListener("pointermove", (e) => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size === 2) {
    const pts = [...pointers.values()];
    const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    const cx = (pts[0].x + pts[1].x) / 2, cy = (pts[0].y + pts[1].y) / 2;
    const rect = canvas.getBoundingClientRect();
    if (pinch.d > 0) view = zoomAt(view, { x: cx - rect.left, y: cy - rect.top }, d / pinch.d);
    view = pan(view, cx - pinch.cx, cy - pinch.cy);
    pinch = { d, cx, cy };
    draw();
    return;
  }
  const rect = canvas.getBoundingClientRect();
  const screen = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  const world = toWorld(view, screen);
  if (drag && drag.kind === "point") {
    drag.moved = true;
    const p = snapWorld(world);
    kernel.moveFreePoint(drag.id, p.x, p.y, { record: !drag.recorded });
    drag.recorded = true;
    return;
  }
  if (drag && drag.kind === "figure") {
    const dx = world.x - drag.x, dy = world.y - drag.y;
    if (Math.hypot(dx, dy) > 0) {
      drag.moved = true;
      const moved = kernel.translateObject(drag.id, dx, dy, { record: !drag.recorded });
      if (!moved.ok) return;
      drag.recorded = true;
      drag.x = world.x; drag.y = world.y;
    }
    return;
  }
  if (drag && drag.kind === "pan") {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 3) drag.moved = true;
    if (drag.moved) {
      view = pan(view, dx, dy);
      drag.x = e.clientX; drag.y = e.clientY;
      draw();
    }
    return;
  }
  if (pending.length === 1 && ["segment", "line", "ray", "vector", "circle"].includes(tool)) {
    const ev = kernel.getEval(pending[0]);
    if (ev && ev.status === "valid") preview = { a: toScreen(view, ev.value), b: screen };
    draw();
  }
  if (polyDraft.length) {
    const ev = kernel.getEval(polyDraft[polyDraft.length - 1]);
    if (ev && ev.status === "valid") preview = { a: toScreen(view, ev.value), b: screen };
    draw();
  }
});

function endPointer(e) {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  if (drag && drag.kind === "tap" && !drag.moved) onWorldTap(drag.world, drag.screen);
  if (drag && drag.kind === "pan" && !drag.moved) {
    const rect = canvas.getBoundingClientRect();
    onWorldTap(toWorld(view, { x: drag.sx - rect.left, y: drag.sy - rect.top }));
  }
  if (drag && (drag.kind === "point" || drag.kind === "figure")) persist();
  drag = null;
  preview = null;
  refreshChrome();
  draw();
}
canvas.addEventListener("pointerup", endPointer);
canvas.addEventListener("pointercancel", (e) => {
  pointers.delete(e.pointerId);
  pinch = null;
  if (drag && drag.kind === "point") kernel.undo();
  drag = null;
  preview = null;
  draw();
});

canvas.addEventListener("wheel", (e) => {
  if (root.hidden) return;
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  view = zoomAt(view, { x: e.clientX - rect.left, y: e.clientY - rect.top }, e.deltaY < 0 ? 1.08 : 1 / 1.08);
  persist();
  draw();
}, { passive: false });

root.addEventListener("keydown", (e) => {
  if (root.hidden) return;
  if (e.key === "Escape") {
    if (!root.querySelector("#mwSettingsPanel").hidden) {
      closeSettings();
      root.querySelector("#mwSettings").focus();
      return;
    }
    if (root.querySelector(".mw-top").dataset.more === "1") {
      setMoreOpen(false);
      root.querySelector("#mwMore").focus();
      return;
    }
    cancelDraft(true);
    draw();
    return;
  }
  if (e.key === "Delete") deleteSelected();
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); kernel.undo(); persist(); refreshChrome(); draw(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); kernel.redo(); persist(); refreshChrome(); draw(); }
  if (e.key === "Enter" && tool === "polygon") closePolygon();
});

window.addEventListener("resize", () => {
  if (root.hidden) return;
  setMoreOpen(root.querySelector(".mw-top").dataset.more === "1");
  resize();
});

const api = {
  open: openWorkshop,
  close: closeWorkshop,
  kernel,
  getDocument: () => kernel.serialize(),
  loadDocument(doc) {
    if (!doc) return false;
    const v = validateDocument(doc);
    if (!v.ok) return false;
    const loaded = kernel.load(doc);
    if (!loaded || !loaded.ok) return false;
    view = createViewport(doc.viewState || {});
    persist();
    if (!root.hidden) { refreshChrome(); draw(); }
    return true;
  },
  persist,
  resetDocument() {
    const empty = emptyDocument("math-" + instanceId, { instanceId, boardId: "board-local" });
    const loaded = kernel.load(empty);
    if (!loaded || !loaded.ok) return false;
    view = createViewport(empty.viewState || {});
    persist();
    if (!root.hidden) { refreshChrome(); draw(); }
    return true;
  },
  isOpen: () => !root.hidden,
};
window.NumioMath = api;

function wrapHost() {
  if (!window.MT) return;
  const prevGet = window.MT.getState.bind(window.MT);
  const prevOpen = window.MT.open.bind(window.MT);
  const prevEmpty = window.MT.isEmpty.bind(window.MT);
  window.MT.getState = () => {
    const d = JSON.parse(prevGet());
    d.mathDoc = kernel.serialize();
    d.mathDoc.viewState = { ...view };
    return JSON.stringify(d);
  };
  window.MT.open = (json) => {
    let raw = null;
    try { raw = JSON.parse(json); } catch (e) { return false; }
    if (raw && raw.mathDoc) {
      const v = validateDocument(raw.mathDoc);
      if (!v.ok) return false;
    }
    const beforeBoard = prevGet();
    const beforeMath = kernel.serialize();
    const beforeView = { ...view };
    const restore = () => {
      prevOpen(beforeBoard);
      kernel.load(beforeMath);
      view = createViewport(beforeView);
      persist();
      if (!root.hidden) { refreshChrome(); draw(); }
    };
    const ok = prevOpen(json);
    if (!ok) {
      restore();
      return false;
    }
    if (raw && raw.mathDoc) {
      if (!api.loadDocument(raw.mathDoc)) {
        restore();
        return false;
      }
    } else {
      api.resetDocument();
    }
    return true;
  };
  window.MT.isEmpty = () => prevEmpty() && kernel.getDocument().objects.length === 0;
}

wrapHost();

const btn = document.getElementById("mathWorkshopBtn");
if (btn) btn.onclick = openWorkshop;

if (new URLSearchParams(location.search).get("workshop") === "geometry") openWorkshop();

refreshChrome();
