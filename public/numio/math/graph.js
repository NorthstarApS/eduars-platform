/** Graph sampling, special points, tables, CSV and linear regression. DOM-free. */

import { evalAst, freeSymbols, formatNumber, localeSpec } from "./expr.js";

const EPS = 1e-10;

export function evalFn(ast, x, params = {}) {
  return evalAst(ast, { ...params, x });
}

function finite(n) {
  return Number.isFinite(n);
}

export function asPoly(ast, params = {}) {
  if (!ast) return null;
  if (ast.k === "n") return [ast.v];
  if (ast.k === "sym") {
    if (ast.v === "x") return [0, 1];
    if (Object.prototype.hasOwnProperty.call(params, ast.v) && finite(params[ast.v])) return [params[ast.v]];
    return null;
  }
  if (ast.k === "neg") {
    const p = asPoly(ast.a, params);
    return p && p.map((c) => -c);
  }
  if (ast.k === "+") return polyAdd(asPoly(ast.a, params), asPoly(ast.b, params));
  if (ast.k === "-") {
    const q = asPoly(ast.b, params);
    return polyAdd(asPoly(ast.a, params), q && q.map((c) => -c));
  }
  if (ast.k === "*") return polyMul(asPoly(ast.a, params), asPoly(ast.b, params));
  if (ast.k === "/") {
    const den = asPoly(ast.b, params);
    if (!den || den.length !== 1 || Math.abs(den[0]) < EPS) return null;
    const num = asPoly(ast.a, params);
    return num && num.map((c) => c / den[0]);
  }
  if (ast.k === "^") {
    if (!ast.b || ast.b.k !== "n" || !Number.isInteger(ast.b.v) || ast.b.v < 0 || ast.b.v > 8) return null;
    let r = [1];
    const p = asPoly(ast.a, params);
    if (!p) return null;
    for (let i = 0; i < ast.b.v; i++) r = polyMul(r, p);
    return r;
  }
  return null;
}

function polyAdd(a, b) {
  if (!a || !b) return null;
  const n = Math.max(a.length, b.length);
  const out = [];
  for (let i = 0; i < n; i++) out.push((a[i] || 0) + (b[i] || 0));
  return trimPoly(out);
}
function polyMul(a, b) {
  if (!a || !b) return null;
  const out = Array(a.length + b.length - 1).fill(0);
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) out[i + j] += a[i] * b[j];
  return trimPoly(out);
}
function trimPoly(p) {
  const out = p.slice();
  while (out.length > 1 && Math.abs(out[out.length - 1]) < 1e-14) out.pop();
  return out;
}
function polyEval(p, x) {
  let y = 0;
  for (let i = p.length - 1; i >= 0; i--) y = y * x + p[i];
  return y;
}
function polyDeriv(p) {
  if (p.length <= 1) return [0];
  return p.slice(1).map((c, i) => c * (i + 1));
}

export function quadraticExact(poly) {
  if (!poly) return null;
  const c = poly[0] || 0;
  const b = poly[1] || 0;
  const a = poly[2] || 0;
  if (poly.length > 3) return null;
  const roots = [];
  if (Math.abs(a) < EPS) {
    if (Math.abs(b) >= EPS) roots.push(-c / b);
    else if (Math.abs(c) < EPS) return { kind: "identity", roots: [], vertex: null, yIntercept: 0 };
    else return { kind: "constant", roots: [], vertex: null, yIntercept: c };
  } else {
    const d = b * b - 4 * a * c;
    if (d >= -1e-12) {
      const s = Math.sqrt(Math.max(0, d));
      const z1 = (-b - s) / (2 * a);
      const z2 = (-b + s) / (2 * a);
      roots.push(z1);
      if (Math.abs(z1 - z2) > 1e-9) roots.push(z2);
    }
  }
  const vx = Math.abs(a) < EPS ? null : -b / (2 * a);
  const vertex = vx == null ? null : { x: vx, y: polyEval(poly, vx) };
  return { kind: Math.abs(a) < EPS ? "linear" : "quadratic", roots, vertex, yIntercept: c, disc: Math.abs(a) < EPS ? null : b * b - 4 * a * c };
}

