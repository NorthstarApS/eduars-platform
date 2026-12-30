import { createKernel, emptyDocument, validateDocument } from "./kernel.js";
import {
  DECLARED_PLANES,
  dist3,
  dragOnAxis,
  dragOnPlane,
  formatMeasure,
  formatPoint3,
  offsetPlane,
  planeUV,
  rayPlaneIntersect,
} from "./space3.js";
import { createSpace3Renderer, detectWebGL } from "./space3-renderer.js";
import {
  SURFACE_DEFAULT_RES,
  SURFACE_MAX_RES,
  buildSurfaceMeshAsync,
  parseSurfaceSource,
} from "./surface3.js";

const STR = {
  da: {
    title: "Matematikværksted · 3D",
    back: "Tilbage til tavlen",
    geometry: "Geometri",
    graph: "Graftegning",
    sci: "Videnskabelig",
    prob: "Sandsynlighed",
    cas: "CAS",
    undo: "Fortryd",
    redo: "Gentag",
    more: "Flere",
    save: "Gem JSON",
    load: "Åbn JSON",
    insert: "Indsæt på tavlen",
    inserted: "3D-figuren er lagt på tavlen.",
    fit: "Tilpas",
    reset: "Nulstil kamera",
    front: "Forfra",
    top: "Oppefra",
    side: "Fra siden",
    objects: "Objekter",
    measures: "Mål",
    point: "Punkt",
    line: "Linje",
    segment: "Linjestykke",
    vector: "Vektor",
    midpoint: "Midtpunkt",
    distance: "Afstand",
    plane3: "Plan gennem 3 punkter",
    planeN: "Plan normal + punkt",
    cube: "Terning",
    box: "Kasse",
    sphere: "Kugle",
    cylinder: "Cylinder",
    cone: "Kegle",
    pyramid: "Pyramide",
    surface: "Flade",
    curve: "Kurve",
    sample: "z(x,y)",
    cut: "Plansnit",
    cancel: "Annuller",
    resolution: "Opløsning",
    opacity: "Uigennemsigtighed",
    generating: "Fladen beregnes…",
    cancelled: "Beregningen blev annulleret. Den forrige flade er uændret.",
    stale: "En forældet flade blev kasseret.",
    add: "Tilføj",
    height: "Højde",
    plane: "Plan",
    axis: "Akse",
    hint: "Træk kun i det valgte plan eller langs aksen. 3D indlæses kun i klienten.",
    fallback: "WebGL er ikke tilgængelig. Objektlisten og målene virker stadig.",
    empty: "Ingen objekter endnu.",
    saved: "Dokumentet er gemt.",
    loaded: "Dokumentet er indlæst.",
    collinear: "Punkterne ligger på linje. Planet er udefineret.",
    pick: "Klik i planet for at sætte et punkt.",
    drag: "Træk et punkt i det valgte plan.",
  },
  de: {
    title: "Mathematikwerkstatt · 3D",
    back: "Zurück zur Tafel",
    geometry: "Geometrie",
    graph: "Grafik",
    sci: "Wissenschaftlich",
    prob: "Wahrscheinlichkeit",
    cas: "CAS",
    undo: "Rückgängig",
    redo: "Wiederholen",
    more: "Mehr",
    save: "JSON speichern",
    load: "JSON öffnen",
    insert: "Auf die Tafel legen",
    inserted: "Die 3D-Figur liegt auf der Tafel.",
    fit: "Einpassen",
    reset: "Kamera zurücksetzen",
    front: "Vorne",
    top: "Oben",
    side: "Seite",
    objects: "Objekte",
    measures: "Maße",
    point: "Punkt",
    line: "Gerade",
    segment: "Strecke",
    vector: "Vektor",
    midpoint: "Mittelpunkt",
    distance: "Abstand",
    plane3: "Ebene durch 3 Punkte",
    planeN: "Ebene Normale + Punkt",
    cube: "Würfel",
    box: "Quader",
    sphere: "Kugel",
    cylinder: "Zylinder",
    cone: "Kegel",
    pyramid: "Pyramide",
    surface: "Fläche",
    curve: "Kurve",
    sample: "z(x,y)",
    cut: "Ebenenschnitt",
    cancel: "Abbrechen",
    resolution: "Auflösung",
    opacity: "Deckkraft",
    generating: "Fläche wird berechnet…",
    cancelled: "Die Berechnung wurde abgebrochen. Die vorherige Fläche bleibt.",
    stale: "Eine veraltete Fläche wurde verworfen.",
    add: "Hinzufügen",
    height: "Höhe",
    plane: "Ebene",
    axis: "Achse",
    hint: "Ziehen nur in der gewählten Ebene oder entlang der Achse. 3D wird nur im Client geladen.",
    fallback: "WebGL ist nicht verfügbar. Objektliste und Maße bleiben nutzbar.",
    empty: "Noch keine Objekte.",
    saved: "Dokument gespeichert.",
    loaded: "Dokument geladen.",
    collinear: "Die Punkte sind kollinear. Die Ebene ist undefiniert.",
    pick: "In die Ebene klicken, um einen Punkt zu setzen.",
    drag: "Einen Punkt in der gewählten Ebene ziehen.",
  },
  en: {
    title: "Math workshop · 3D",
    back: "Back to board",
    geometry: "Geometry",
    graph: "Graphing",
    sci: "Scientific",
    prob: "Probability",
    cas: "CAS",
    undo: "Undo",
    redo: "Redo",
    more: "More",
    save: "Save JSON",
    load: "Open JSON",
    insert: "Insert on board",
    inserted: "The 3D figure is on the board.",
    fit: "Fit",
    reset: "Reset camera",
    front: "Front",
    top: "Top",
    side: "Side",
    objects: "Objects",
    measures: "Measures",
    point: "Point",
    line: "Line",
    segment: "Segment",
    vector: "Vector",
    midpoint: "Midpoint",
    distance: "Distance",
    plane3: "Plane through 3 points",
    planeN: "Plane normal + point",
    cube: "Cube",
    box: "Box",
    sphere: "Sphere",
    cylinder: "Cylinder",
    cone: "Cone",
    pyramid: "Pyramid",
    surface: "Surface",
    curve: "Curve",
    sample: "z(x,y)",
    cut: "Plane cut",
    cancel: "Cancel",
    resolution: "Resolution",
    opacity: "Opacity",
    generating: "Computing the surface…",
    cancelled: "Generation was cancelled. The previous surface is unchanged.",
    stale: "A stale surface mesh was discarded.",
    add: "Add",
    height: "Height",
    plane: "Plane",
    axis: "Axis",
    hint: "Drag only in the selected plane or along the axis. 3D loads on the client only.",
    fallback: "WebGL is unavailable. The object list and measures still work.",
    empty: "No objects yet.",
    saved: "Document saved.",
    loaded: "Document loaded.",
    collinear: "The points are collinear. The plane is undefined.",
    pick: "Click the plane to place a point.",
    drag: "Drag a point in the selected plane.",
  },
};

