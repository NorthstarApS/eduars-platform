/** Numio math kernel: document, DAG, evaluation, undo. DOM-free. */

import {
  EPS,
  dist,
  midpoint,
  lineFromPoints,
  intersectLines,
  projectParam,
  pointOnLine,
  clamp,
  angleAt,
  polygonStatus,
  circleFromCenterPoint,
  circleFromCenterRadius,
  parallelThrough,
  perpendicularThrough,
  perpendicularBisector,
  pointOnCircle,
  angleParam,
  finite,
  intersectLineCircle,
  intersectCircles,
  assignIntersectionBranches,
  angleBisector,
  reflectPointInLine,
  reflectPointInPoint,
  translatePoint,
  rotatePoint,
} from "./geom.js";
import { evalAst, freeSymbols, parseRow, RESERVED_NAMES } from "./expr.js";
import { linearRegression } from "./graph.js";
import { classifyImplicit } from "./implicit.js";
import { numericDerivative, numericIntegral, tangentAt } from "./calc.js";
import {
  SHEET_COLS,
  SHEET_ROWS,
  addrOf,
  classifyCellRaw,
  copyRange,
  emptySheet,
  evalSheet,
  parseAddr,
  parseSheetCsv,
  rangeValues,
  sheetToCsv,
} from "./sheet.js";
import {
  EPS3,
  add3,
  axisFromArgs,
  boxMesh,
  clone3,
  coneMesh,
  cubeMesh,
  cylinderMesh,
  dist3,
  finite3,
  formatPoint3,
  isPoint3,
  midpoint3,
  originFromArgs,
  plane3FromEval,
  planeFromNormalPoint,
  planeFromPoints,
  planeUV,
  point3FromEval,
  point3Value,
  pointOnDeclaredPlane,
  pyramidMesh,
  resolveParam,
  solid3FromEval,
  solidMeasures,
  sphereMesh,
  sub3,
} from "./space3.js";
import {
  SURFACE_DEFAULT_RES,
  buildSurfaceMesh,
  clampRes,
  intersectSurfacePlane,
  normalizeDomain,
  parseParametricSource,
  parseSurfaceSource,
  planeFromZ,
  sampleParametricCurve,
  sampleSurfacePoint,
  surface3FromEval,
} from "./surface3.js";

export const SCHEMA_VERSION = 1;
export const FUTURE_KINDS = ["function", "scalar", "cell", "cas"];
export const GRAPH_COLORS = ["#5546D9", "#23829e", "#d1343b", "#1f8a4c", "#c47b12", "#7c3aed", "#0f766e", "#be185d", "#1d4ed8", "#b45309"];

const STYLE0 = { color: "#23829e", width: 2, opacity: 1, labelVisible: true, hidden: false, locked: false };

function uid(prefix, n) {
  return prefix + n.toString(36);
}

function clone(v) {
  return structuredClone(v);
}

function defaultStyle(kind, seq = 1) {
  if (kind === "point") return { ...STYLE0, color: "#5546D9" };
  if (kind === "measure") return { ...STYLE0, color: "#1f8a4c" };
  if (kind === "polygon") return { ...STYLE0, color: "#23829e", opacity: 0.18 };
  if (kind === "function") return { ...STYLE0, color: GRAPH_COLORS[(Math.max(1, seq) - 1) % GRAPH_COLORS.length], width: 2.5 };
  if (kind === "scalar") return { ...STYLE0, color: "#c47b12" };
  if (kind === "scatter") return { ...STYLE0, color: "#0f766e" };
  if (kind === "implicit") return { ...STYLE0, color: GRAPH_COLORS[(Math.max(1, seq) - 1) % GRAPH_COLORS.length], width: 2.5 };
  if (kind === "inequality") return { ...STYLE0, color: GRAPH_COLORS[(Math.max(1, seq) - 1) % GRAPH_COLORS.length], width: 2.5, opacity: 0.22 };
  if (kind === "cell") return { ...STYLE0, color: "#1d4ed8" };
  if (kind === "tangent") return { ...STYLE0, color: "#be185d", width: 2 };
  if (kind === "point3") return { ...STYLE0, color: "#5546D9" };
  if (kind === "plane3") return { ...STYLE0, color: "#23829e", opacity: 0.22 };
  if (kind === "solid3") return { ...STYLE0, color: "#c47b12", opacity: 0.55 };
  if (kind === "surface3") return { ...STYLE0, color: "#7c3aed", opacity: 0.78 };
  if (kind === "curve3") return { ...STYLE0, color: "#d1343b", width: 2.5 };
  if (kind === "line3" || kind === "segment3" || kind === "vector3") return { ...STYLE0, color: "#23829e" };
  return { ...STYLE0 };
}

export function emptyDocument(id = "math-1", extra = {}) {
  return {
    schemaVersion: SCHEMA_VERSION,
    id,
    boardId: extra.boardId || "board-local",
    instanceId: extra.instanceId || id,
    objects: [],
    settings: { grid: false, axes: false, snap: false, showCoords: false, boardMode: false },
    viewState: { x: 0, y: 0, k: 48 },
    nextSeq: 1,
    revision: 0,
    sheet: emptySheet(),
  };
}

function objectsHaveCycle(objects) {
  const ids = objects.map((o) => o.id);
  const indeg = new Map(ids.map((id) => [id, 0]));
  const rev = new Map();
  for (const o of objects) {
    for (const inp of o.definition.inputs) {
      if (!indeg.has(o.id) || !indeg.has(inp)) continue;
      indeg.set(o.id, indeg.get(o.id) + 1);
      if (!rev.has(inp)) rev.set(inp, []);
      rev.get(inp).push(o.id);
    }
  }
  const q = ids.filter((id) => indeg.get(id) === 0);
  let seen = 0;
  while (q.length) {
    const id = q.shift();
    seen += 1;
    for (const d of rev.get(id) || []) {
      indeg.set(d, indeg.get(d) - 1);
      if (indeg.get(d) === 0) q.push(d);
    }
  }
  return seen !== ids.length;
}

export function validateDocument(raw) {
  if (!raw || typeof raw !== "object") return { ok: false, reason: "not-object" };
  if (raw.schemaVersion !== SCHEMA_VERSION) return { ok: false, reason: "schema" };
  if (typeof raw.id !== "string" || !raw.id) return { ok: false, reason: "id" };
  if (!Array.isArray(raw.objects)) return { ok: false, reason: "objects" };
  const ids = new Set();
  for (const o of raw.objects) {
    if (!o || typeof o.id !== "string" || !o.id) return { ok: false, reason: "object-id" };
    if (ids.has(o.id)) return { ok: false, reason: "duplicate-id" };
    ids.add(o.id);
    if (typeof o.kind !== "string") return { ok: false, reason: "kind" };
    if (!o.definition || typeof o.definition.op !== "string") return { ok: false, reason: "definition" };
    if (!Array.isArray(o.definition.inputs)) return { ok: false, reason: "inputs" };
  }
  for (const o of raw.objects) {
    for (const inp of o.definition.inputs) {
      if (!ids.has(inp)) return { ok: false, reason: "dangling-ref" };
    }
  }
  if (objectsHaveCycle(raw.objects)) return { ok: false, reason: "cycle" };
  return { ok: true };
}

function pointValue(ev) {
  return ev && ev.status === "valid" && ev.value && ev.value.type === "point" ? ev.value : null;
}

function lineValue(ev) {
  return ev && ev.status === "valid" && ev.value && (ev.value.type === "line" || ev.value.type === "segment" || ev.value.type === "ray")
    ? ev.value.line || ev.value
    : null;
}

function circleValue(ev) {
  return ev && ev.status === "valid" && ev.value && ev.value.type === "circle" ? ev.value : null;
}

function polygonValue(ev) {
  return ev && ev.status === "valid" && ev.value && ev.value.type === "polygon" ? ev.value : null;
}

function prevPoint(prevCache, id) {
  const ev = prevCache && prevCache.get(id);
  if (!ev) return null;
  if (ev.status === "valid" && ev.value && ev.value.type === "point") return ev.value;
  return ev.lastValid || null;
}