function isPoleLike(fn, x, y) {
  if (!finite(y)) return true;
  const h = 1e-5;
  const yl = fn(x - h);
  const yr = fn(x + h);
  if (!finite(yl) || !finite(yr)) return true;
  if (Math.abs(y) > 1e6) return true;
  if (Math.abs(yl) > 1e4 && Math.abs(yr) > 1e4 && yl * yr < 0) return true;
  return false;
}

function bisectRoot(fn, a, b) {
  let fa = fn(a);
  let fb = fn(b);
  if (!finite(fa) || !finite(fb)) return null;
  if (fa === 0) return a;
  if (fb === 0) return b;
  if (fa * fb > 0) return null;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    const fm = fn(m);
    if (!finite(fm)) return null;
    if (Math.abs(fm) < 1e-12 || Math.abs(b - a) < 1e-12) return m;
    if (fa * fm <= 0) {
      b = m;
      fb = fm;
    } else {
      a = m;
      fa = fm;
    }
  }
  return (a + b) / 2;
}

function goldenMin(fn, a, b, wantMin) {
  const phi = (Math.sqrt(5) - 1) / 2;
  let lo = a;
  let hi = b;
  for (let i = 0; i < 50; i++) {
    const x1 = hi - phi * (hi - lo);
    const x2 = lo + phi * (hi - lo);
    const y1 = fn(x1);
    const y2 = fn(x2);
    if (!finite(y1) || !finite(y2)) break;
    if (wantMin ? y1 < y2 : y1 > y2) hi = x2;
    else lo = x1;
  }
  const x = (lo + hi) / 2;
  const y = fn(x);
  return finite(y) ? { x, y } : null;
}

export function findRoots(ast, params, x0, x1) {
  const fn = (x) => evalFn(ast, x, params);
  const poly = asPoly(ast, params);
  const exact = quadraticExact(poly);
  if (exact && (exact.kind === "quadratic" || exact.kind === "linear" || exact.kind === "constant")) {
    const roots = exact.roots
      .filter((x) => x >= x0 - 1e-9 && x <= x1 + 1e-9)
      .filter((x) => finite(fn(x)) && Math.abs(fn(x)) < 1e-6 && !isPoleLike(fn, x, fn(x)))
      .map((x) => ({ x, y: 0, exact: true, label: "exact" }));
    return { method: "exact", roots, emptyLabel: roots.length ? null : "none-in-interval" };
  }
  const roots = [];
  const n = 400;
  const dx = (x1 - x0) / n;
  let prevX = x0;
  let prevY = fn(prevX);
  for (let i = 1; i <= n; i++) {
    const x = x0 + i * dx;
    const y = fn(x);
    if (finite(prevY) && Math.abs(prevY) < 1e-8 && !isPoleLike(fn, prevX, prevY)) {
      roots.push({ x: prevX, y: 0, exact: false, label: "approx" });
    } else if (finite(prevY) && finite(y) && prevY * y < 0) {
      const r = bisectRoot(fn, prevX, x);
      if (r != null && !isPoleLike(fn, r, fn(r)) && Math.abs(fn(r)) < 1e-5) {
        roots.push({ x: r, y: 0, exact: false, label: "approx" });
      }
    } else if (finite(prevY) && finite(y)) {
      const mid = (prevX + x) / 2;
      const ym = fn(mid);
      if (finite(ym) && Math.abs(ym) < Math.abs(prevY) && Math.abs(ym) < Math.abs(y) && Math.abs(ym) < 1e-3) {
        const hit = goldenMin((t) => Math.abs(fn(t)), prevX, x, true);
        if (hit && Math.abs(fn(hit.x)) < 1e-6 && !isPoleLike(fn, hit.x, fn(hit.x))) {
          roots.push({ x: hit.x, y: 0, exact: false, label: "approx" });
        }
      }
    }
    prevX = x;
    prevY = y;
  }
  const uniq = [];
  for (const r of roots) {
    if (!uniq.some((u) => Math.abs(u.x - r.x) < 1e-5)) uniq.push(r);
  }
  return { method: "numeric", roots: uniq, emptyLabel: uniq.length ? null : "none-in-interval" };
}