function lang() {
  let code = document.documentElement.lang || "da";
  try { code = localStorage.getItem("mathetavle-lang") || code; } catch (e) { /* default */ }
  return STR[code] ? code : "da";
}
function t(key) {
  const packed = "m3." + key;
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
  if (named) return "numio-space3-v1:" + named;
  if (embedded) return null;
  try {
    const existing = sessionStorage.getItem("numio-math-tab");
    if (existing) return "numio-space3-v1:standalone-" + existing;
    const id = Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem("numio-math-tab", id);
    return "numio-space3-v1:standalone-" + id;
  } catch (e) {
    return "numio-space3-v1:standalone";
  }
})();

let pendingView = null;
let holdDocOnOpen = false;

function wrapDoc(kernel) {
  const out = { schema: "numio-space3-v1", mathDoc: kernel.serialize() };
  if (renderer && renderer.ok && typeof renderer.getView === "function") out.view = renderer.getView();
  else if (pendingView) out.view = pendingView;
  return out;
}

function loadKernel() {
  const kernel = createKernel(emptyDocument("space3"));
  if (!persistKey) return kernel;
  try {
    const raw = JSON.parse(localStorage.getItem(persistKey) || "null");
    if (raw && raw.schema === "numio-space3-v1" && raw.mathDoc && validateDocument(raw.mathDoc).ok) {
      kernel.load(raw.mathDoc);
      if (raw.view) pendingView = raw.view;
    }
  } catch (e) { /* fresh */ }
  return kernel;
}

let kernel = loadKernel();
let renderer = null;
let rendererPromise = null;
let selected = null;
let pending = [];
let tool = "orbit";
let dragPoint = null;
let declaredPlaneId = "xy";
let axisMode = "plane";
let meshJob = { gen: 0, cancelled: false };

