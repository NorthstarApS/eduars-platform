/** Classify simple implicit lines and circles. No CAS. */

import { evalAst } from "./expr.js";

const EPS = 1e-6;

function finite(n) {
  return Number.isFinite(n);
}

export function evalXY(ast, x, y, params = {}) {
  return evalAst(ast, { ...params, x, y });
}

function nearlyConst(values, eps = 1e-5) {
  if (values.length < 3) return false;
  const m = values[0];
  return values.every((v) => Math.abs(v - m) <= eps * (1 + Math.abs(m)));
}

export function classifyImplicit(ast, params = {}) {
  const F = (x, y) => evalXY(ast, x, y, params);
  const probes = [
    [0, 0],
    [1, 0],
    [0, 1],
    [2, 3],
    [-2, 1],
    [3, -2],
    [-1.5, 0.5],
  ];
  const dxs = [];
  const dys = [];
  for (const [x, y] of probes) {
    const f00 = F(x, y);
    const fx = F(x + 1, y);
    const fy = F(x, y + 1);
    if (![f00, fx, fy].every(finite)) continue;
    dxs.push(fx - f00);
    dys.push(fy - f00);
  }
  if (nearlyConst(dxs) && nearlyConst(dys)) {
    const a = dxs[0];
    const b = dys[0];
    const c = F(0, 0);
    if ([a, b, c].every(finite) && (Math.abs(a) > EPS || Math.abs(b) > EPS)) {
      const checks = [
        [2, 2],
        [-3, 1],
        [4, -1],
        [0.5, -0.5],
      ];
      const affine = checks.every(([x, y]) => {
        const v = F(x, y);
        return finite(v) && Math.abs(v - (a * x + b * y + c)) <= 1e-4 * (1 + Math.abs(v));
      });
      if (affine) {
        if (Math.abs(b) <= EPS) return { ok: true, form: "vline", x: -c / a, a, b: 0, c };
        if (Math.abs(a) <= EPS) return { ok: true, form: "hline", y: -c / b, a: 0, b, c };
        return { ok: true, form: "line", a, b, c };
      }
    }
  }

  const f00 = F(0, 0);
  const f10 = F(1, 0);
  const f20 = F(2, 0);
  const f01 = F(0, 1);
  const f02 = F(0, 2);
  const f11 = F(1, 1);
  if (![f00, f10, f20, f01, f02, f11].every(finite)) return { ok: false, reason: "unsupported-implicit" };
  const dxx = f20 - 2 * f10 + f00;
  const dyy = f02 - 2 * f01 + f00;
  const dxy = f11 - f10 - f01 + f00;
  if (Math.abs(dxy) > 1e-4 || Math.abs(dxx - dyy) > 1e-4 || Math.abs(dxx) < 1e-8) {
    return { ok: false, reason: "unsupported-implicit" };
  }
  const s = dxx / 2;
  const D = f10 - f00 - s;
  const E = f01 - f00 - s;
  const d = D / s;
  const e = E / s;
  const f = f00 / s;
  const cx = -d / 2;
  const cy = -e / 2;
  const r2 = cx * cx + cy * cy - f;
  if (!(r2 > 1e-10)) return { ok: false, reason: "unsupported-implicit" };
  const r = Math.sqrt(r2);
  const samples = [
    [cx + r, cy],
    [cx, cy + r],
    [cx - r, cy],
    [cx + 0.3 * r, cy + 0.4 * r],
    [cx + 1.2 * r, cy],
  ];
  const circle = samples.every(([x, y]) => {
    const v = F(x, y);
    const g = s * ((x - cx) ** 2 + (y - cy) ** 2 - r2);
    return finite(v) && Math.abs(v - g) <= 1e-3 * (1 + Math.abs(v) + Math.abs(g));
  });
  if (!circle) return { ok: false, reason: "unsupported-implicit" };
  return { ok: true, form: "circle", cx, cy, r, s };
}

export function linePoints(classified, vis) {
  if (!classified || !classified.ok) return null;
  if (classified.form === "vline") {
    return [
      { x: classified.x, y: vis.y0 },
      { x: classified.x, y: vis.y1 },
    ];
  }
  if (classified.form === "hline") {
    return [
      { x: vis.x0, y: classified.y },
      { x: vis.x1, y: classified.y },
    ];
  }
  if (classified.form === "line") {
    const { a, b, c } = classified;
    const pts = [];
    const ys = [vis.y0, vis.y1];
    const xs = [vis.x0, vis.x1];
    if (Math.abs(b) > EPS) {
      for (const x of xs) pts.push({ x, y: -(a * x + c) / b });
    }
    if (Math.abs(a) > EPS) {
      for (const y of ys) pts.push({ x: -(b * y + c) / a, y });
    }
    const inside = pts.filter((p) => p.x >= vis.x0 - 1e-9 && p.x <= vis.x1 + 1e-9 && p.y >= vis.y0 - 1e-9 && p.y <= vis.y1 + 1e-9);
    if (inside.length >= 2) return [inside[0], inside[inside.length - 1]];
    return pts.slice(0, 2);
  }
  return null;
}

export function inequalityHolds(rel, value) {
  if (!finite(value)) return false;
  if (rel === "<") return value < 0;
  if (rel === ">") return value > 0;
  if (rel === "<=") return value <= 0;
  if (rel === ">=") return value >= 0;
  return false;
}

export function sampleCircle(cx, cy, r, n = 96) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    pts.push({ x: cx + r * Math.cos(t), y: cy + r * Math.sin(t) });
  }
  return pts;
}

export function shadePolygons(classified, rel, vis) {
  if (!classified || !classified.ok) return [];
  const rect = [
    { x: vis.x0, y: vis.y0 },
    { x: vis.x1, y: vis.y0 },
    { x: vis.x1, y: vis.y1 },
    { x: vis.x0, y: vis.y1 },
  ];
  if (classified.form === "circle") {
    const inside = classified.s > 0 ? rel === "<" || rel === "<=" : rel === ">" || rel === ">=";
    if (inside) return [{ kind: "circle", cx: classified.cx, cy: classified.cy, r: classified.r, clip: "inside" }];
    return [{ kind: "circle", cx: classified.cx, cy: classified.cy, r: classified.r, clip: "outside", rect }];
  }
  const { a, b, c } = classified.form === "vline"
    ? { a: 1, b: 0, c: -classified.x }
    : classified.form === "hline"
      ? { a: 0, b: 1, c: -classified.y }
      : classified;
  const side = rel === ">" || rel === ">=" ? 1 : -1;
  const kept = [];
  const signed = (p) => a * p.x + b * p.y + c;
  const clip = (poly) => {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const A = poly[i];
      const B = poly[(i + 1) % poly.length];
      const sa = signed(A) * side;
      const sb = signed(B) * side;
      const Ain = sa >= -1e-12;
      const Bin = sb >= -1e-12;
      if (Ain && Bin) out.push(B);
      else if (Ain && !Bin) {
        const t = sa / (sa - sb);
        out.push({ x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t });
      } else if (!Ain && Bin) {
        const t = sa / (sa - sb);
        out.push({ x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t });
        out.push(B);
      }
    }
    return out;
  };
  const poly = clip(rect);
  if (poly.length >= 3) kept.push({ kind: "poly", pts: poly });
  return kept;
}