export function findIntersections(astA, astB, paramsA, paramsB, x0, x1) {
  const diffAst = { k: "-", a: astA, b: astB };
  const params = { ...paramsA, ...paramsB };
  const found = findRoots(diffAst, params, x0, x1);
  const points = [];
  for (const r of found.roots) {
    const y1 = evalFn(astA, r.x, paramsA);
    const y2 = evalFn(astB, r.x, paramsB);
    if (!finite(y1) || !finite(y2)) continue;
    if (isPoleLike((x) => evalFn(astA, x, paramsA), r.x, y1)) continue;
    if (isPoleLike((x) => evalFn(astB, x, paramsB), r.x, y2)) continue;
    if (Math.abs(y1 - y2) > 1e-4) continue;
    points.push({ x: r.x, y: (y1 + y2) / 2, exact: r.exact, label: r.label });
  }
  return { method: found.method, points, emptyLabel: points.length ? null : "none-in-interval" };
}

export function findExtrema(ast, params, x0, x1) {
  const fn = (x) => evalFn(ast, x, params);
  const poly = asPoly(ast, params);
  const exact = quadraticExact(poly);
  if (exact && exact.vertex && exact.vertex.x >= x0 && exact.vertex.x <= x1) {
    return {
      method: "exact",
      points: [{ ...exact.vertex, kind: (poly[2] || 0) > 0 ? "min" : "max", exact: true, label: "exact" }],
      emptyLabel: null,
    };
  }
  const df = (x) => {
    const h = 1e-5;
    const yp = fn(x + h);
    const ym = fn(x - h);
    if (!finite(yp) || !finite(ym)) return NaN;
    return (yp - ym) / (2 * h);
  };
  const points = [];
  const n = 400;
  const dx = (x1 - x0) / n;
  let prevX = x0;
  let prevD = df(prevX);
  for (let i = 1; i <= n; i++) {
    const x = x0 + i * dx;
    const d = df(x);
    if (finite(prevD) && finite(d) && prevD * d < 0) {
      const r = bisectRoot(df, prevX, x);
      if (r != null) {
        const y = fn(r);
        if (finite(y) && !isPoleLike(fn, r, y)) {
          const yl = fn(r - 1e-4);
          const yr = fn(r + 1e-4);
          let kind = "extremum";
          if (finite(yl) && finite(yr)) {
            if (y <= yl && y <= yr) kind = "min";
            else if (y >= yl && y >= yr) kind = "max";
          }
          if (!points.some((p) => Math.abs(p.x - r) < 1e-4)) {
            points.push({ x: r, y, kind, exact: false, label: "approx" });
          }
        }
      }
    }
    prevX = x;
    prevD = d;
  }
  return { method: "numeric", points, emptyLabel: points.length ? null : "none-in-interval" };
}

export function yIntercept(ast, params) {
  const y = evalFn(ast, 0, params);
  if (!finite(y)) return { ok: false, reason: "undefined" };
  const poly = asPoly(ast, params);
  return { ok: true, x: 0, y, exact: !!poly, label: poly ? "exact" : "approx" };
}

export function specialPoints(ast, params, x0, x1) {
  const roots = findRoots(ast, params, x0, x1);
  const extrema = findExtrema(ast, params, x0, x1);
  const yi = yIntercept(ast, params);
  return { roots, extrema, yIntercept: yi };
}