const root = document.createElement("section");
root.id = "mathSpace3";
root.hidden = true;
root.setAttribute("role", "application");
root.innerHTML = `
  <div class="m3-top">
    <strong id="m3Title"></strong>
    <div class="m3-top-bar">
      <button type="button" id="m3Undo"></button>
      <button type="button" id="m3Redo"></button>
      <button type="button" id="m3More" class="m3-more" aria-expanded="false"></button>
      <button type="button" id="m3Geom"></button>
      <button type="button" id="m3GraphBtn"></button>
      <button type="button" id="m3Sci"></button>
      <button type="button" id="m3Prob"></button>
      <button type="button" id="m3Cas"></button>
      <button type="button" id="m3Insert"></button>
      <button type="button" id="m3Back"></button>
    </div>
    <div class="m3-top-actions" id="m3MoreMenu">
      <button type="button" id="m3Save"></button>
      <label class="m3-loadlbl"><span id="m3LoadLbl"></span><input id="m3Load" type="file" accept="application/json"></label>
    </div>
  </div>
  <div class="m3-body">
    <aside class="m3-panel" tabindex="0" aria-label="3D panel">
      <div class="m3-tools" id="m3Tools"></div>
      <div class="m3-tools">
        <label><span id="m3PXLbl">x</span><input id="m3PX" type="text" value="0" size="4"></label>
        <label><span id="m3PYLbl">y</span><input id="m3PY" type="text" value="0" size="4"></label>
        <label><span id="m3PZLbl">z</span><input id="m3PZ" type="text" value="0" size="4"></label>
        <button type="button" id="m3AddPoint"></button>
      </div>
      <div class="m3-tools">
        <label><span id="m3PlaneLbl"></span>
          <select id="m3Plane">
            <option value="xy">xy / z=0</option>
            <option value="xz">xz / y=0</option>
            <option value="yz">yz / x=0</option>
          </select>
        </label>
        <label><span id="m3HeightLbl"></span><input id="m3Height" type="text" value="0" size="4"></label>
        <label><span id="m3AxisLbl"></span>
          <select id="m3Axis">
            <option value="plane">plane</option>
            <option value="x">x</option>
            <option value="y">y</option>
            <option value="z">z</option>
          </select>
        </label>
      </div>
      <div class="m3-tools">
        <label>a <input id="m3A" type="text" value="3" size="4"></label>
        <label>b <input id="m3B" type="text" value="3" size="4"></label>
        <label>c <input id="m3C" type="text" value="4" size="4"></label>
        <label>r <input id="m3R" type="text" value="2" size="4"></label>
        <label>h <input id="m3H" type="text" value="5" size="4"></label>
      </div>
      <div class="m3-tools">
        <label>z= <input id="m3ZExpr" type="text" value="x^2+y^2" size="12"></label>
        <label>x<sub>min</sub> <input id="m3XMin" type="text" value="-3" size="3"></label>
        <label>x<sub>max</sub> <input id="m3XMax" type="text" value="3" size="3"></label>
        <label>y<sub>min</sub> <input id="m3YMin" type="text" value="-3" size="3"></label>
        <label>y<sub>max</sub> <input id="m3YMax" type="text" value="3" size="3"></label>
      </div>
      <div class="m3-tools">
        <label><span id="m3ResLbl"></span><input id="m3Res" type="range" min="4" max="80" step="1" value="32"></label>
        <label><span id="m3OpLbl"></span><input id="m3Opacity" type="range" min="0.15" max="1" step="0.05" value="0.78"></label>
        <label>farve <input id="m3Color" type="color" value="#7c3aed"></label>
        <button type="button" id="m3AddSurface"></button>
        <button type="button" id="m3CancelMesh"></button>
      </div>
      <div class="m3-tools">
        <label>x <input id="m3Sx" type="text" value="1" size="3"></label>
        <label>y <input id="m3Sy" type="text" value="2" size="3"></label>
        <button type="button" id="m3Sample"></button>
        <label>z=c <input id="m3CutZ" type="text" value="5" size="3"></label>
        <button type="button" id="m3Cut"></button>
      </div>
      <div class="m3-tools">
        <label>x(t) <input id="m3Cx" type="text" value="cos(t)" size="8"></label>
        <label>y(t) <input id="m3Cy" type="text" value="sin(t)" size="8"></label>
        <label>z(t) <input id="m3Cz" type="text" value="t/3" size="6"></label>
        <button type="button" id="m3AddCurve"></button>
      </div>
      <div class="m3-view">
        <button type="button" id="m3Fit"></button>
        <button type="button" id="m3Reset"></button>
        <button type="button" id="m3Front"></button>
        <button type="button" id="m3Top"></button>
        <button type="button" id="m3Side"></button>
      </div>
      <div class="m3-sliders" id="m3Sliders"></div>
      <strong id="m3ObjTitle"></strong>
      <div id="m3Objects"></div>
      <strong id="m3MeasTitle"></strong>
      <div id="m3Measures"></div>
    </aside>
    <div class="m3-stage">
      <canvas id="m3Canvas" aria-label="3D" tabindex="0"></canvas>
      <div id="m3Fallback" hidden tabindex="0"></div>
    </div>
  </div>
  <div class="m3-hint" id="m3Hint" aria-live="polite"></div>
`;
document.body.appendChild(root);

let canvas = root.querySelector("#m3Canvas");

function freshCanvas() {
  const prev = root.querySelector("#m3Canvas");
  const next = document.createElement("canvas");
  next.id = "m3Canvas";
  next.setAttribute("aria-label", "3D");
  next.tabIndex = 0;
  if (prev) prev.replaceWith(next);
  else root.querySelector(".m3-stage").prepend(next);
  canvas = next;
  return canvas;
}

function persist() {
  if (!persistKey) return;
  try { localStorage.setItem(persistKey, JSON.stringify(wrapDoc(kernel))); } catch (e) { /* quota */ }
}

function fallbackPreview() {
  const c = document.createElement("canvas");
  c.width = 900;
  c.height = 520;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f7f6ff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#18181B";
  ctx.font = "24px sans-serif";
  ctx.fillText(t("title"), 24, 40);
  ctx.font = "18px sans-serif";
  let y = 84;
  const objs = kernel.peekDocument().objects.slice(0, 10);
  if (!objs.length) ctx.fillText(t("empty"), 24, y);
  for (const obj of objs) {
    ctx.fillText(objectText(obj), 24, y);
    y += 36;
  }
  return c.toDataURL("image/png");
}

function exportPreview() {
  if (renderer && renderer.ok && typeof renderer.snapshot === "function") {
    renderer.sync(kernel.peekDocument(), kernel.getCache());
    const src = renderer.snapshot();
    if (typeof src === "string" && src.startsWith("data:image/png")) return src;
  }
  return fallbackPreview();
}

function insertOnBoard() {
  persist();
  const src = exportPreview();
  const doc = wrapDoc(kernel);
  if (typeof window.NumioMathInsert === "function") {
    const ok = window.NumioMathInsert(src, doc);
    if (ok) {
      root.querySelector("#m3Hint").textContent = t("inserted");
      closeSpace3();
      return true;
    }
  }
  return false;
}

function declaredPlane() {
  if (declaredPlaneId === "xy" || declaredPlaneId === "xz" || declaredPlaneId === "yz") return DECLARED_PLANES[declaredPlaneId];
  const ev = kernel.getEval(declaredPlaneId);
  if (ev && ev.status === "valid" && ev.value && ev.value.type === "plane3") return ev.value;
  return DECLARED_PLANES.xy;
}

function num(id, fallback) {
  const n = Number(String(root.querySelector(id).value).replace(",", "."));
  return Number.isFinite(n) ? n : fallback;
}