export function createKernel(initial) {
  let doc = initial ? clone(initial) : emptyDocument();
  if (!doc.nextSeq) doc.nextSeq = doc.objects.length + 1;
  if (!doc.sheet) doc.sheet = emptySheet();
  let cache = new Map();
  let undoSt = [];
  let redoSt = [];
  let listeners = [];
  let inTx = false;
  let emitting = false;

  function snapshot() {
    return { doc: clone(doc), cache };
  }

  function emit() {
    const snap = listeners.length ? snapshot() : { doc, cache };
    for (const fn of listeners) fn(snap);
    return snap;
  }

  function notify() {
    if (emitting) return snapshot();
    emitting = true;
    try {
      return emit();
    } finally {
      emitting = false;
    }
  }

  function byId(id) {
    return doc.objects.find((o) => o.id === id) || null;
  }

  function reverseIndex() {
    const rev = new Map();
    for (const o of doc.objects) {
      for (const inp of o.definition.inputs) {
        if (!rev.has(inp)) rev.set(inp, []);
        rev.get(inp).push(o.id);
      }
    }
    return rev;
  }

  function descendants(id) {
    const rev = reverseIndex();
    const out = [];
    const seen = new Set();
    const walk = (x) => {
      for (const d of rev.get(x) || []) {
        if (seen.has(d)) continue;
        seen.add(d);
        out.push(d);
        walk(d);
      }
    };
    walk(id);
    return out;
  }

  function wouldCycle(id, inputs) {
    const graph = new Map(doc.objects.map((o) => [o.id, o.definition.inputs.slice()]));
    graph.set(id, inputs.slice());
    const seen = new Set();
    const stack = new Set();
    const visit = (n) => {
      if (stack.has(n)) return true;
      if (seen.has(n)) return false;
      seen.add(n);
      stack.add(n);
      for (const m of graph.get(n) || []) if (visit(m)) return true;
      stack.delete(n);
      return false;
    };
    return visit(id);
  }

  function topo() {
    const ids = doc.objects.map((o) => o.id);
    const indeg = new Map(ids.map((id) => [id, 0]));
    const rev = reverseIndex();
    for (const o of doc.objects) {
      for (const inp of o.definition.inputs) {
        if (indeg.has(o.id) && indeg.has(inp)) indeg.set(o.id, indeg.get(o.id) + 1);
      }
    }
    const q = ids.filter((id) => indeg.get(id) === 0);
    const order = [];
    while (q.length) {
      const id = q.shift();
      order.push(id);
      for (const d of rev.get(id) || []) {
        indeg.set(d, indeg.get(d) - 1);
        if (indeg.get(d) === 0) q.push(d);
      }
    }
    if (order.length !== ids.length) return null;
    return order;
  }

  function getEval(id) {
    return cache.get(id);
  }

  function pairSiblings(obj) {
    const key = obj.definition.inputs.join(",");
    return doc.objects
      .filter((o) => o.definition.op === obj.definition.op && o.definition.inputs.join(",") === key)
      .sort((a, b) => Number(a.definition.args.branch || 0) - Number(b.definition.args.branch || 0));
  }

  function evalIntersectionBranch(obj, candidates, prevCache, emptyReason) {
    const fail = (reason, status = "undefined") => ({ status, value: null, reason, revision: doc.revision });
    const ok = (value) => ({ status: "valid", value, reason: null, revision: doc.revision });
    const branch = Number(obj.definition.args && obj.definition.args.branch);
    if (branch !== 0 && branch !== 1) return fail("bad-branch", "error");
    const siblings = pairSiblings(obj);
    const prev = [null, null];
    for (const sib of siblings) {
      const b = Number(sib.definition.args && sib.definition.args.branch);
      if (b === 0 || b === 1) prev[b] = prevPoint(prevCache, sib.id);
    }
    const assigned = assignIntersectionBranches(candidates, prev);
    const hit = assigned[branch];
    const lastValid = prev[branch] ? { x: prev[branch].x, y: prev[branch].y } : null;
    if (!hit) {
      const failed = !candidates.length ? fail(emptyReason || "no-intersection") : fail("no-second-intersection");
      if (lastValid) failed.lastValid = lastValid;
      return failed;
    }
    const value = { type: "point", x: hit.x, y: hit.y, free: false, branch };
    return { ...ok(value), lastValid: { x: hit.x, y: hit.y } };
  }

  function transformPolygon(srcPts, mapper) {
    const pts = [];
    for (const p of srcPts) {
      const q = mapper(p);
      if (!q || q.status !== "valid") return q || { status: "undefined", reason: "transform-failed" };
      pts.push(q.value);
    }
    const st = polygonStatus(pts);
    if (st.status !== "valid") return st;
    return { status: "valid", value: { type: "polygon", pts, area: st.value.area, perimeter: st.value.perimeter } };
  }

  function evalObject(obj, prevCache) {
    const op = obj.definition.op;
    const ins = obj.definition.inputs.map((id) => getEval(id));
    const args = obj.definition.args || {};
    const fail = (reason, status = "undefined") => ({ status, value: null, reason, revision: doc.revision });
    const ok = (value) => ({ status: "valid", value, reason: null, revision: doc.revision });

    if (op === "freePoint") {
      const x = Number(args.x);
      const y = Number(args.y);
      if (!finite(x) || !finite(y)) return fail("non-finite", "error");
      return ok({ type: "point", x, y, free: true });
    }
    if (op === "pointOn") {
      const host = ins[0];
      if (!host || host.status !== "valid") return fail("host-undefined");
      let t = Number(args.t);
      if (!finite(t)) return fail("bad-parameter", "error");
      const hv = host.value;
      if (hv.type === "segment") {
        t = clamp(t, 0, 1);
        const p = pointOnLine(hv.A, hv.B, t);
        return ok({ type: "point", x: p.x, y: p.y, free: false, t, host: obj.definition.inputs[0] });
      }
      if (hv.type === "line" || hv.type === "ray") {
        if (hv.type === "ray") t = Math.max(0, t);
        const p = pointOnLine(hv.A, hv.B, t);
        return ok({ type: "point", x: p.x, y: p.y, free: false, t, host: obj.definition.inputs[0] });
      }
      if (hv.type === "circle") {
        const p = pointOnCircle({ x: hv.cx, y: hv.cy }, hv.r, t);
        return ok({ type: "point", x: p.x, y: p.y, free: false, t, host: obj.definition.inputs[0] });
      }
      return fail("unsupported-host", "unsupported");
    }
    if (op === "segment" || op === "line" || op === "ray" || op === "vector") {
      const A = pointValue(ins[0]);
      const B = pointValue(ins[1]);
      if (!A || !B) return fail("missing-point");
      const line = lineFromPoints(A, B);
      if (line.status !== "valid") return fail(line.reason);
      return ok({ type: op, A, B, line: line.value });
    }
    if (op === "circleCP") {
      const C = pointValue(ins[0]);
      const P = pointValue(ins[1]);
      const c = circleFromCenterPoint(C, P);
      if (c.status !== "valid") return fail(c.reason);
      return ok({ type: "circle", ...c.value, C, P });
    }
    if (op === "circleCR") {
      const C = pointValue(ins[0]);
      const c = circleFromCenterRadius(C, Number(args.r));
      if (c.status !== "valid") return fail(c.reason);
      return ok({ type: "circle", ...c.value, C });
    }
    if (op === "polygon") {
      const pts = ins.map(pointValue);
      if (pts.some((p) => !p)) return fail("missing-point");
      const st = polygonStatus(pts.map((p, i) => ({ ...p, id: obj.definition.inputs[i] })));
      if (st.status !== "valid") return fail(st.reason);
      return ok({ type: "polygon", pts, area: st.value.area, perimeter: st.value.perimeter });
    }
    if (op === "midpoint") {
      const A = pointValue(ins[0]);
      const B = pointValue(ins[1]);
      if (!A || !B) return fail("missing-point");
      const m = midpoint(A, B);
      return ok({ type: "point", x: m.x, y: m.y, free: false });
    }
    if (op === "parallel" || op === "perpendicular") {
      const P = pointValue(ins[0]);
      const L = lineValue(ins[1]);
      if (!P || !L) return fail("missing-input");
      const line = op === "parallel" ? parallelThrough(P, L) : perpendicularThrough(P, L);
      if (line.status !== "valid") return fail(line.reason);
      const dir = { x: -line.value.b, y: line.value.a };
      const A = P;
      const B = { x: P.x + dir.x, y: P.y + dir.y };
      return ok({ type: "line", A, B, line: line.value });
    }
    if (op === "perpBisector") {
      const A = pointValue(ins[0]);
      const B = pointValue(ins[1]);
      const line = perpendicularBisector(A, B);
      if (line.status !== "valid") return fail(line.reason);
      const M = midpoint(A, B);
      const dir = { x: -line.value.b, y: line.value.a };
      return ok({ type: "line", A: M, B: { x: M.x + dir.x, y: M.y + dir.y }, line: line.value });
    }
    if (op === "intersectLL") {
      const L1 = lineValue(ins[0]);
      const L2 = lineValue(ins[1]);
      const hit = intersectLines(L1, L2);
      if (hit.status !== "valid") return fail(hit.reason);
      return ok({ type: "point", x: hit.value.x, y: hit.value.y, free: false });
    }
    if (op === "intersectLC") {
      const L = lineValue(ins[0]) || lineValue(ins[1]);
      const circ = circleValue(ins[0]) || circleValue(ins[1]);
      if (!L || !circ) {
        const failed = fail("missing-input");
        const lv = prevPoint(prevCache, obj.id);
        if (lv) failed.lastValid = { x: lv.x, y: lv.y };
        return failed;
      }
      const hit = intersectLineCircle(L, circ);
      if (hit.status !== "valid") {
        const failed = fail(hit.reason);
        const lv = prevPoint(prevCache, obj.id);
        if (lv) failed.lastValid = { x: lv.x, y: lv.y };
        return failed;
      }
      return evalIntersectionBranch(obj, hit.value.points, prevCache, "no-intersection");
    }
    if (op === "intersectCC") {
      const c1 = circleValue(ins[0]);
      const c2 = circleValue(ins[1]);
      if (!c1 || !c2) {
        const failed = fail("missing-circle");
        const lv = prevPoint(prevCache, obj.id);
        if (lv) failed.lastValid = { x: lv.x, y: lv.y };
        return failed;
      }
      const hit = intersectCircles(c1, c2);
      if (hit.status !== "valid") {
        const failed = fail(hit.reason);
        const lv = prevPoint(prevCache, obj.id);
        if (lv) failed.lastValid = { x: lv.x, y: lv.y };
        return failed;
      }
      return evalIntersectionBranch(obj, hit.value.points, prevCache, "no-intersection");
    }
    if (op === "angleBisector") {
      const A = pointValue(ins[0]);
      const B = pointValue(ins[1]);
      const C = pointValue(ins[2]);
      const line = angleBisector(A, B, C);
      if (line.status !== "valid") return fail(line.reason);
      return ok({ type: "line", A: line.value.A, B: line.value.B, line: line.value.line });
    }
    if (op === "reflectPointLine") {
      const P = pointValue(ins[0]);
      const L = lineValue(ins[1]);
      if (!P || !L) return fail("missing-input");
      const hit = reflectPointInLine(P, L);
      if (hit.status !== "valid") return fail(hit.reason);
      return ok({ type: "point", x: hit.value.x, y: hit.value.y, free: false });
    }
    if (op === "reflectPointPoint") {
      const P = pointValue(ins[0]);
      const C = pointValue(ins[1]);
      if (!P || !C) return fail("missing-point");
      const hit = reflectPointInPoint(P, C);
      if (hit.status !== "valid") return fail(hit.reason);
      return ok({ type: "point", x: hit.value.x, y: hit.value.y, free: false });
    }
    if (op === "reflectPolygonLine") {
      const poly = polygonValue(ins[0]);
      const L = lineValue(ins[1]);
      if (!poly || !L) return fail("missing-input");
      const made = transformPolygon(poly.pts, (p) => reflectPointInLine(p, L));
      if (made.status !== "valid") return fail(made.reason);
      return ok(made.value);
    }
    if (op === "reflectPolygonPoint") {
      const poly = polygonValue(ins[0]);
      const C = pointValue(ins[1]);
      if (!poly || !C) return fail("missing-input");
      const made = transformPolygon(poly.pts, (p) => reflectPointInPoint(p, C));
      if (made.status !== "valid") return fail(made.reason);
      return ok(made.value);
    }
    if (op === "translatePoint") {
      const P = pointValue(ins[0]);
      const from = pointValue(ins[1]);
      const to = pointValue(ins[2]);
      if (!P || !from || !to) return fail("missing-point");
      const hit = translatePoint(P, from, to);
      if (hit.status !== "valid") return fail(hit.reason);
      return ok({ type: "point", x: hit.value.x, y: hit.value.y, free: false });
    }
    if (op === "translatePolygon") {
      const poly = polygonValue(ins[0]);
      const from = pointValue(ins[1]);
      const to = pointValue(ins[2]);
      if (!poly || !from || !to) return fail("missing-input");
      const made = transformPolygon(poly.pts, (p) => translatePoint(p, from, to));
      if (made.status !== "valid") return fail(made.reason);
      return ok(made.value);
    }
    if (op === "rotatePoint") {
      const P = pointValue(ins[0]);
      const C = pointValue(ins[1]);
      if (!P || !C) return fail("missing-point");
      const hit = rotatePoint(P, C, Number(args.degrees));
      if (hit.status !== "valid") return fail(hit.reason);
      return ok({ type: "point", x: hit.value.x, y: hit.value.y, free: false });
    }
    if (op === "rotatePolygon") {
      const poly = polygonValue(ins[0]);
      const C = pointValue(ins[1]);
      if (!poly || !C) return fail("missing-input");
      const made = transformPolygon(poly.pts, (p) => rotatePoint(p, C, Number(args.degrees)));
      if (made.status !== "valid") return fail(made.reason);
      return ok(made.value);
    }
    if (op === "distance") {
      const A = pointValue(ins[0]);
      const B = pointValue(ins[1]);
      if (!A || !B) return fail("missing-point");
      return ok({ type: "measure", kind: "distance", value: dist(A, B), A, B });
    }
    if (op === "radius") {
      const c = ins[0];
      if (!c || c.status !== "valid" || c.value.type !== "circle") return fail("missing-circle");
      return ok({ type: "measure", kind: "radius", value: c.value.r });
    }
    if (op === "angle") {
      const A = pointValue(ins[0]);
      const B = pointValue(ins[1]);
      const C = pointValue(ins[2]);
      if (!A || !B || !C) return fail("missing-point");
      const ang = angleAt(A, B, C);
      if (ang.status !== "valid") return fail(ang.reason);
      return ok({ type: "measure", kind: "angle", value: ang.value, A, B, C });
    }
    if (op === "area") {
      const src = ins[0];
      if (!src || src.status !== "valid") return fail("missing-source");
      if (src.value.type === "polygon") return ok({ type: "measure", kind: "area", value: src.value.area });
      if (src.value.type === "circle") return ok({ type: "measure", kind: "area", value: src.value.area });
      return fail("unsupported-source", "unsupported");
    }
    if (op === "perimeter") {
      const src = ins[0];
      if (!src || src.status !== "valid") return fail("missing-source");
      if (src.value.type === "polygon") return ok({ type: "measure", kind: "perimeter", value: src.value.perimeter });
      if (src.value.type === "circle") return ok({ type: "measure", kind: "perimeter", value: src.value.circumference });
      return fail("unsupported-source", "unsupported");
    }
    if (op === "slider") {
      const min = Number(args.min);
      const max = Number(args.max);
      const step = Number(args.step);
      let value = Number(args.value);
      if (![min, max, step, value].every(finite) || !(step > 0) || max < min) return fail("bad-slider", "error");
      value = clamp(value, min, max);
      const snapped = min + Math.round((value - min) / step) * step;
      value = clamp(Number(snapped.toFixed(10)), min, max);
      return ok({ type: "scalar", value, min, max, step });
    }
    if (op === "scalarExpr") {
      if (args.error) return fail(args.error, "error");
      const ast = args.ast;
      if (!ast) return fail("bad-ast", "error");
      const env = envFromInputs(obj, ins);
      if (!env.ok) return fail(env.reason);
      const value = evalAst(ast, env.env);
      if (!finite(value)) return fail("undefined");
      return ok({ type: "scalar", value });
    }
    if (op === "functionExpr") {
      if (args.error) return { status: "error", value: { type: "function", ast: args.ast || null, params: {}, source: args.source || "" }, reason: args.error, revision: doc.revision };
      const ast = args.ast;
      if (!ast) return fail("bad-ast", "error");
      const env = envFromInputs(obj, ins);
      if (!env.ok) return fail(env.reason);
      return ok({ type: "function", ast, params: env.env, source: args.source || "", name: obj.label });
    }
    if (op === "scatterData") {
      const points = Array.isArray(args.points) ? args.points.filter((p) => p && finite(Number(p.x)) && finite(Number(p.y))).map((p) => ({ x: Number(p.x), y: Number(p.y) })) : [];
      const regression = linearRegression(points);
      return ok({ type: "scatter", points, regression });
    }
    if (op === "implicitEq") {
      if (args.error) return fail(args.error, "error");
      const env = envFromInputs(obj, ins);
      if (!env.ok) return fail(env.reason);
      const classified = classifyImplicit(args.ast, env.env);
      if (!classified.ok) return fail(classified.reason, "error");
      return ok({ type: "implicit", classified, ast: args.ast, params: env.env, source: args.source || "", name: obj.label });
    }
    if (op === "inequality") {
      if (args.error) return fail(args.error, "error");
      const env = envFromInputs(obj, ins);
      if (!env.ok) return fail(env.reason);
      let classified = args.classified || null;
      if (args.mode === "implicit") {
        classified = classifyImplicit(args.ast, env.env);
        if (!classified.ok) return fail(classified.reason, "error");
      }
      return ok({
        type: "inequality",
        rel: args.rel,
        strict: !!args.strict,
        mode: args.mode,
        ast: args.ast,
        fnAst: args.fnAst || null,
        classified,
        params: env.env,
        source: args.source || "",
        name: obj.label,
      });
    }
    if (op === "cell") {
      const sheet = evalSheet((doc.sheet && doc.sheet.cells) || {}, args.locale || "da");
      if (!sheet.ok) return fail(sheet.reason, "error");
      const value = sheet.values[obj.label];
      return ok({ type: "cell", addr: obj.label, raw: args.raw || "", value });
    }
    if (op === "tangent") {
      const src = ins[0];
      if (!src || src.status !== "valid" || src.value.type !== "function") return fail("missing-function");
      const fn = (x) => evalAst(src.value.ast, { ...src.value.params, x });
      const interval = args.interval || { a: -10, b: 10 };
      const tan = tangentAt(fn, Number(args.x), interval);
      if (!tan.ok) return fail(tan.reason, "error");
      return ok({ type: "tangent", ...tan, sourceId: obj.definition.inputs[0] });
    }
    if (op === "freePoint3") {
      const x = Number(args.x);
      const y = Number(args.y);
      const z = Number(args.z);
      if (![x, y, z].every(finite3)) return fail("non-finite", "error");
      return ok(point3Value({ x, y, z }, { free: true }));
    }
    if (op === "pointOnPlane3") {
      const plane = plane3FromEval(ins[0]);
      if (!plane) return fail("missing-plane");
      const u = Number(args.u);
      const v = Number(args.v);
      const height = Number(args.height);
      if (![u, v, height].every(finite3)) return fail("bad-parameter", "error");
      return ok(point3Value(pointOnDeclaredPlane(plane, u, v, height), { free: false, u, v, height, host: obj.definition.inputs[0] }));
    }
    if (op === "midpoint3") {
      const A = point3FromEval(ins[0]);
      const B = point3FromEval(ins[1]);
      if (!A || !B) return fail("missing-point");
      return ok(point3Value(midpoint3(A, B), { free: false }));
    }
    if (op === "segment3" || op === "line3" || op === "vector3") {
      const A = point3FromEval(ins[0]);
      const B = point3FromEval(ins[1]);
      if (!A || !B) return fail("missing-point");
      if (dist3(A, B) < EPS3) return fail("coincident");
      const dir = sub3(B, A);
      return ok({ type: op, A: clone3(A), B: clone3(B), dx: dir.x, dy: dir.y, dz: dir.z, length: dist3(A, B) });
    }
    if (op === "plane3pts") {
      const A = point3FromEval(ins[0]);
      const B = point3FromEval(ins[1]);
      const C = point3FromEval(ins[2]);
      if (!A || !B || !C) return fail("missing-point");
      const pl = planeFromPoints(A, B, C);
      if (!pl.ok) return fail(pl.reason);
      return ok(pl.value);
    }
    if (op === "planeNormal") {
      const P = point3FromEval(ins[0]);
      if (!P) return fail("missing-point");
      const nx = Number(args.nx);
      const ny = Number(args.ny);
      const nz = Number(args.nz);
      if (![nx, ny, nz].every(finite3)) return fail("bad-normal", "error");
      const pl = planeFromNormalPoint({ x: nx, y: ny, z: nz }, P);
      if (!pl.ok) return fail(pl.reason);
      return ok(pl.value);
    }
    if (op === "distance3") {
      const A = point3FromEval(ins[0]);
      const B = point3FromEval(ins[1]);
      if (!A || !B) return fail("missing-point");
      return ok({ type: "measure", kind: "distance3", value: dist3(A, B) });
    }
    if (op === "cube3" || op === "box3" || op === "sphere3" || op === "cylinder3" || op === "cone3" || op === "pyramid3") {
      return evalSolid3(op, ins, args, fail, ok);
    }
    if (op === "volume3" || op === "surface3") {
      const solid = solid3FromEval(ins[0]);
      if (!solid) return fail("missing-solid");
      const value = op === "volume3" ? solid.volume : solid.surface;
      return ok({ type: "measure", kind: op, value, formula: op === "volume3" ? solid.volumeFormula : solid.surfaceFormula });
    }
    if (op === "surfaceZ") {
      return evalSurfaceZObject(obj, ins, args, fail, ok);
    }
    if (op === "curve3") {
      return evalCurve3(obj, ins, args, fail, ok);
    }
    if (op === "surfacePlaneCut") {
      return evalSurfacePlaneCut(ins, args, fail, ok);
    }
    if (op === "surfaceSample") {
      const surface = surface3FromEval(ins[0]);
      if (!surface) return fail("missing-surface");
      const x = Number(args.x);
      const y = Number(args.y);
      const sampled = sampleSurfacePoint(surface.ast, x, y, surface.domain, surface.params || {});
      if (!sampled.ok) return fail(sampled.reason);
      return ok({ type: "measure", kind: "surfaceSample", value: sampled.z, x, y, z: sampled.z });
    }
    return fail("unknown-op", "unsupported");
  }

  function surfaceEnv(obj, ins) {
    return envFromInputs(obj, ins);
  }

  function evalSurfaceZObject(obj, ins, args, fail, ok) {
    if (args.error) return fail(args.error, "error");
    const ast = args.ast;
    if (!ast) return fail("bad-ast", "error");
    const env = surfaceEnv(obj, ins);
    if (!env.ok) return fail(env.reason);
    const domainN = normalizeDomain(args);
    if (!domainN.ok) return fail(domainN.reason, "error");
    const built = buildSurfaceMesh({
      ast,
      domain: domainN.domain,
      nx: args.nx,
      ny: args.ny,
      resolution: args.resolution,
      adaptive: args.adaptive !== false,
      params: env.env,
    });
    if (!built.ok) return fail(built.reason, built.reason === "cancelled" ? "undefined" : "error");
    return ok({
      type: "surface3",
      ast,
      params: env.env,
      source: args.source || "",
      domain: built.domain,
      nx: built.nx,
      ny: built.ny,
      requested: built.requested,
      adaptive: built.adaptive,
      vertices: built.vertices,
      normals: built.normals,
      indices: built.indices,
      triangles: built.triangles,
      skippedCells: built.skippedCells,
      cells: built.cells,
      holes: built.holes,
      defined: built.defined,
      zmin: built.zmin,
      zmax: built.zmax,
      xs: built.xs,
      ys: built.ys,
      zs: built.zs,
    });
  }

  function evalCurve3(obj, ins, args, fail, ok) {
    if (args.error) return fail(args.error, "error");
    if (!args.xAst || !args.yAst || !args.zAst) return fail("bad-ast", "error");
    const env = surfaceEnv(obj, ins);
    if (!env.ok) return fail(env.reason);
    const sampled = sampleParametricCurve({
      xAst: args.xAst,
      yAst: args.yAst,
      zAst: args.zAst,
      t0: args.t0,
      t1: args.t1,
      n: args.n,
    }, env.env);
    if (!sampled.ok) return fail(sampled.reason, "error");
    return ok({
      type: "curve3",
      kind: "parametric",
      polylines: sampled.polylines,
      samples: sampled.samples,
      holes: sampled.holes,
      t0: sampled.t0,
      t1: sampled.t1,
      n: sampled.n,
      source: { x: args.xSrc || "", y: args.ySrc || "", z: args.zSrc || "" },
    });
  }

  function evalSurfacePlaneCut(ins, args, fail, ok) {
    const surface = surface3FromEval(ins[0]);
    if (!surface) return fail("missing-surface");
    let plane = plane3FromEval(ins[1]);
    if (!plane && args.z != null) plane = planeFromZ(args.z);
    if (!plane) return fail("missing-plane");
    const cut = intersectSurfacePlane(surface, plane);
    if (!cut.ok) return fail(cut.reason, cut.reason === "vertical-plane" ? "unsupported" : "undefined");
    const polylines = cut.segments.map((seg) => seg);
    return ok({
      type: "curve3",
      kind: "plane-cut",
      polylines,
      samples: cut.count,
      holes: 0,
      segments: cut.segments,
    });
  }

  function evalSolid3(op, ins, args, fail, ok) {
    const originPt = point3FromEval(ins[0]);
    const origin = originPt ? { x: originPt.x, y: originPt.y, z: originPt.z } : originFromArgs(args);
    let mesh;
    let params;
    let kind;
    if (op === "cube3") {
      const a = resolveParam(args, ins, "a", originPt ? 1 : 0);
      if (!(a > 0)) return fail("bad-param", "error");
      kind = "cube";
      params = { a };
      mesh = cubeMesh(a, origin);
    } else if (op === "box3") {
      const base = originPt ? 1 : 0;
      const a = resolveParam(args, ins, "a", base);
      const b = resolveParam(args, ins, "b", base + 1);
      const c = resolveParam(args, ins, "c", base + 2);
      if (!(a > 0 && b > 0 && c > 0)) return fail("bad-param", "error");
      kind = "box";
      params = { a, b, c };
      mesh = boxMesh(a, b, c, origin);
    } else if (op === "sphere3") {
      const center = originPt || originFromArgs(args);
      const r = resolveParam(args, ins, "r", originPt ? 1 : 0);
      if (!(r > 0)) return fail("bad-param", "error");
      kind = "sphere";
      params = { r };
      mesh = sphereMesh({ r, center });
    } else if (op === "cylinder3" || op === "cone3") {
      const center = originPt || originFromArgs(args);
      const base = originPt ? 1 : 0;
      const r = resolveParam(args, ins, "r", base);
      const h = resolveParam(args, ins, "h", base + 1);
      if (!(r > 0 && h > 0)) return fail("bad-param", "error");
      const axis = axisFromArgs(args);
      kind = op === "cylinder3" ? "cylinder" : "cone";
      params = { r, h };
      mesh = op === "cylinder3" ? cylinderMesh({ r, h, center, axis }) : coneMesh({ r, h, center, axis });
    } else {
      const a = resolveParam(args, ins, "a", originPt ? 1 : 0);
      const b = resolveParam(args, ins, "b", originPt ? 2 : 1);
      const h = resolveParam(args, ins, "h", originPt ? 3 : 2);
      const ox = finite3(Number(args.ox)) ? Number(args.ox) : 0;
      const oy = finite3(Number(args.oy)) ? Number(args.oy) : 0;
      if (!(a > 0 && b > 0 && h > 0)) return fail("bad-param", "error");
      kind = "pyramid";
      params = { a, b, h, ox, oy };
      mesh = pyramidMesh({ a, b, h, ox, oy, origin });
    }
    const measures = solidMeasures(kind, params, mesh);
    return ok({
      type: "solid3",
      solid: kind,
      params,
      origin,
      vertices: mesh.vertices,
      faces: mesh.faces,
      volume: measures.volume,
      surface: measures.surface,
      volumeFormula: measures.volumeFormula,
      surfaceFormula: measures.surfaceFormula,
      centered: measures.exact !== false,
    });
  }

  function envFromInputs(obj, ins) {
    const env = {};
    const names = obj.definition.args.symbols || [];
    for (let i = 0; i < obj.definition.inputs.length; i++) {
      const ev = ins[i];
      const name = names[i] || (byId(obj.definition.inputs[i]) || {}).label;
      if (!ev || ev.status !== "valid" || !ev.value) return { ok: false, reason: "param-undefined" };
      if (ev.value.type === "scalar") env[name] = ev.value.value;
      else if (ev.value.type === "cell" && finite(Number(ev.value.value))) env[name] = Number(ev.value.value);
      else return { ok: false, reason: "param-undefined" };
    }
    return { ok: true, env };
  }

  function objectsByLabel() {
    const map = new Map();
    for (const o of doc.objects) map.set(o.label, o);
    return map;
  }

  function resolveSymbols(ast, selfName) {
    const symbols = freeSymbols(ast).filter((s) => s !== "x" && s !== "y");
    const unknown = [];
    const inputs = [];
    const names = [];
    const labels = objectsByLabel();
    for (const sym of symbols) {
      if (RESERVED_NAMES.has(sym.toLowerCase()) && sym !== selfName) {
        unknown.push(sym);
        continue;
      }
      const hit = labels.get(sym) || [...labels.values()].find((o) => o.label.toLowerCase() === String(sym).toLowerCase());
      if (!hit || (hit.kind !== "scalar" && hit.kind !== "cell" && hit.definition.op !== "slider" && hit.definition.op !== "scalarExpr" && hit.definition.op !== "cell")) {
        unknown.push(sym);
        continue;
      }
      if (selfName && hit.label === selfName) return { ok: false, reason: "cycle", unknown: [] };
      inputs.push(hit.id);
      names.push(hit.label);
    }
    if (unknown.length) return { ok: false, reason: "unknown-symbol", unknown };
    return { ok: true, inputs, names, symbols };
  }

  function resolveSurfaceSymbols(ast, selfName) {
    const symbols = freeSymbols(ast).filter((s) => {
      const low = String(s).toLowerCase();
      return low !== "x" && low !== "y" && low !== "t";
    });
    const unknown = [];
    const inputs = [];
    const names = [];
    const labels = objectsByLabel();
    for (const sym of symbols) {
      if (RESERVED_NAMES.has(sym.toLowerCase()) && sym !== selfName) {
        unknown.push(sym);
        continue;
      }
      const hit = labels.get(sym) || [...labels.values()].find((o) => o.label.toLowerCase() === String(sym).toLowerCase());
      if (!hit || (hit.kind !== "scalar" && hit.kind !== "cell" && hit.definition.op !== "slider" && hit.definition.op !== "scalarExpr" && hit.definition.op !== "cell")) {
        unknown.push(sym);
        continue;
      }
      if (selfName && hit.label === selfName) return { ok: false, reason: "cycle", unknown: [] };
      inputs.push(hit.id);
      names.push(hit.label);
    }
    if (unknown.length) return { ok: false, reason: "unknown-symbol", unknown };
    return { ok: true, inputs, names, symbols };
  }

  function nextFunctionLabel() {
    const used = new Set(doc.objects.map((o) => o.label));
    for (const name of ["f", "g", "h", "p", "q", "r", "u", "v", "w"]) {
      if (!used.has(name)) return name;
    }
    let n = 1;
    while (used.has("f" + n)) n++;
    return "f" + n;
  }

  function nextSliderLabel() {
    const used = new Set(doc.objects.map((o) => o.label));
    for (let i = 0; i < 26; i++) {
      const lab = String.fromCharCode(97 + i);
      if (lab === "x" || lab === "y" || lab === "e") continue;
      if (!used.has(lab)) return lab;
    }
    let n = 1;
    while (used.has("a" + n)) n++;
    return "a" + n;
  }

  function evalAll() {
    const prev = cache;
    cache = new Map();
    const order = topo();
    if (!order) {
      for (const o of doc.objects) cache.set(o.id, { status: "error", value: null, reason: "cycle", revision: doc.revision });
      return cache;
    }
    for (const id of order) cache.set(id, evalObject(byId(id), prev));
    return cache;
  }

  function evalDirty(seedIds) {
    const order = topo();
    if (!order) return evalAll();
    const prev = new Map(cache);
    const dirty = new Set(seedIds);
    const rev = reverseIndex();
    const walk = (id) => {
      for (const d of rev.get(id) || []) {
        if (dirty.has(d)) continue;
        dirty.add(d);
        walk(d);
      }
    };
    seedIds.forEach(walk);
    for (const id of order) {
      if (dirty.has(id) || !cache.has(id)) cache.set(id, evalObject(byId(id), prev));
    }
    for (const id of [...cache.keys()]) if (!byId(id)) cache.delete(id);
    return cache;
  }

  function freeSources(id, seen = new Set()) {
    if (seen.has(id)) return [];
    seen.add(id);
    const obj = byId(id);
    if (!obj) return [];
    if (obj.definition.op === "freePoint" || obj.definition.op === "pointOn") return [obj];
    return obj.definition.inputs.flatMap((inp) => freeSources(inp, seen));
  }

  function figureClosure(id) {
    const owned = new Set();
    const addAncestors = (x) => {
      if (owned.has(x)) return;
      const obj = byId(x);
      if (!obj) return;
      owned.add(x);
      for (const inp of obj.definition.inputs) addAncestors(inp);
    };
    addAncestors(id);
    for (const d of descendants(id)) owned.add(d);
    return owned;
  }

  function translationPlan(id) {
    const obj = byId(id);
    if (!obj) return { ok: false, reason: "missing" };
    const sources = freeSources(id);
    if (!sources.length) return { ok: false, reason: "no-free-inputs" };
    if (sources.some((o) => o.style.locked)) return { ok: false, reason: "locked" };
    if (sources.some((o) => o.definition.op !== "freePoint")) return { ok: false, reason: "constrained-inputs" };
    const owned = figureClosure(id);
    for (const src of sources) {
      for (const dep of descendants(src.id)) {
        if (!owned.has(dep)) return { ok: false, reason: "shared-inputs" };
      }
    }
    return { ok: true, sources };
  }

  function nextLabel(kind) {
    const used = new Set(doc.objects.map((o) => o.label));
    if (kind === "point" || kind === "point3") {
      for (let i = 0; i < 26; i++) {
        const lab = String.fromCharCode(65 + i);
        if (!used.has(lab)) return lab;
      }
      let n = 1;
      while (used.has("P" + n)) n++;
      return "P" + n;
    }
    if (kind === "function") return nextFunctionLabel();
    if (kind === "scalar") return nextSliderLabel();
    if (kind === "scatter") {
      let n = 1;
      while (used.has("data" + n)) n++;
      return "data" + n;
    }
    if (kind === "implicit" || kind === "inequality" || kind === "tangent") {
      let n = 1;
      const prefix = kind === "implicit" ? "imp" : kind === "inequality" ? "ineq" : "tan";
      while (used.has(prefix + n)) n++;
      return prefix + n;
    }
    const prefix = kind === "measure" ? "m" : kind === "polygon" ? "poly" : kind === "circle" ? "c" : kind === "plane3" ? "pl" : kind === "solid3" ? "s" : kind === "surface3" ? "sf" : kind === "curve3" ? "cv" : "l";
    let n = 1;
    while (used.has(prefix + n)) n++;
    return prefix + n;
  }

  function pushUndo() {
    undoSt.push(clone(doc));
    if (undoSt.length > 80) undoSt.shift();
    redoSt = [];
  }

  function addObject(partial, { record = true } = {}) {
    const inputs = (partial.definition && partial.definition.inputs) || [];
    const id = partial.id || uid("o", doc.nextSeq);
    if (wouldCycle(id, inputs)) return { ok: false, reason: "cycle" };
    for (const inp of inputs) if (!byId(inp)) return { ok: false, reason: "missing-input" };
    const label = partial.label || nextLabel(partial.kind);
    if (doc.objects.some((o) => o.label === label)) return { ok: false, reason: "duplicate-label" };
    if (record && !inTx) pushUndo();
    doc.nextSeq += 1;
    const obj = {
      id,
      kind: partial.kind,
      label,
      definition: { op: partial.definition.op, inputs: inputs.slice(), args: { ...(partial.definition.args || {}) } },
      style: { ...defaultStyle(partial.kind, doc.nextSeq), ...(partial.style || {}) },
    };
    doc.objects.push(obj);
    doc.revision += 1;
    evalAll();
    notify();
    return { ok: true, id, object: obj, evaluation: cache.get(id) };
  }

  function transact(mutator) {
    const before = clone(doc);
    const undoBefore = undoSt.slice();
    const redoBefore = redoSt.slice();
    pushUndo();
    inTx = true;
    try {
      const result = mutator();
      if (result && result.ok === false) {
        doc = before;
        undoSt = undoBefore;
        redoSt = redoBefore;
        evalAll();
        return result;
      }
      doc.revision += 1;
      evalAll();
      notify();
      return result || { ok: true };
    } catch (err) {
      doc = before;
      undoSt = undoBefore;
      redoSt = redoBefore;
      evalAll();
      return { ok: false, reason: String(err && err.message ? err.message : err) };
    } finally {
      inTx = false;
    }
  }

  evalAll();

  function setSliderValue(id, value, { record = true } = {}) {
    const obj = byId(id);
    if (!obj || obj.definition.op !== "slider") return { ok: false, reason: "not-slider" };
    if (record && !inTx) pushUndo();
    obj.definition.args.value = Number(value);
    obj.definition.args.value = clamp(obj.definition.args.value, obj.definition.args.min, obj.definition.args.max);
    doc.revision += 1;
    evalDirty([id]);
    notify();
    return { ok: true, evaluation: cache.get(id), id };
  }

  function labelTaken(label, exceptId) {
    return doc.objects.some((o) => o.id !== exceptId && o.label === label);
  }

  function validGraphLabel(label) {
    const name = String(label == null ? "" : label).trim();
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) return { ok: false, reason: "bad-name" };
    if (name.toLowerCase() === "x" || name.toLowerCase() === "y") return { ok: false, reason: "reserved-name" };
    return { ok: true, label: name };
  }

  function rewriteGraphSource(obj, newLabel) {
    const raw = String((obj.definition.args && obj.definition.args.source) || "").trim();
    if (obj.kind === "implicit" || obj.kind === "inequality") return raw;
    if (obj.kind === "function" || obj.definition.op === "functionExpr") {
      const fn = raw.match(/^([A-Za-z][A-Za-z0-9_]*)\s*\(\s*x\s*\)\s*=\s*(.+)$/i);
      if (fn) return newLabel + "(x)=" + fn[2].trim();
      const yeq = raw.match(/^y\s*=\s*(.+)$/i);
      if (yeq) return newLabel + "(x)=" + yeq[1].trim();
      if (raw) return newLabel + "(x)=" + raw;
      return newLabel + "(x)=";
    }
    const assign = raw.match(/^([A-Za-z][A-Za-z0-9_]*)\s*=\s*(.+)$/);
    if (assign) return newLabel + "=" + assign[2].trim();
    if (obj.definition.op === "slider") return newLabel + "=" + obj.definition.args.value;
    return raw || newLabel;
  }

  function ensureSheet() {
    if (!doc.sheet || typeof doc.sheet !== "object") doc.sheet = emptySheet();
    if (!doc.sheet.cells) doc.sheet.cells = {};
    doc.sheet.cols = SHEET_COLS;
    doc.sheet.rows = SHEET_ROWS;
    return doc.sheet;
  }

  function cellObject(addr) {
    return doc.objects.find((o) => o.kind === "cell" && o.label === addr);
  }

  function syncCellObjects(locale = "da") {
    ensureSheet();
    const wanted = new Set(Object.keys(doc.sheet.cells));
    for (const addr of wanted) {
      const raw = doc.sheet.cells[addr].raw;
      const classified = classifyCellRaw(raw, locale);
      const refs = classified.ok && classified.kind === "formula" ? classified.refs.map((r) => r.addr) : [];
      for (const ref of refs) {
        if (!doc.sheet.cells[ref]) doc.sheet.cells[ref] = { raw: "" };
        wanted.add(ref);
      }
    }
    for (const addr of [...wanted]) {
      if (!cellObject(addr)) {
        addObject({
          kind: "cell",
          label: addr,
          definition: { op: "cell", inputs: [], args: { raw: (doc.sheet.cells[addr] && doc.sheet.cells[addr].raw) || "", locale } },
        }, { record: false });
      }
    }
    for (const obj of doc.objects.filter((o) => o.kind === "cell")) {
      if (!wanted.has(obj.label) && !(doc.sheet.cells[obj.label] && String(doc.sheet.cells[obj.label].raw || "").trim())) {
        doc.objects = doc.objects.filter((o) => o.id !== obj.id);
      }
    }
    for (const obj of doc.objects.filter((o) => o.kind === "cell")) {
      const raw = (doc.sheet.cells[obj.label] && doc.sheet.cells[obj.label].raw) || "";
      const classified = classifyCellRaw(raw, locale);
      const inputs = [];
      if (classified.ok && classified.kind === "formula") {
        for (const ref of classified.refs) {
          const hit = cellObject(ref.addr);
          if (hit) inputs.push(hit.id);
        }
      }
      obj.definition = { op: "cell", inputs, args: { raw, locale } };
    }
  }

  function inequalitySpec(parsed, locale) {
    const leftSyms = freeSymbols(parsed.leftAst);
    const rightSyms = freeSymbols(parsed.rightAst);
    const leftIsY = parsed.leftAst && parsed.leftAst.k === "sym" && parsed.leftAst.v === "y";
    const rightIsY = parsed.rightAst && parsed.rightAst.k === "sym" && parsed.rightAst.v === "y";
    if (leftIsY && !rightSyms.includes("y")) {
      return { mode: "function", fnAst: parsed.rightAst, rel: parsed.rel, ast: parsed.ast, symbolsAst: parsed.rightAst };
    }
    if (rightIsY && !leftSyms.includes("y")) {
      const flip = { "<": ">", ">": "<", "<=": ">=", ">=": "<=" };
      return { mode: "function", fnAst: parsed.leftAst, rel: flip[parsed.rel], ast: parsed.ast, symbolsAst: parsed.leftAst };
    }
    const classified = classifyImplicit(parsed.ast, {});
    const symbols = freeSymbols(parsed.ast).filter((s) => s !== "x" && s !== "y");
    if (!classified.ok && symbols.length === 0) return classified;
    return { mode: "implicit", classified: classified.ok ? classified : null, rel: parsed.rel, ast: parsed.ast, symbolsAst: parsed.ast };
  }

  function redefineGraph(id, definition, extra = {}) {
    const obj = byId(id);
    if (!obj) return { ok: false, reason: "missing" };
    if (wouldCycle(id, definition.inputs || [])) return { ok: false, reason: "cycle" };
    for (const inp of definition.inputs || []) if (!byId(inp)) return { ok: false, reason: "missing-input" };
    if (extra.label && extra.label !== obj.label && labelTaken(extra.label, id)) {
      return { ok: false, reason: "duplicate-label" };
    }
    const before = clone(doc);
    pushUndo();
    obj.definition = { op: definition.op, inputs: (definition.inputs || []).slice(), args: { ...(definition.args || {}) } };
    if (extra.label) obj.label = extra.label;
    doc.revision += 1;
    evalAll();
    if (!topo() || objectsHaveCycle(doc.objects)) {
      doc = before;
      undoSt.pop();
      evalAll();
      return { ok: false, reason: "cycle" };
    }
    notify();
    return { ok: true, id, evaluation: cache.get(id) };
  }

  const api = {
    getDocument: () => clone(doc),
    peekDocument: () => doc,
    getCache: () => cache,
    getEval,
    snapshot,
    subscribe(fn) {
      listeners.push(fn);
      return () => {
        listeners = listeners.filter((x) => x !== fn);
      };
    },
    descendants,
    byId,
    addFreePoint(x, y, extra = {}) {
      return addObject({ kind: "point", definition: { op: "freePoint", inputs: [], args: { x, y } }, ...extra });
    },
    addFreePoint3(x, y, z, extra = {}) {
      return addObject({ kind: "point3", definition: { op: "freePoint3", inputs: [], args: { x, y, z } }, ...extra });
    },
    addPointOnPlane3(planeId, u, v, height, extra = {}) {
      return addObject({ kind: "point3", definition: { op: "pointOnPlane3", inputs: [planeId], args: { u, v, height } }, ...extra });
    },
    addMidpoint3(a, b, extra = {}) {
      return addObject({ kind: "point3", definition: { op: "midpoint3", inputs: [a, b], args: {} }, ...extra });
    },
    addSegment3(a, b, extra = {}) {
      return addObject({ kind: "segment3", definition: { op: "segment3", inputs: [a, b], args: {} }, ...extra });
    },
    addLine3(a, b, extra = {}) {
      return addObject({ kind: "line3", definition: { op: "line3", inputs: [a, b], args: {} }, ...extra });
    },
    addVector3(a, b, extra = {}) {
      return addObject({ kind: "vector3", definition: { op: "vector3", inputs: [a, b], args: {} }, ...extra });
    },
    addPlane3Pts(a, b, c, extra = {}) {
      return addObject({ kind: "plane3", definition: { op: "plane3pts", inputs: [a, b, c], args: {} }, ...extra });
    },
    addPlaneNormal(pointId, nx, ny, nz, extra = {}) {
      return addObject({ kind: "plane3", definition: { op: "planeNormal", inputs: [pointId], args: { nx, ny, nz } }, ...extra });
    },
    addDistance3(a, b, extra = {}) {
      return addObject({ kind: "measure", definition: { op: "distance3", inputs: [a, b], args: {} }, ...extra });
    },
    addCube3(a, extra = {}) {
      const inputs = extra.inputs || [];
      const args = { a, ...(extra.args || {}) };
      return addObject({ kind: "solid3", definition: { op: "cube3", inputs, args }, label: extra.label, style: extra.style });
    },
    addBox3(a, b, c, extra = {}) {
      const inputs = extra.inputs || [];
      const args = { a, b, c, ...(extra.args || {}) };
      return addObject({ kind: "solid3", definition: { op: "box3", inputs, args }, label: extra.label, style: extra.style });
    },
    addSphere3(r, extra = {}) {
      const inputs = extra.inputs || [];
      const args = { r, ...(extra.args || {}) };
      return addObject({ kind: "solid3", definition: { op: "sphere3", inputs, args }, label: extra.label, style: extra.style });
    },
    addCylinder3(r, h, extra = {}) {
      const inputs = extra.inputs || [];
      const args = { r, h, ax: 0, ay: 0, az: 1, ...(extra.args || {}) };
      return addObject({ kind: "solid3", definition: { op: "cylinder3", inputs, args }, label: extra.label, style: extra.style });
    },
    addCone3(r, h, extra = {}) {
      const inputs = extra.inputs || [];
      const args = { r, h, ax: 0, ay: 0, az: 1, ...(extra.args || {}) };
      return addObject({ kind: "solid3", definition: { op: "cone3", inputs, args }, label: extra.label, style: extra.style });
    },
    addPyramid3(a, b, h, extra = {}) {
      const inputs = extra.inputs || [];
      const args = { a, b, h, ox: 0, oy: 0, ...(extra.args || {}) };
      return addObject({ kind: "solid3", definition: { op: "pyramid3", inputs, args }, label: extra.label, style: extra.style });
    },
    addVolume3(id, extra = {}) {
      return addObject({ kind: "measure", definition: { op: "volume3", inputs: [id], args: {} }, ...extra });
    },
    addSurface3(id, extra = {}) {
      return addObject({ kind: "measure", definition: { op: "surface3", inputs: [id], args: {} }, ...extra });
    },
    addSurfaceZ(source, extra = {}) {
      const locale = extra.locale || "da";
      const parsed = parseSurfaceSource(source, locale);
      if (!parsed.ok) return { ok: false, reason: parsed.reason, parsed };
      const resolved = resolveSurfaceSymbols(parsed.ast, extra.label || null);
      if (!resolved.ok) return resolved;
      const domainN = normalizeDomain(extra.domain || extra);
      if (!domainN.ok) return { ok: false, reason: domainN.reason };
      const res = clampRes(extra.resolution != null ? extra.resolution : extra.nx != null ? extra.nx : SURFACE_DEFAULT_RES);
      return addObject({
        kind: "surface3",
        label: extra.label,
        style: extra.style,
        definition: {
          op: "surfaceZ",
          inputs: resolved.inputs,
          args: {
            source: parsed.source,
            ast: parsed.ast,
            symbols: resolved.names,
            locale,
            xmin: domainN.domain.xmin,
            xmax: domainN.domain.xmax,
            ymin: domainN.domain.ymin,
            ymax: domainN.domain.ymax,
            nx: res,
            ny: res,
            resolution: res,
            adaptive: extra.adaptive !== false,
          },
        },
      });
    },
    setSurfaceZ(id, patch = {}, { record = true } = {}) {
      const obj = byId(id);
      if (!obj || obj.definition.op !== "surfaceZ") return { ok: false, reason: "not-surface" };
      const args = { ...obj.definition.args };
      if (patch.source != null) {
        const parsed = parseSurfaceSource(patch.source, patch.locale || args.locale || "da");
        if (!parsed.ok) return { ok: false, reason: parsed.reason };
        const resolved = resolveSurfaceSymbols(parsed.ast, obj.label);
        if (!resolved.ok) return resolved;
        args.source = parsed.source;
        args.ast = parsed.ast;
        args.symbols = resolved.names;
        obj.definition.inputs = resolved.inputs;
      }
      if (patch.xmin != null || patch.xmax != null || patch.ymin != null || patch.ymax != null || patch.domain) {
        const domainN = normalizeDomain({
          xmin: patch.xmin != null ? patch.xmin : args.xmin,
          xmax: patch.xmax != null ? patch.xmax : args.xmax,
          ymin: patch.ymin != null ? patch.ymin : args.ymin,
          ymax: patch.ymax != null ? patch.ymax : args.ymax,
          ...(patch.domain || {}),
        });
        if (!domainN.ok) return { ok: false, reason: domainN.reason };
        args.xmin = domainN.domain.xmin;
        args.xmax = domainN.domain.xmax;
        args.ymin = domainN.domain.ymin;
        args.ymax = domainN.domain.ymax;
      }
      if (patch.resolution != null || patch.nx != null) {
        const res = clampRes(patch.resolution != null ? patch.resolution : patch.nx);
        args.nx = res;
        args.ny = res;
        args.resolution = res;
      }
      if (patch.adaptive != null) args.adaptive = !!patch.adaptive;
      if (record && !inTx) pushUndo();
      obj.definition.args = args;
      doc.revision += 1;
      evalDirty([id]);
      notify();
      return { ok: true, evaluation: cache.get(id) };
    },
    addSurfaceSample(surfaceId, x, y, extra = {}) {
      return addObject({
        kind: "measure",
        label: extra.label,
        definition: { op: "surfaceSample", inputs: [surfaceId], args: { x: Number(x), y: Number(y) } },
      });
    },
    addCurve3(spec, extra = {}) {
      const locale = extra.locale || "da";
      const parsed = parseParametricSource(spec, locale);
      if (!parsed.ok) return { ok: false, reason: parsed.reason };
      const fakeAst = { k: "+", a: parsed.xAst, b: { k: "+", a: parsed.yAst, b: parsed.zAst } };
      const resolved = resolveSurfaceSymbols(fakeAst, extra.label || null);
      if (!resolved.ok) return resolved;
      const t0 = extra.t0 != null ? Number(extra.t0) : 0;
      const t1 = extra.t1 != null ? Number(extra.t1) : Math.PI * 2;
      const n = extra.n != null ? Number(extra.n) : 160;
      return addObject({
        kind: "curve3",
        label: extra.label,
        style: extra.style,
        definition: {
          op: "curve3",
          inputs: resolved.inputs,
          args: {
            xSrc: parsed.xSrc,
            ySrc: parsed.ySrc,
            zSrc: parsed.zSrc,
            xAst: parsed.xAst,
            yAst: parsed.yAst,
            zAst: parsed.zAst,
            symbols: resolved.names,
            locale,
            t0,
            t1,
            n,
          },
        },
      });
    },
    addSurfacePlaneCut(surfaceId, planeId, extra = {}) {
      const inputs = planeId ? [surfaceId, planeId] : [surfaceId];
      return addObject({
        kind: "curve3",
        label: extra.label,
        style: extra.style,
        definition: { op: "surfacePlaneCut", inputs, args: { z: extra.z != null ? Number(extra.z) : 1 } },
      });
    },
    setSolidParam(id, key, value, { record = true } = {}) {
      const obj = byId(id);
      if (!obj || obj.kind !== "solid3") return { ok: false, reason: "not-solid" };
      if (!finite3(Number(value))) return { ok: false, reason: "non-finite" };
      if (record && !inTx) pushUndo();
      obj.definition.args[key] = Number(value);
      doc.revision += 1;
      evalDirty([id]);
      notify();
      return { ok: true, evaluation: cache.get(id) };
    },
    moveFreePoint3(id, x, y, z, { record = true } = {}) {
      const obj = byId(id);
      if (!obj) return { ok: false, reason: "missing" };
      if (obj.style.locked) return { ok: false, reason: "locked" };
      if (![x, y, z].every(finite3)) return { ok: false, reason: "non-finite" };
      if (obj.definition.op === "freePoint3") {
        if (record && !inTx) pushUndo();
        obj.definition.args.x = x;
        obj.definition.args.y = y;
        obj.definition.args.z = z;
        doc.revision += 1;
        evalDirty([id]);
        notify();
        return { ok: true };
      }
      if (obj.definition.op === "pointOnPlane3") {
        const host = getEval(obj.definition.inputs[0]);
        const plane = plane3FromEval(host);
        if (!plane) return { ok: false, reason: "host-undefined" };
        const uv = planeUV(plane, { x, y, z });
        if (record && !inTx) pushUndo();
        obj.definition.args.u = uv.u;
        obj.definition.args.v = uv.v;
        doc.revision += 1;
        evalDirty([id]);
        notify();
        return { ok: true };
      }
      return { ok: false, reason: "dependent-point" };
    },
    addPointOn(hostId, t) {
      return addObject({ kind: "point", definition: { op: "pointOn", inputs: [hostId], args: { t } } });
    },
    addSegment(a, b) {
      return addObject({ kind: "segment", definition: { op: "segment", inputs: [a, b], args: {} } });
    },
    addLine(a, b) {
      return addObject({ kind: "line", definition: { op: "line", inputs: [a, b], args: {} } });
    },
    addRay(a, b) {
      return addObject({ kind: "ray", definition: { op: "ray", inputs: [a, b], args: {} } });
    },
    addVector(a, b) {
      return addObject({ kind: "vector", definition: { op: "vector", inputs: [a, b], args: {} } });
    },
    addCircleCP(c, p) {
      return addObject({ kind: "circle", definition: { op: "circleCP", inputs: [c, p], args: {} } });
    },
    addCircleCR(c, r) {
      return addObject({ kind: "circle", definition: { op: "circleCR", inputs: [c], args: { r } } });
    },
    addPolygon(ids) {
      return addObject({ kind: "polygon", definition: { op: "polygon", inputs: ids.slice(), args: {} } });
    },
    addMidpoint(a, b) {
      return addObject({ kind: "point", definition: { op: "midpoint", inputs: [a, b], args: {} } });
    },
    addParallel(p, line) {
      return addObject({ kind: "line", definition: { op: "parallel", inputs: [p, line], args: {} } });
    },
    addPerpendicular(p, line) {
      return addObject({ kind: "line", definition: { op: "perpendicular", inputs: [p, line], args: {} } });
    },
    addPerpBisector(a, b) {
      return addObject({ kind: "line", definition: { op: "perpBisector", inputs: [a, b], args: {} } });
    },
    addIntersect(l1, l2) {
      return addObject({ kind: "point", definition: { op: "intersectLL", inputs: [l1, l2], args: {} } });
    },
    addIntersectLC(lineId, circleId) {
      const run = () => {
        const a = addObject({ kind: "point", definition: { op: "intersectLC", inputs: [lineId, circleId], args: { branch: 0 } } }, { record: false });
        if (!a.ok) return a;
        const b = addObject({ kind: "point", definition: { op: "intersectLC", inputs: [lineId, circleId], args: { branch: 1 } } }, { record: false });
        if (!b.ok) return b;
        return { ok: true, ids: [a.id, b.id], objects: [a.object, b.object], evaluations: [cache.get(a.id), cache.get(b.id)] };
      };
      return inTx ? run() : transact(run);
    },
    addIntersectCC(c1, c2) {
      const run = () => {
        const a = addObject({ kind: "point", definition: { op: "intersectCC", inputs: [c1, c2], args: { branch: 0 } } }, { record: false });
        if (!a.ok) return a;
        const b = addObject({ kind: "point", definition: { op: "intersectCC", inputs: [c1, c2], args: { branch: 1 } } }, { record: false });
        if (!b.ok) return b;
        return { ok: true, ids: [a.id, b.id], objects: [a.object, b.object], evaluations: [cache.get(a.id), cache.get(b.id)] };
      };
      return inTx ? run() : transact(run);
    },
    addAngleBisector(a, b, c) {
      return addObject({ kind: "line", definition: { op: "angleBisector", inputs: [a, b, c], args: {} } });
    },
    addReflectPointLine(p, line) {
      return addObject({ kind: "point", definition: { op: "reflectPointLine", inputs: [p, line], args: {} } });
    },
    addReflectPointPoint(p, center) {
      return addObject({ kind: "point", definition: { op: "reflectPointPoint", inputs: [p, center], args: {} } });
    },
    addReflectPolygonLine(poly, line) {
      return addObject({ kind: "polygon", definition: { op: "reflectPolygonLine", inputs: [poly, line], args: {} } });
    },
    addReflectPolygonPoint(poly, center) {
      return addObject({ kind: "polygon", definition: { op: "reflectPolygonPoint", inputs: [poly, center], args: {} } });
    },
    addTranslatePoint(p, from, to) {
      return addObject({ kind: "point", definition: { op: "translatePoint", inputs: [p, from, to], args: {} } });
    },
    addTranslatePolygon(poly, from, to) {
      return addObject({ kind: "polygon", definition: { op: "translatePolygon", inputs: [poly, from, to], args: {} } });
    },
    addRotatePoint(p, center, degrees) {
      return addObject({ kind: "point", definition: { op: "rotatePoint", inputs: [p, center], args: { degrees } } });
    },
    addRotatePolygon(poly, center, degrees) {
      return addObject({ kind: "polygon", definition: { op: "rotatePolygon", inputs: [poly, center], args: { degrees } } });
    },
    addDistance(a, b) {
      return addObject({ kind: "measure", definition: { op: "distance", inputs: [a, b], args: {} } });
    },
    addRadius(c) {
      return addObject({ kind: "measure", definition: { op: "radius", inputs: [c], args: {} } });
    },
    addAngle(a, b, c) {
      return addObject({ kind: "measure", definition: { op: "angle", inputs: [a, b, c], args: {} } });
    },
    addArea(id) {
      return addObject({ kind: "measure", definition: { op: "area", inputs: [id], args: {} } });
    },
    addPerimeter(id) {
      return addObject({ kind: "measure", definition: { op: "perimeter", inputs: [id], args: {} } });
    },
    addSlider(name, value, extra = {}) {
      const label = name || nextSliderLabel();
      const min = extra.min != null ? Number(extra.min) : Math.min(-10, Number(value) - 5);
      const max = extra.max != null ? Number(extra.max) : Math.max(10, Number(value) + 5);
      const step = extra.step != null ? Number(extra.step) : 0.1;
      return addObject({
        kind: "scalar",
        label,
        definition: { op: "slider", inputs: [], args: { value: Number(value), min, max, step } },
        style: extra.style,
      });
    },
    setSlider(id, patch, { record = true } = {}) {
      const obj = byId(id);
      if (!obj || obj.definition.op !== "slider") return { ok: false, reason: "not-slider" };
      if (record && !inTx) pushUndo();
      const args = obj.definition.args;
      if (patch.min != null) args.min = Number(patch.min);
      if (patch.max != null) args.max = Number(patch.max);
      if (patch.step != null) args.step = Number(patch.step);
      if (patch.value != null) args.value = Number(patch.value);
      if (!(args.step > 0) || args.max < args.min) {
        return { ok: false, reason: "bad-slider" };
      }
      args.value = clamp(args.value, args.min, args.max);
      doc.revision += 1;
      evalDirty([id]);
      notify();
      return { ok: true, evaluation: cache.get(id) };
    },
    addScatter(points, extra = {}) {
      return addObject({
        kind: "scatter",
        label: extra.label,
        definition: { op: "scatterData", inputs: [], args: { points: (points || []).map((p) => ({ x: Number(p.x), y: Number(p.y) })) } },
        style: extra.style,
      });
    },
    setScatterPoints(id, points) {
      const obj = byId(id);
      if (!obj || obj.definition.op !== "scatterData") return { ok: false, reason: "not-scatter" };
      pushUndo();
      obj.definition.args.points = (points || []).map((p) => ({ x: Number(p.x), y: Number(p.y) }));
      doc.revision += 1;
      evalDirty([id]);
      notify();
      return { ok: true, evaluation: cache.get(id) };
    },
    addGraphRow(source, locale = "da", extra = {}) {
      const parsed = parseRow(source, locale);
      if (!parsed.ok) {
        if (extra.keepInvalid) {
          const label = extra.label || nextFunctionLabel();
          return addObject({
            kind: "function",
            label,
            definition: { op: "functionExpr", inputs: [], args: { source, ast: null, error: parsed.reason, symbols: [] } },
          });
        }
        return { ok: false, reason: parsed.reason, parsed };
      }
      if (parsed.kind === "implicit") {
        const resolved = resolveSymbols(parsed.ast, extra.label || null);
        if (!resolved.ok) return resolved;
        const classified = classifyImplicit(parsed.ast, {});
        if (!classified.ok && resolved.inputs.length === 0) return classified;
        return addObject({
          kind: "implicit",
          label: extra.label,
          definition: { op: "implicitEq", inputs: resolved.inputs, args: { ast: parsed.ast, source, symbols: resolved.names } },
          style: extra.style,
        });
      }
      if (parsed.kind === "inequality") {
        const spec = inequalitySpec(parsed);
        if (!spec.mode) return spec;
        const resolved = resolveSymbols(spec.symbolsAst, extra.label || null);
        if (!resolved.ok) return resolved;
        return addObject({
          kind: "inequality",
          label: extra.label,
          definition: {
            op: "inequality",
            inputs: resolved.inputs,
            args: {
              ast: parsed.ast,
              source,
              symbols: resolved.names,
              rel: spec.rel,
              strict: parsed.strict,
              mode: spec.mode,
              fnAst: spec.fnAst || null,
              classified: spec.classified || null,
            },
          },
          style: extra.style,
        });
      }
      if (parsed.kind === "slider") {
        const value = evalAst(parsed.ast, {});
        if (!finite(value)) return { ok: false, reason: "bad-slider-value" };
        const existing = doc.objects.find((o) => o.label === parsed.name);
        if (existing) {
          if (existing.definition.op !== "slider") return { ok: false, reason: "duplicate-label" };
          return setSliderValue(existing.id, value);
        }
        return addObject({
          kind: "scalar",
          label: parsed.name,
          definition: { op: "slider", inputs: [], args: { value, min: extra.min ?? Math.min(-10, value - 5), max: extra.max ?? Math.max(10, value + 5), step: extra.step ?? 0.1, source } },
        });
      }
      if (parsed.kind === "scalar") {
        const resolved = resolveSymbols(parsed.ast, parsed.name);
        if (!resolved.ok) return resolved;
        const existing = doc.objects.find((o) => o.label === parsed.name);
        if (existing) {
          return redefineGraph(existing.id, { op: "scalarExpr", inputs: resolved.inputs, args: { ast: parsed.ast, source, symbols: resolved.names } });
        }
        const added = addObject({
          kind: "scalar",
          label: parsed.name,
          definition: { op: "scalarExpr", inputs: resolved.inputs, args: { ast: parsed.ast, source, symbols: resolved.names } },
        });
        if (!added.ok) return added;
        if (wouldCycle(added.id, resolved.inputs) || objectsHaveCycle(doc.objects)) {
          doc.objects = doc.objects.filter((o) => o.id !== added.id);
          evalAll();
          return { ok: false, reason: "cycle" };
        }
        return added;
      }
      const resolved = resolveSymbols(parsed.ast, parsed.name);
      if (!resolved.ok) return resolved;
      const label = parsed.name || extra.label || nextFunctionLabel();
      const existing = parsed.name ? doc.objects.find((o) => o.label === parsed.name) : null;
      if (existing) {
        if (existing.kind !== "function") return { ok: false, reason: "duplicate-label" };
        return redefineGraph(existing.id, { op: "functionExpr", inputs: resolved.inputs, args: { ast: parsed.ast, source, symbols: resolved.names } });
      }
      return addObject({
        kind: "function",
        label,
        definition: { op: "functionExpr", inputs: resolved.inputs, args: { ast: parsed.ast, source, symbols: resolved.names } },
        style: extra.style,
      });
    },
    updateGraphRow(id, source, locale = "da") {
      const obj = byId(id);
      if (!obj) return { ok: false, reason: "missing" };
      const parsed = parseRow(source, locale);
      if (!parsed.ok) {
        pushUndo();
        obj.definition.args.source = source;
        obj.definition.args.error = parsed.reason;
        doc.revision += 1;
        evalAll();
        notify();
        return { ok: false, reason: parsed.reason, kept: true };
      }
      if (obj.definition.op === "slider") {
        if (parsed.kind !== "slider" && parsed.kind !== "scalar") return { ok: false, reason: "expected-slider" };
        if (parsed.kind === "slider") {
          const value = evalAst(parsed.ast, {});
          obj.definition.args.source = source;
          return setSliderValue(id, value);
        }
        const resolved = resolveSymbols(parsed.ast, obj.label);
        if (!resolved.ok) return resolved;
        return redefineGraph(id, { op: "scalarExpr", inputs: resolved.inputs, args: { ast: parsed.ast, source, symbols: resolved.names } });
      }
      if (obj.kind === "scalar") {
        const resolved = resolveSymbols(parsed.ast, obj.label);
        if (!resolved.ok) return resolved;
        return redefineGraph(id, { op: parsed.kind === "slider" ? "slider" : "scalarExpr", inputs: resolved.inputs, args: parsed.kind === "slider" ? { value: evalAst(parsed.ast, {}), min: obj.definition.args.min ?? -10, max: obj.definition.args.max ?? 10, step: obj.definition.args.step ?? 0.1, source } : { ast: parsed.ast, source, symbols: resolved.names } });
      }
      if (obj.kind === "implicit" || obj.kind === "inequality") {
        if (parsed.kind === "implicit" && obj.kind === "implicit") {
          const resolved = resolveSymbols(parsed.ast, obj.label);
          if (!resolved.ok) return resolved;
          const classified = classifyImplicit(parsed.ast, {});
          if (!classified.ok) return classified;
          return redefineGraph(id, { op: "implicitEq", inputs: resolved.inputs, args: { ast: parsed.ast, source, symbols: resolved.names } });
        }
        if (parsed.kind === "inequality" && obj.kind === "inequality") {
          const spec = inequalitySpec(parsed);
          if (!spec.mode) return spec;
          const resolved = resolveSymbols(spec.symbolsAst, obj.label);
          if (!resolved.ok) return resolved;
          return redefineGraph(id, {
            op: "inequality",
            inputs: resolved.inputs,
            args: { ast: parsed.ast, source, symbols: resolved.names, rel: spec.rel, strict: parsed.strict, mode: spec.mode, fnAst: spec.fnAst || null, classified: spec.classified || null },
          });
        }
        return { ok: false, reason: "not-graph-row" };
      }
      if (obj.kind !== "function") return { ok: false, reason: "not-graph-row" };
      const nextLabel = parsed.name || obj.label;
      if (parsed.name) {
        const checked = validGraphLabel(parsed.name);
        if (!checked.ok) return checked;
        if (checked.label !== obj.label && labelTaken(checked.label, id)) {
          return { ok: false, reason: "duplicate-label" };
        }
      }
      const resolved = resolveSymbols(parsed.ast, nextLabel);
      if (!resolved.ok) return resolved;
      return redefineGraph(id, { op: "functionExpr", inputs: resolved.inputs, args: { ast: parsed.ast, source, symbols: resolved.names } }, { label: nextLabel });
    },
    renameGraphRow(id, nextLabel) {
      const obj = byId(id);
      if (!obj) return { ok: false, reason: "missing" };
      if (obj.kind !== "function" && obj.kind !== "scalar" && obj.kind !== "implicit" && obj.kind !== "inequality") return { ok: false, reason: "not-graph-row" };
      const checked = validGraphLabel(nextLabel);
      if (!checked.ok) return checked;
      if (checked.label === obj.label) return { ok: true, id, object: obj };
      if (labelTaken(checked.label, id)) return { ok: false, reason: "duplicate-label" };
      pushUndo();
      obj.label = checked.label;
      if (!obj.definition.args) obj.definition.args = {};
      obj.definition.args.source = rewriteGraphSource(obj, checked.label);
      delete obj.definition.args.error;
      doc.revision += 1;
      evalAll();
      notify();
      return { ok: true, id, object: obj, evaluation: cache.get(id) };
    },
    evalFunction(id, x) {
      const ev = cache.get(id);
      if (!ev || ev.status !== "valid" || !ev.value || ev.value.type !== "function") return NaN;
      return evalAst(ev.value.ast, { ...ev.value.params, x });
    },
    getSheet() {
      ensureSheet();
      const evaluated = evalSheet(doc.sheet.cells, "da");
      return { ...clone(doc.sheet), evaluated };
    },
    setCell(addr, raw, locale = "da") {
      const parsed = parseAddr(addr);
      if (!parsed) return { ok: false, reason: "bad-ref" };
      ensureSheet();
      const classified = classifyCellRaw(raw, locale);
      if (!classified.ok) return classified;
      const before = clone(doc);
      pushUndo();
      if (!String(raw == null ? "" : raw).trim()) delete doc.sheet.cells[parsed.addr];
      else doc.sheet.cells[parsed.addr] = { raw: classified.kind === "formula" ? classified.source : String(raw).trim() };
      const evaluated = evalSheet(doc.sheet.cells, locale);
      if (!evaluated.ok) {
        doc = before;
        undoSt.pop();
        evalAll();
        return evaluated;
      }
      syncCellObjects(locale);
      if (objectsHaveCycle(doc.objects)) {
        doc = before;
        undoSt.pop();
        evalAll();
        return { ok: false, reason: "cycle" };
      }
      doc.revision += 1;
      evalAll();
      notify();
      return { ok: true, addr: parsed.addr, value: evaluated.values[parsed.addr], evaluated };
    },
    copySheet(fromAddr, toAddr, destAddr, locale = "da") {
      ensureSheet();
      const copied = copyRange(doc.sheet.cells, fromAddr, toAddr, destAddr, locale);
      if (!copied.ok) return copied;
      pushUndo();
      doc.sheet.cells = copied.cells;
      syncCellObjects(locale);
      doc.revision += 1;
      evalAll();
      notify();
      return { ok: true, cells: clone(doc.sheet.cells) };
    },
    exportSheetCsv(locale = "da") {
      ensureSheet();
      return sheetToCsv(doc.sheet.cells, locale);
    },
    importSheetCsv(text, locale = "da") {
      const parsed = parseSheetCsv(text, locale);
      if (!parsed.ok) return parsed;
      pushUndo();
      ensureSheet();
      doc.sheet.cells = parsed.cells;
      syncCellObjects(locale);
      doc.revision += 1;
      evalAll();
      notify();
      return { ok: true };
    },
    plotSheetRange(fromAddr, toAddr, extra = {}) {
      ensureSheet();
      const range = rangeValues(doc.sheet.cells, fromAddr, toAddr, extra.locale || "da");
      if (!range.ok) return range;
      const points = [];
      if (range.grid[0] && range.grid[0].length >= 2) {
        for (const row of range.grid) {
          const x = Number(row[0].value);
          const y = Number(row[1].value);
          if (finite(x) && finite(y)) points.push({ x, y });
        }
      } else {
        range.grid.forEach((row, i) => {
          const y = Number(row[0].value);
          if (finite(y)) points.push({ x: i, y });
        });
      }
      if (!points.length) return { ok: false, reason: "empty-range" };
      return addObject({
        kind: "scatter",
        label: extra.label,
        definition: { op: "scatterData", inputs: [], args: { points, sheetFrom: fromAddr, sheetTo: toAddr } },
      });
    },
    numericDerivative(id, x, interval) {
      const ev = cache.get(id);
      if (!ev || ev.status !== "valid" || ev.value.type !== "function") return { ok: false, reason: "not-function" };
      const fn = (t) => evalAst(ev.value.ast, { ...ev.value.params, x: t });
      return numericDerivative(fn, x, interval);
    },
    numericIntegral(id, a, b, interval) {
      const ev = cache.get(id);
      if (!ev || ev.status !== "valid" || ev.value.type !== "function") return { ok: false, reason: "not-function" };
      const fn = (t) => evalAst(ev.value.ast, { ...ev.value.params, x: t });
      return numericIntegral(fn, a, b, interval);
    },
    addTangent(id, x, interval) {
      const obj = byId(id);
      if (!obj || obj.kind !== "function") return { ok: false, reason: "not-function" };
      const spec = interval || { a: -10, b: 10 };
      const ev = cache.get(id);
      if (!ev || ev.status !== "valid" || !ev.value || ev.value.type !== "function") {
        return { ok: false, reason: "not-function" };
      }
      const fn = (t) => evalAst(ev.value.ast, { ...ev.value.params, x: t });
      const tan = tangentAt(fn, Number(x), spec);
      if (!tan.ok) return tan;
      return addObject({
        kind: "tangent",
        definition: { op: "tangent", inputs: [id], args: { x: Number(x), interval: spec } },
      });
    },
    createSliderFor(name, value = 1) {
      if (doc.objects.some((o) => o.label === name)) return { ok: false, reason: "duplicate-label" };
      return addObject({
        kind: "scalar",
        label: name,
        definition: { op: "slider", inputs: [], args: { value, min: Math.min(-10, value - 5), max: Math.max(10, value + 5), step: 0.1 } },
      });
    },
    moveFreePoint(id, x, y, { record = true } = {}) {
      const obj = byId(id);
      if (!obj) return { ok: false, reason: "missing" };
      if (obj.style.locked) return { ok: false, reason: "locked" };
      if (obj.definition.op === "freePoint") {
        if (record && !inTx) pushUndo();
        obj.definition.args.x = x;
        obj.definition.args.y = y;
        doc.revision += 1;
        evalDirty([id]);
        notify();
        return { ok: true };
      }
      if (obj.definition.op === "pointOn") {
        const host = getEval(obj.definition.inputs[0]);
        if (!host || host.status !== "valid") return { ok: false, reason: "host-undefined" };
        let t;
        if (host.value.type === "circle") t = angleParam({ x: host.value.cx, y: host.value.cy }, { x, y });
        else t = projectParam({ x, y }, host.value.A, host.value.B);
        if (t == null) return { ok: false, reason: "bad-host" };
        if (host.value.type === "segment") t = clamp(t, 0, 1);
        if (host.value.type === "ray") t = Math.max(0, t);
        if (record && !inTx) pushUndo();
        obj.definition.args.t = t;
        doc.revision += 1;
        evalDirty([id]);
        notify();
        return { ok: true };
      }
      return { ok: false, reason: "dependent-point" };
    },
    canTranslate(id) {
      return translationPlan(id);
    },
    translateObject(id, dx, dy, { record = true } = {}) {
      const plan = translationPlan(id);
      if (!plan.ok) return plan;
      if (!finite(dx) || !finite(dy)) return { ok: false, reason: "non-finite" };
      if (record && !inTx) pushUndo();
      for (const p of plan.sources) {
        p.definition.args.x += dx;
        p.definition.args.y += dy;
      }
      doc.revision += 1;
      evalDirty(plan.sources.map((p) => p.id));
      notify();
      return { ok: true, moved: plan.sources.map((p) => p.id) };
    },
    definitionText(id) {
      const obj = byId(id);
      if (!obj) return "";
      const labels = obj.definition.inputs.map((inp) => (byId(inp) || {}).label || inp);
      const branch = obj.definition.args && (obj.definition.args.branch === 0 || obj.definition.args.branch === 1)
        ? "[" + obj.definition.args.branch + "]"
        : "";
      const deg = obj.definition.args && Number.isFinite(Number(obj.definition.args.degrees))
        ? "; " + obj.definition.args.degrees + "°"
        : "";
      return obj.definition.op + branch + (labels.length || deg ? "(" + labels.join(", ") + deg + ")" : "");
    },
    setStyle(id, patch) {
      const obj = byId(id);
      if (!obj) return { ok: false, reason: "missing" };
      pushUndo();
      Object.assign(obj.style, patch);
      if (patch.label) {
        if (doc.objects.some((o) => o.id !== id && o.label === patch.label)) {
          undoSt.pop();
          return { ok: false, reason: "duplicate-label" };
        }
        obj.label = patch.label;
      }
      doc.revision += 1;
      notify();
      return { ok: true };
    },
    redefine(id, definition) {
      const obj = byId(id);
      if (!obj) return { ok: false, reason: "missing" };
      if (wouldCycle(id, definition.inputs || [])) return { ok: false, reason: "cycle" };
      for (const inp of definition.inputs || []) if (!byId(inp)) return { ok: false, reason: "missing-input" };
      pushUndo();
      obj.definition = { op: definition.op, inputs: (definition.inputs || []).slice(), args: { ...(definition.args || {}) } };
      doc.revision += 1;
      evalAll();
      notify();
      return { ok: true };
    },
    previewDelete(id) {
      const ids = [id, ...descendants(id)];
      return ids.map((x) => byId(x)).filter(Boolean);
    },
    deleteCascade(id) {
      const obj = byId(id);
      if (!obj) return { ok: false, reason: "missing" };
      const ids = new Set([id, ...descendants(id)]);
      pushUndo();
      doc.objects = doc.objects.filter((o) => !ids.has(o.id));
      doc.revision += 1;
      evalAll();
      notify();
      return { ok: true, removed: [...ids] };
    },
    setSettings(patch) {
      pushUndo();
      Object.assign(doc.settings, patch);
      doc.revision += 1;
      notify();
      return { ok: true };
    },
    setView(view) {
      doc.viewState = { ...doc.viewState, ...view };
      return { ok: true };
    },
    undo() {
      if (!undoSt.length) return { ok: false, reason: "empty" };
      redoSt.push(clone(doc));
      doc = undoSt.pop();
      evalAll();
      notify();
      return { ok: true };
    },
    redo() {
      if (!redoSt.length) return { ok: false, reason: "empty" };
      undoSt.push(clone(doc));
      doc = redoSt.pop();
      evalAll();
      notify();
      return { ok: true };
    },
    canUndo: () => undoSt.length > 0,
    canRedo: () => redoSt.length > 0,
    serialize() {
      return clone(doc);
    },
    load(raw) {
      const v = validateDocument(raw);
      if (!v.ok) return v;
      const prevDoc = doc;
      const prevUndo = undoSt;
      const prevRedo = redoSt;
      const next = clone(raw);
      if (!next.settings) next.settings = emptyDocument().settings;
      if (!next.viewState) next.viewState = emptyDocument().viewState;
      if (!next.sheet) next.sheet = emptySheet();
      if (!next.nextSeq) next.nextSeq = next.objects.length + 1;
      if (!next.boardId) next.boardId = "board-local";
      if (!next.instanceId) next.instanceId = next.id;
      doc = next;
      undoSt = [];
      redoSt = [];
      evalAll();
      if (!topo() || [...cache.values()].some((e) => e.reason === "cycle")) {
        doc = prevDoc;
        undoSt = prevUndo;
        redoSt = prevRedo;
        evalAll();
        return { ok: false, reason: "cycle" };
      }
      notify();
      return { ok: true };
    },
    transact,
    emit,
    findPointNear(world, tol) {
      let best = null;
      let bestD = tol;
      for (const o of doc.objects) {
        if (o.kind !== "point" || o.style.hidden) continue;
        const ev = cache.get(o.id);
        if (!ev || ev.status !== "valid") continue;
        const d = dist(world, ev.value);
        if (d <= bestD) {
          bestD = d;
          best = o;
        }
      }
      return best;
    },
    formatPoint3,
    isPoint3,
  };
  return api;
}

export function serializeMathDoc(kernel) {
  return kernel.serialize();
}