function shouldSplit(fn, x1, y1, x2, y2, ySpan) {
  if (!finite(y1) || !finite(y2)) return true;
  if (Math.abs(y1) > 1e6 || Math.abs(y2) > 1e6) return true;
  const xm = (x1 + x2) / 2;
  const ym = fn(xm);
  if (!finite(ym)) return true;
  const jump = Math.abs(y2 - y1);
  if (jump > Math.max(8, ySpan * 4) && y1 * y2 < 0) return true;
  if (jump > Math.max(20, ySpan * 8)) return true;
  const pred = (y1 + y2) / 2;
  if (Math.abs(ym - pred) > Math.max(2, ySpan * 1.5) && jump > ySpan) return true;
  return false;
}

export function sampleCurve(ast, params, x0, x1, pixelWidth, ySpan = 20) {
  const fn = (x) => evalFn(ast, x, params);
  const n = Math.max(64, Math.min(1200, Math.round(pixelWidth * 1.5) || 400));
  const xs = [];
  for (let i = 0; i <= n; i++) xs.push(x0 + ((x1 - x0) * i) / n);
  const pts = xs.map((x) => ({ x, y: fn(x) }));
  const refined = [];
  for (let i = 0; i < pts.length; i++) {
    refined.push(pts[i]);
    if (i === pts.length - 1) continue;
    const a = pts[i];
    const b = pts[i + 1];
    if (!finite(a.y) || !finite(b.y)) continue;
    const xm = (a.x + b.x) / 2;
    const ym = fn(xm);
    if (!finite(ym)) continue;
    const pred = (a.y + b.y) / 2;
    if (Math.abs(ym - pred) > Math.max(0.05, ySpan / Math.max(40, pixelWidth / 8))) {
      refined.push({ x: xm, y: ym });
    }
  }
  refined.sort((p, q) => p.x - q.x);
  const polylines = [];
  let cur = [];
  for (let i = 0; i < refined.length; i++) {
    const p = refined[i];
    if (!finite(p.y) || Math.abs(p.y) > 1e6) {
      if (cur.length > 1) polylines.push(cur);
      cur = [];
      continue;
    }
    if (cur.length) {
      const prev = cur[cur.length - 1];
      if (shouldSplit(fn, prev.x, prev.y, p.x, p.y, ySpan)) {
        if (cur.length > 1) polylines.push(cur);
        cur = [{ x: p.x, y: p.y }];
        continue;
      }
    }
    cur.push(p);
  }
  if (cur.length > 1) polylines.push(cur);
  return polylines;
}

export function crossesDiscontinuity(polylines, xPole, tol = 1e-6) {
  for (const line of polylines) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1].x;
      const b = line[i].x;
      if ((a - xPole) * (b - xPole) < 0 && Math.abs(a - xPole) > tol && Math.abs(b - xPole) > tol) return true;
    }
  }
  return false;
}

export function validateTableSpec(start, end, step, rowLimit = 501) {
  const a = Number(start);
  const b = Number(end);
  const s = Number(step);
  if (![a, b, s].every(finite)) return { ok: false, reason: "not-numeric" };
  if (!(s > 0)) return { ok: false, reason: "step-not-positive" };
  if (b < a) return { ok: false, reason: "end-before-start" };
  const rows = Math.floor((b - a) / s + 1e-12) + 1;
  if (rows > rowLimit) return { ok: false, reason: "row-limit", rows, rowLimit };
  return { ok: true, start: a, end: b, step: s, rows };
}

export function buildValueTable(columns, start, end, step, extras = []) {
  const spec = validateTableSpec(start, end, step);
  if (!spec.ok) return spec;
  const xs = [];
  for (let i = 0; i < spec.rows; i++) xs.push(spec.start + i * spec.step);
  for (const x of extras) {
    if (finite(x) && !xs.some((v) => Math.abs(v - x) < 1e-12)) xs.push(x);
  }
  xs.sort((a, b) => a - b);
  const rows = xs.map((x) => {
    const values = columns.map((col) => {
      const y = evalFn(col.ast, x, col.params || {});
      return finite(y) ? y : null;
    });
    return { x, values };
  });
  return { ok: true, rows, columns: columns.map((c) => c.label) };
}