function objectText(obj) {
  const ev = kernel.getEval(obj.id);
  if (!ev || ev.status !== "valid" || !ev.value) return obj.label + " · " + ((ev && ev.reason) || "udefineret");
  const v = ev.value;
  if (v.type === "point3") return obj.label + " " + formatPoint3(v);
  if (v.type === "measure") {
    const pi = v.kind === "volume3" || v.kind === "surface3";
    return obj.label + " = " + formatMeasure(v.value, { pi: pi && Math.abs(v.value / Math.PI - Math.round(v.value / Math.PI)) < 1e-8 });
  }
  if (v.type === "solid3") {
    return obj.label + " · " + v.solid + " · V=" + formatMeasure(v.volume, { pi: v.solid !== "cube" && v.solid !== "box" && v.solid !== "pyramid" })
      + " · S=" + formatMeasure(v.surface, { pi: v.solid !== "cube" && v.solid !== "box" && v.solid !== "pyramid" });
  }
  if (v.type === "vector3") return obj.label + " (" + v.dx + ", " + v.dy + ", " + v.dz + ")";
  if (v.type === "plane3") return obj.label + " n=(" + v.nx.toFixed(3) + "," + v.ny.toFixed(3) + "," + v.nz.toFixed(3) + ")";
  if (v.type === "surface3") {
    return obj.label + " · z=" + (v.source || "").replace(/^z\s*=\s*/i, "") + " · " + v.nx + "×" + v.ny
      + " · huller=" + v.holes + " · trekanter=" + v.triangles;
  }
  if (v.type === "curve3") return obj.label + " · kurve · " + ((v.polylines && v.polylines.length) || 0);
  if (v.type === "measure" && v.kind === "surfaceSample") {
    return obj.label + " z(" + v.x + "," + v.y + ")=" + formatMeasure(v.z);
  }
  if (v.length != null) return obj.label + " L=" + formatMeasure(v.length);
  if (v.type === "scalar") return obj.label + " = " + v.value;
  return obj.label;
}

function renderLists() {
  const objs = kernel.peekDocument().objects;
  const box = root.querySelector("#m3Objects");
  const meas = root.querySelector("#m3Measures");
  box.innerHTML = "";
  meas.innerHTML = "";
  if (!objs.length) {
    box.textContent = t("empty");
  }
  for (const obj of objs) {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "m3-obj";
    row.dataset.id = obj.id;
    row.setAttribute("aria-current", selected === obj.id ? "true" : "false");
    row.textContent = objectText(obj);
    row.onclick = () => { selected = obj.id; pending = []; renderAll(); };
    box.appendChild(row);
    const ev = kernel.getEval(obj.id);
    if (ev && ev.status === "valid" && ev.value && (ev.value.type === "measure" || ev.value.type === "solid3" || ev.value.type === "vector3" || ev.value.type === "surface3" || ev.value.type === "curve3")) {
      const m = document.createElement("div");
      m.className = "m3-measure";
      m.dataset.id = obj.id;
      m.textContent = objectText(obj);
      meas.appendChild(m);
    }
  }
  const fb = root.querySelector("#m3Fallback");
  if (!fb.hidden) {
    fb.innerHTML = "<p>" + t("fallback") + "</p>" + objs.map((o) => "<div class='m3-obj'>" + objectText(o) + "</div>").join("");
  }
}

function renderSliders() {
  const host = root.querySelector("#m3Sliders");
  host.innerHTML = "";
  const obj = selected ? kernel.byId(selected) : kernel.peekDocument().objects.find((o) => o.kind === "solid3");
  if (!obj || obj.kind !== "solid3") return;
  const ev = kernel.getEval(obj.id);
  if (!ev || ev.status !== "valid") return;
  const params = ev.value.params || {};
  for (const key of Object.keys(params)) {
    if (key === "ox" || key === "oy") continue;
    const wrap = document.createElement("label");
    wrap.textContent = obj.label + " " + key + " ";
    const input = document.createElement("input");
    input.type = "range";
    input.min = "0.1";
    input.max = "12";
    input.step = "0.1";
    input.value = String(params[key]);
    input.dataset.solid = obj.id;
    input.dataset.key = key;
    input.setAttribute("aria-label", obj.label + " " + key);
    let sliderGesture = null;
    input.addEventListener("input", () => {
      const record = !sliderGesture;
      if (!sliderGesture) sliderGesture = { recorded: true };
      kernel.setSolidParam(obj.id, key, Number(input.value), { record });
    });
    input.addEventListener("change", () => {
      const next = Number(input.value);
      if (!sliderGesture) {
        kernel.setSolidParam(obj.id, key, next, { record: true });
      } else {
        const ev = kernel.getEval(obj.id);
        const current = ev && ev.value && ev.value.params ? Number(ev.value.params[key]) : NaN;
        if (current !== next) kernel.setSolidParam(obj.id, key, next, { record: false });
      }
      sliderGesture = null;
      persist();
    });
    wrap.appendChild(input);
    host.appendChild(wrap);
  }
}

function renderChrome() {
  root.querySelector("#m3Title").textContent = t("title");
  root.querySelector("#m3Back").textContent = t("back");
  root.querySelector("#m3Undo").textContent = t("undo");
  root.querySelector("#m3Redo").textContent = t("redo");
  root.querySelector("#m3More").textContent = t("more");
  root.querySelector("#m3Geom").textContent = t("geometry");
  root.querySelector("#m3GraphBtn").textContent = t("graph");
  root.querySelector("#m3Sci").textContent = t("sci");
  root.querySelector("#m3Prob").textContent = t("prob");
  root.querySelector("#m3Cas").textContent = t("cas");
  root.querySelector("#m3Insert").textContent = t("insert");
  root.querySelector("#m3Save").textContent = t("save");
  root.querySelector("#m3LoadLbl").textContent = t("load");
  root.querySelector("#m3Fit").textContent = t("fit");
  root.querySelector("#m3Reset").textContent = t("reset");
  root.querySelector("#m3Front").textContent = t("front");
  root.querySelector("#m3Top").textContent = t("top");
  root.querySelector("#m3Side").textContent = t("side");
  root.querySelector("#m3ObjTitle").textContent = t("objects");
  root.querySelector("#m3MeasTitle").textContent = t("measures");
  root.querySelector("#m3AddPoint").textContent = t("point");
  root.querySelector("#m3AddSurface").textContent = t("surface");
  root.querySelector("#m3CancelMesh").textContent = t("cancel");
  root.querySelector("#m3Sample").textContent = t("sample");
  root.querySelector("#m3Cut").textContent = t("cut");
  root.querySelector("#m3AddCurve").textContent = t("curve");
  root.querySelector("#m3ResLbl").textContent = t("resolution");
  root.querySelector("#m3OpLbl").textContent = t("opacity");
  root.querySelector("#m3PlaneLbl").textContent = t("plane");
  root.querySelector("#m3HeightLbl").textContent = t("height");
  root.querySelector("#m3AxisLbl").textContent = t("axis");
  root.querySelector("#m3Hint").textContent = t("hint");
  const tools = [
    ["orbit", "orbit"],
    ["point", t("point")],
    ["segment", t("segment")],
    ["line", t("line")],
    ["vector", t("vector")],
    ["midpoint", t("midpoint")],
    ["distance", t("distance")],
    ["plane3", t("plane3")],
    ["planeN", t("planeN")],
    ["cube", t("cube")],
    ["box", t("box")],
    ["sphere", t("sphere")],
    ["cylinder", t("cylinder")],
    ["cone", t("cone")],
    ["pyramid", t("pyramid")],
    ["surface", t("surface")],
    ["curve", t("curve")],
  ];
  const host = root.querySelector("#m3Tools");
  host.innerHTML = "";
  for (const [id, label] of tools) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.tool = id;
    b.id = "m3Tool_" + id;
    b.textContent = label;
    b.setAttribute("aria-pressed", tool === id ? "true" : "false");
    b.onclick = () => { tool = id; pending = []; renderChrome(); };
    host.appendChild(b);
  }
}

function renderAll() {
  renderChrome();
  renderLists();
  renderSliders();
  if (renderer && renderer.ok) renderer.sync(kernel.peekDocument(), kernel.getCache());
}

async function ensureRenderer() {
  if (renderer && renderer.ok) return renderer;
  if (rendererPromise) return rendererPromise;
  rendererPromise = (async () => {
    freshCanvas();
    if (!detectWebGL(canvas) && !detectWebGL()) {
      root.querySelector("#m3Fallback").hidden = false;
      canvas.hidden = true;
      renderLists();
      return { ok: false, reason: "no-webgl" };
    }
    const created = await createSpace3Renderer(canvas, {
      onPointerDown,
      onPointerMove,
      onPointerUp,
    });
    if (!created.ok) {
      root.querySelector("#m3Fallback").hidden = false;
      canvas.hidden = true;
      renderer = created;
      return created;
    }
    root.querySelector("#m3Fallback").hidden = true;
    canvas.hidden = false;
    renderer = created;
    renderer.sync(kernel.peekDocument(), kernel.getCache());
    if (pendingView) renderer.setView(pendingView);
    else renderer.fit(kernel.peekDocument(), kernel.getCache());
    return created;
  })();
  return rendererPromise;
}

function pickPointId(hit) {
  if (hit && hit.id && kernel.byId(hit.id) && kernel.byId(hit.id).kind === "point3") return hit.id;
  if (selected && kernel.byId(selected) && kernel.byId(selected).kind === "point3") return selected;
  return null;
}

function addConstructedPoint(world) {
  const plane = declaredPlane();
  const height = num("#m3Height", 0);
  const uv = planeUV(plane, world);
  let planeId = declaredPlaneId;
  if (planeId === "xy" || planeId === "xz" || planeId === "yz") {
    const existing = kernel.peekDocument().objects.find((o) => o.kind === "plane3" && o.definition.op === "planeNormal" && o.label === "plan-" + planeId);
    if (existing) planeId = existing.id;
    else {
      const origin = kernel.addFreePoint3(plane.ox, plane.oy, plane.oz, { label: "O-" + declaredPlaneId });
      const pl = kernel.addPlaneNormal(origin.id, plane.nx, plane.ny, plane.nz, { label: "plan-" + declaredPlaneId });
      planeId = pl.id;
    }
  }
  return kernel.addPointOnPlane3(planeId, uv.u, uv.v, height);
}

function onPointerDown(ev, hit, ray) {
  if (tool === "orbit") {
    const id = pickPointId(hit);
    if (id) {
      selected = id;
      dragPoint = { id, recorded: false };
      renderAll();
      return true;
    }
    return false;
  }
  if (tool === "point") {
    const plane = offsetPlane(declaredPlane(), num("#m3Height", 0));
    const world = rayPlaneIntersect(ray.origin, ray.dir, plane);
    if (!world) return true;
    const added = addConstructedPoint(world);
    selected = added.id;
    persist();
    renderAll();
    return true;
  }
  const id = pickPointId(hit);
  if (!id) return true;
  pending.push(id);
  selected = id;
  finishPending();
  renderAll();
  return true;
}