export function tableToCsv(table, locale = "da") {
  const spec = localeSpec(locale);
  const sep = spec.id === "en" ? "," : ";";
  const header = ["x", ...(table.columns || [])].join(sep);
  const lines = [header];
  for (const row of table.rows) {
    const cells = [formatNumber(row.x, locale), ...row.values.map((v) => (v == null ? "" : formatNumber(v, locale)))];
    lines.push(cells.join(sep));
  }
  return lines.join("\n");
}

export function parseCsv(text, locale = "da") {
  const spec = localeSpec(locale);
  const sep = spec.id === "en" ? "," : ";";
  const lines = String(text || "")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim());
  if (!lines.length) return { ok: false, reason: "empty" };
  const split = (line) => line.split(sep).map((c) => c.trim());
  let start = 0;
  const first = split(lines[0]);
  const headerLike = first.some((c) => /[A-Za-z]/.test(c));
  const header = headerLike ? first : first.map((_, i) => (i === 0 ? "x" : "y" + i));
  if (headerLike) start = 1;
  const rows = [];
  for (let i = start; i < lines.length; i++) {
    const cells = split(lines[i]);
    const nums = [];
    for (const cell of cells) {
      if (cell === "" || cell === "–" || cell === "-") {
        nums.push(null);
        continue;
      }
      const norm = spec.decimal === "," ? cell.replace(",", ".") : cell;
      if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(norm)) return { ok: false, reason: "invalid-cell", line: i + 1, cell };
      const v = Number(norm);
      if (!finite(v)) return { ok: false, reason: "invalid-cell", line: i + 1, cell };
      nums.push(v);
    }
    rows.push(nums);
  }
  return { ok: true, header, rows };
}

export function linearRegression(points) {
  const pts = (points || []).filter((p) => finite(p.x) && finite(p.y));
  const n = pts.length;
  if (n < 2) return { ok: false, reason: "too-few", n };
  const xs = pts.map((p) => p.x);
  if (xs.every((x) => Math.abs(x - xs[0]) < 1e-12)) return { ok: false, reason: "no-unique-slope", n };
  let sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
  for (const p of pts) {
    sx += p.x;
    sy += p.y;
    sxx += p.x * p.x;
    sxy += p.x * p.y;
    syy += p.y * p.y;
  }
  const den = n * sxx - sx * sx;
  if (Math.abs(den) < 1e-14) return { ok: false, reason: "no-unique-slope", n };
  const slope = (n * sxy - sx * sy) / den;
  const intercept = (sy - slope * sx) / n;
  const yMean = sy / n;
  let ssTot = 0;
  let ssRes = 0;
  for (const p of pts) {
    const fit = slope * p.x + intercept;
    ssTot += (p.y - yMean) ** 2;
    ssRes += (p.y - fit) ** 2;
  }
  const r2 = ssTot < 1e-14 ? 1 : 1 - ssRes / ssTot;
  return { ok: true, slope, intercept, r2, n, ssRes };
}

export function parseDataLines(text, locale = "da") {
  const spec = localeSpec(locale);
  const lines = String(text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const points = [];
  for (const line of lines) {
    const parts = spec.id === "en" ? line.split(/[,\s]+/) : line.split(/[;\s]+/);
    if (parts.length < 2) return { ok: false, reason: "invalid-cell", line };
    const nx = spec.decimal === "," ? parts[0].replace(",", ".") : parts[0];
    const ny = spec.decimal === "," ? parts[1].replace(",", ".") : parts[1];
    const x = Number(nx);
    const y = Number(ny);
    if (!finite(x) || !finite(y)) return { ok: false, reason: "invalid-cell", line };
    points.push({ x, y });
  }
  return { ok: true, points };
}

export function visibleInterval(view, width, height) {
  const x0 = (0 - view.x) / view.k;
  const x1 = (width - view.x) / view.k;
  const yTop = (view.y - 0) / view.k;
  const yBot = (view.y - height) / view.k;
  return { x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(yTop, yBot), y1: Math.max(yTop, yBot) };
}

export { freeSymbols, formatNumber };