function onPointerMove(ev, hit, ray) {
  if (!dragPoint) return;
  const obj = kernel.byId(dragPoint.id);
  if (!obj) return;
  const current = kernel.getEval(obj.id);
  if (!current || current.status !== "valid") return;
  let next = null;
  if (axisMode === "x" || axisMode === "y" || axisMode === "z") {
    const axis = axisMode === "x" ? { x: 1, y: 0, z: 0 } : axisMode === "y" ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 };
    const plane = declaredPlane();
    const hitP = rayPlaneIntersect(ray.origin, ray.dir, plane) || current.value;
    next = dragOnAxis(current.value, axis, hitP);
  } else {
    const plane = declaredPlane();
    const hitP = rayPlaneIntersect(ray.origin, ray.dir, plane);
    if (!hitP) return;
    next = dragOnPlane(plane, current.value, hitP);
  }
  const same = Math.abs(next.x - current.value.x) < 1e-12
    && Math.abs(next.y - current.value.y) < 1e-12
    && Math.abs(next.z - current.value.z) < 1e-12;
  if (same) return;
  kernel.moveFreePoint3(obj.id, next.x, next.y, next.z, { record: !dragPoint.recorded });
  dragPoint.recorded = true;
}

function onPointerUp() {
  if (dragPoint) {
    persist();
    dragPoint = null;
    renderAll();
  }
}

function finishPending() {
  const ids = pending.slice();
  if ((tool === "segment" || tool === "line" || tool === "vector" || tool === "midpoint" || tool === "distance") && ids.length >= 2) {
    if (tool === "segment") kernel.addSegment3(ids[0], ids[1]);
    if (tool === "line") kernel.addLine3(ids[0], ids[1]);
    if (tool === "vector") kernel.addVector3(ids[0], ids[1]);
    if (tool === "midpoint") kernel.addMidpoint3(ids[0], ids[1]);
    if (tool === "distance") kernel.addDistance3(ids[0], ids[1]);
    pending = [];
    persist();
  }
  if (tool === "plane3" && ids.length >= 3) {
    const pl = kernel.addPlane3Pts(ids[0], ids[1], ids[2]);
    if (!pl.ok || (pl.evaluation && pl.evaluation.status !== "valid")) {
      root.querySelector("#m3Hint").textContent = t("collinear");
    }
    pending = [];
    persist();
  }
  if (tool === "planeN" && ids.length >= 1) {
    kernel.addPlaneNormal(ids[0], 0, 0, 1);
    pending = [];
    persist();
  }
}

function addSolid(kind) {
  const a = num("#m3A", 3);
  const b = num("#m3B", 3);
  const c = num("#m3C", 4);
  const r = num("#m3R", 2);
  const h = num("#m3H", 5);
  let added;
  if (kind === "cube") added = kernel.addCube3(a);
  if (kind === "box") added = kernel.addBox3(a, b, c);
  if (kind === "sphere") added = kernel.addSphere3(r);
  if (kind === "cylinder") added = kernel.addCylinder3(r, h);
  if (kind === "cone") added = kernel.addCone3(r, h);
  if (kind === "pyramid") added = kernel.addPyramid3(a, b, h);
  if (added && added.ok) {
    kernel.addVolume3(added.id);
    kernel.addSurface3(added.id);
    selected = added.id;
    persist();
    renderAll();
    if (renderer && renderer.ok) renderer.fit(kernel.peekDocument(), kernel.getCache());
  }
}

function domainFromUi() {
  return {
    xmin: num("#m3XMin", -3),
    xmax: num("#m3XMax", 3),
    ymin: num("#m3YMin", -3),
    ymax: num("#m3YMax", 3),
  };
}

function currentResolution() {
  return Number(root.querySelector("#m3Res").value) || SURFACE_DEFAULT_RES;
}

function cancelMeshJob() {
  meshJob.cancelled = true;
  meshJob.gen += 1;
  root.querySelector("#m3Hint").textContent = t("cancelled");
}

async function addSurfaceFromUi() {
  const source = root.querySelector("#m3ZExpr").value;
  const parsed = parseSurfaceSource(source, lang());
  if (!parsed.ok) {
    root.querySelector("#m3Hint").textContent = parsed.reason || "udefineret";
    return { ok: false, reason: parsed.reason };
  }
  const gen = ++meshJob.gen;
  meshJob.cancelled = false;
  root.querySelector("#m3Hint").textContent = t("generating");
  const built = await buildSurfaceMeshAsync({
    ast: parsed.ast,
    domain: domainFromUi(),
    resolution: currentResolution(),
    adaptive: true,
  }, {
    generation: gen,
    cancelled: () => meshJob.cancelled || gen !== meshJob.gen,
  });
  if (meshJob.cancelled || gen !== meshJob.gen) {
    root.querySelector("#m3Hint").textContent = t("stale");
    return { ok: false, reason: "stale", generation: gen };
  }
  if (!built.ok) {
    root.querySelector("#m3Hint").textContent = built.reason || "udefineret";
    return built;
  }
  const added = kernel.addSurfaceZ(source, {
    locale: lang(),
    domain: domainFromUi(),
    resolution: currentResolution(),
    adaptive: true,
    style: {
      color: root.querySelector("#m3Color").value,
      opacity: Number(root.querySelector("#m3Opacity").value),
    },
  });
  if (!added.ok) {
    root.querySelector("#m3Hint").textContent = added.reason || "udefineret";
    return added;
  }
  if (gen !== meshJob.gen) {
    kernel.undo();
    root.querySelector("#m3Hint").textContent = t("stale");
    return { ok: false, reason: "stale", generation: gen };
  }
  selected = added.id;
  persist();
  renderAll();
  if (renderer && renderer.ok) renderer.fit(kernel.peekDocument(), kernel.getCache());
  root.querySelector("#m3Hint").textContent = t("hint");
  return { ok: true, id: added.id, generation: gen, built };
}

function sampleSelectedSurface() {
  const obj = selected && kernel.byId(selected) && kernel.byId(selected).kind === "surface3"
    ? kernel.byId(selected)
    : kernel.peekDocument().objects.find((o) => o.kind === "surface3");
  if (!obj) return { ok: false, reason: "missing-surface" };
  const added = kernel.addSurfaceSample(obj.id, num("#m3Sx", 1), num("#m3Sy", 2));
  selected = added.id;
  persist();
  renderAll();
  return added;
}

function cutSelectedSurface() {
  const obj = selected && kernel.byId(selected) && kernel.byId(selected).kind === "surface3"
    ? kernel.byId(selected)
    : kernel.peekDocument().objects.find((o) => o.kind === "surface3");
  if (!obj) return { ok: false, reason: "missing-surface" };
  const added = kernel.addSurfacePlaneCut(obj.id, null, { z: num("#m3CutZ", 5) });
  selected = added.id;
  persist();
  renderAll();
  return added;
}

function addCurveFromUi() {
  const added = kernel.addCurve3({
    x: root.querySelector("#m3Cx").value,
    y: root.querySelector("#m3Cy").value,
    z: root.querySelector("#m3Cz").value,
  }, { t0: 0, t1: Math.PI * 2, n: 160, locale: lang() });
  if (added.ok) {
    selected = added.id;
    persist();
    renderAll();
    if (renderer && renderer.ok) renderer.fit(kernel.peekDocument(), kernel.getCache());
  } else {
    root.querySelector("#m3Hint").textContent = added.reason || "udefineret";
  }
  return added;
}

function closeOthers() {
  if (window.NumioMath && typeof window.NumioMath.close === "function") window.NumioMath.close();
  if (window.NumioGraph && typeof window.NumioGraph.close === "function") window.NumioGraph.close();
  if (window.NumioSci && typeof window.NumioSci.close === "function") window.NumioSci.close();
  if (window.NumioProb && typeof window.NumioProb.close === "function") window.NumioProb.close();
  if (window.NumioCas && typeof window.NumioCas.close === "function") window.NumioCas.close();
}

function bindKernel() {
  kernel.subscribe(() => {
    if (!root.hidden) {
      renderLists();
      if (renderer && renderer.ok) renderer.sync(kernel.peekDocument(), kernel.getCache());
    }
  });
}

async function openSpace3() {
  closeOthers();
  if (!holdDocOnOpen) {
    kernel = loadKernel();
    bindKernel();
    pendingView = null;
  }
  holdDocOnOpen = false;
  root.hidden = false;
  if (window.NumioBoardMode) root.dataset.board = "1";
  renderAll();
  await ensureRenderer();
  if (pendingView && renderer && renderer.ok) renderer.setView(pendingView);
  renderAll();
}

function closeSpace3() {
  persist();
  root.hidden = true;
  if (renderer && renderer.ok) {
    renderer.dispose();
    renderer = null;
    rendererPromise = null;
  }
}

function download(name, blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}

root.querySelector("#m3Back").onclick = closeSpace3;
root.querySelector("#m3Geom").onclick = () => { closeSpace3(); if (window.NumioMath) window.NumioMath.open(); };
root.querySelector("#m3GraphBtn").onclick = () => { closeSpace3(); if (window.NumioGraph) window.NumioGraph.open(); };
root.querySelector("#m3Sci").onclick = () => { closeSpace3(); if (window.NumioSci) window.NumioSci.open(); };
root.querySelector("#m3Prob").onclick = () => { closeSpace3(); if (window.NumioProb) window.NumioProb.open(); };
root.querySelector("#m3Cas").onclick = () => { closeSpace3(); if (window.NumioCas) window.NumioCas.open(); };
root.querySelector("#m3Undo").onclick = () => { kernel.undo(); persist(); renderAll(); };
root.querySelector("#m3Redo").onclick = () => { kernel.redo(); persist(); renderAll(); };
root.querySelector("#m3More").onclick = () => {
  const open = root.querySelector("#m3Top").parentElement.parentElement;
  const top = root.querySelector(".m3-top");
  const next = top.dataset.more === "1" ? "0" : "1";
  top.dataset.more = next;
  root.querySelector("#m3More").setAttribute("aria-expanded", next === "1" ? "true" : "false");
  void open;
};
root.querySelector("#m3Save").onclick = () => {
  download("numio-space3.json", new Blob([JSON.stringify(wrapDoc(kernel), null, 2)], { type: "application/json" }));
  root.querySelector("#m3Hint").textContent = t("saved");
};
root.querySelector("#m3Load").onchange = async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  try {
    const raw = JSON.parse(await file.text());
    if (raw && raw.schema === "numio-space3-v1" && raw.mathDoc) kernel.load(raw.mathDoc);
    if (raw && raw.view) {
      pendingView = raw.view;
      if (renderer && renderer.ok) renderer.setView(raw.view);
    }
    persist();
    renderAll();
    root.querySelector("#m3Hint").textContent = t("loaded");
  } catch (err) { /* ignore bad file */ }
};
root.querySelector("#m3Insert").onclick = () => { insertOnBoard(); };
root.querySelector("#m3AddSurface").onclick = () => { addSurfaceFromUi(); };
root.querySelector("#m3CancelMesh").onclick = () => { cancelMeshJob(); };
root.querySelector("#m3Sample").onclick = () => { sampleSelectedSurface(); };
root.querySelector("#m3Cut").onclick = () => { cutSelectedSurface(); };
root.querySelector("#m3AddCurve").onclick = () => { addCurveFromUi(); };
root.querySelector("#m3Opacity").onchange = () => {
  const obj = selected ? kernel.byId(selected) : kernel.peekDocument().objects.find((o) => o.kind === "surface3");
  if (!obj || obj.kind !== "surface3") return;
  kernel.setStyle(obj.id, { opacity: Number(root.querySelector("#m3Opacity").value), color: root.querySelector("#m3Color").value });
  persist();
  renderAll();
};
root.querySelector("#m3Color").onchange = () => {
  const obj = selected ? kernel.byId(selected) : kernel.peekDocument().objects.find((o) => o.kind === "surface3");
  if (!obj || obj.kind !== "surface3") return;
  kernel.setStyle(obj.id, { color: root.querySelector("#m3Color").value, opacity: Number(root.querySelector("#m3Opacity").value) });
  persist();
  renderAll();
};
root.querySelector("#m3Res").onchange = async () => {
  const obj = selected ? kernel.byId(selected) : kernel.peekDocument().objects.find((o) => o.kind === "surface3");
  if (!obj || obj.kind !== "surface3") return;
  const gen = ++meshJob.gen;
  meshJob.cancelled = false;
  const ev = kernel.getEval(obj.id);
  root.querySelector("#m3Hint").textContent = t("generating");
  const built = await buildSurfaceMeshAsync({
    ast: ev && ev.value && ev.value.ast,
    domain: ev && ev.value && ev.value.domain,
    resolution: currentResolution(),
    params: ev && ev.value && ev.value.params,
    adaptive: true,
  }, {
    generation: gen,
    cancelled: () => meshJob.cancelled || gen !== meshJob.gen,
  });
  if (meshJob.cancelled || gen !== meshJob.gen || !built.ok) {
    root.querySelector("#m3Hint").textContent = t("stale");
    return;
  }
  kernel.setSurfaceZ(obj.id, { resolution: currentResolution() });
  persist();
  renderAll();
  root.querySelector("#m3Hint").textContent = t("hint");
};
root.querySelector("#m3AddPoint").onclick = () => {
  const added = kernel.addFreePoint3(num("#m3PX", 0), num("#m3PY", 0), num("#m3PZ", 0));
  selected = added.id;
  persist();
  renderAll();
};
root.querySelector("#m3Plane").onchange = (e) => { declaredPlaneId = e.target.value; };
root.querySelector("#m3Axis").onchange = (e) => { axisMode = e.target.value; };
root.querySelector("#m3Fit").onclick = () => { if (renderer && renderer.ok) renderer.fit(kernel.peekDocument(), kernel.getCache()); };
root.querySelector("#m3Reset").onclick = () => { if (renderer && renderer.ok) renderer.setPreset("reset"); };
root.querySelector("#m3Front").onclick = () => { if (renderer && renderer.ok) renderer.setPreset("front"); };
root.querySelector("#m3Top").onclick = () => { if (renderer && renderer.ok) renderer.setPreset("top"); };
root.querySelector("#m3Side").onclick = () => { if (renderer && renderer.ok) renderer.setPreset("side"); };

root.querySelector("#m3Tools").addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const id = btn.dataset.tool;
  if (["cube", "box", "sphere", "cylinder", "cone", "pyramid"].includes(id)) addSolid(id);
  if (id === "surface") addSurfaceFromUi();
  if (id === "curve") addCurveFromUi();
});

bindKernel();

function seedAcceptScene() {
  kernel = createKernel(emptyDocument("space3-accept"));
  const A = kernel.addFreePoint3(0, 0, 0, { label: "A" });
  const B = kernel.addFreePoint3(1, 2, 2, { label: "B" });
  kernel.addDistance3(A.id, B.id, { label: "dAB" });
  kernel.addMidpoint3(A.id, B.id, { label: "M" });
  kernel.addVector3(A.id, B.id, { label: "vAB" });
  bindKernel();
  persist();
  renderAll();
  return { A: A.id, B: B.id };
}

window.NumioSpace3 = {
  open: openSpace3,
  close: closeSpace3,
  isOpen: () => !root.hidden,
  getKernel: () => kernel,
  getDoc: () => wrapDoc(kernel),
  persist,
  load(raw) {
    if (raw && raw.schema === "numio-space3-v1" && raw.mathDoc) kernel.load(raw.mathDoc);
    if (raw && raw.view) pendingView = raw.view;
    persist();
    holdDocOnOpen = true;
    if (!root.hidden) {
      if (pendingView && renderer && renderer.ok) renderer.setView(pendingView);
      renderAll();
    }
  },
  insert: insertOnBoard,
  preview: exportPreview,
  seedAcceptScene,
  addSolid,
  declaredPlane: () => declaredPlane(),
  setDeclaredPlane(id) { declaredPlaneId = id; },
  setHeight(h) { root.querySelector("#m3Height").value = String(h); },
  renderer: () => renderer,
  detectWebGL,
  worldOf(id) {
    const ev = kernel.getEval(id);
    return ev && ev.value ? ev.value : null;
  },
  measures() {
    return kernel.peekDocument().objects.map((o) => ({ id: o.id, label: o.label, text: objectText(o), eval: kernel.getEval(o.id) }));
  },
  addSurfaceFromUi,
  cancelMeshJob,
  sampleSelectedSurface,
  cutSelectedSurface,
  addCurveFromUi,
  meshJob: () => ({ ...meshJob }),
  SURFACE_MAX_RES,
};

if (new URLSearchParams(location.search).get("workshop") === "3d") {
  const wait = () => {
    if (document.body) openSpace3();
    else setTimeout(wait, 20);
  };
  wait();
}

void dist3;
