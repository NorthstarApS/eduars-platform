/** Pure 2D geometry. World units. No DOM. */

export const EPS = 1e-10;

export function finite(n) {
  return typeof n === "number" && Number.isFinite(n);
}

export function nearlyEqual(a, b, eps = EPS) {
  return Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
}

export function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function midpoint(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function lerp(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** Line ax + by + c = 0 through A and B. Vertical lines are well-defined. */
export function lineFromPoints(A, B, eps = EPS) {
  if (!A || !B) return { status: "undefined", reason: "missing-point" };
  if (dist(A, B) <= eps) return { status: "undefined", reason: "coincident-points" };
  const a = A.y - B.y;
  const b = B.x - A.x;
  const c = A.x * B.y - B.x * A.y;
  const n = Math.hypot(a, b) || 1;
  return { status: "valid", value: { a: a / n, b: b / n, c: c / n, A, B } };
}

export function lineABC(line) {
  return line;
}

export function intersectLines(L1, L2, eps = 1e-9) {
  if (!L1 || !L2) return { status: "undefined", reason: "missing-line" };
  const det = L1.a * L2.b - L2.a * L1.b;
  if (Math.abs(det) <= eps) {
    const same = Math.abs(L1.a * L2.c - L2.a * L1.c) <= 1e-8 && Math.abs(L1.b * L2.c - L2.b * L1.c) <= 1e-8;
    return { status: "undefined", reason: same ? "coincident-lines" : "parallel-lines" };
  }
  const x = (L1.b * L2.c - L2.b * L1.c) / det;
  const y = (L1.c * L2.a - L2.c * L1.a) / det;
  if (!finite(x) || !finite(y)) return { status: "undefined", reason: "non-finite" };
  return { status: "valid", value: { x, y } };
}

export function projectParam(P, A, B) {
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const den = dx * dx + dy * dy;
  if (den <= EPS * EPS) return null;
  return ((P.x - A.x) * dx + (P.y - A.y) * dy) / den;
}

export function pointOnLine(A, B, t) {
  return lerp(A, B, t);
}

export function clamp(t, lo, hi) {
  return Math.max(lo, Math.min(hi, t));
}

export function angleAt(A, B, C) {
  const v1x = A.x - B.x;
  const v1y = A.y - B.y;
  const v2x = C.x - B.x;
  const v2y = C.y - B.y;
  const n1 = Math.hypot(v1x, v1y);
  const n2 = Math.hypot(v2x, v2y);
  if (n1 <= EPS || n2 <= EPS) return { status: "undefined", reason: "degenerate-angle" };
  const dot = (v1x * v2x + v1y * v2y) / (n1 * n2);
  const cross = (v1x * v2y - v1y * v2x) / (n1 * n2);
  const rad = Math.atan2(Math.abs(cross), Math.max(-1, Math.min(1, dot)));
  return { status: "valid", value: (rad * 180) / Math.PI, oriented: (Math.atan2(cross, dot) * 180) / Math.PI };
}

export function shoelace(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    s += p.x * q.y - q.x * p.y;
  }
  return s / 2;
}

export function perimeter(pts, closed = true) {
  let s = 0;
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) s += dist(pts[i], pts[(i + 1) % pts.length]);
  return s;
}

function orient(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function onSeg(a, b, p, eps) {
  return (
    Math.min(a.x, b.x) - eps <= p.x &&
    p.x <= Math.max(a.x, b.x) + eps &&
    Math.min(a.y, b.y) - eps <= p.y &&
    p.y <= Math.max(a.y, b.y) + eps
  );
}

function segmentsIntersect(a, b, c, d, eps) {
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  if (Math.abs(o1) <= eps && onSeg(a, b, c, eps)) return true;
  if (Math.abs(o2) <= eps && onSeg(a, b, d, eps)) return true;
  if (Math.abs(o3) <= eps && onSeg(c, d, a, eps)) return true;
  if (Math.abs(o4) <= eps && onSeg(c, d, b, eps)) return true;
  return o1 * o2 < 0 && o3 * o4 < 0;
}

export function polygonSelfIntersects(pts, eps = 1e-9) {
  const n = pts.length;
  if (n < 4) return false;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    for (let j = i + 1; j < n; j++) {
      if (Math.abs(i - j) <= 1) continue;
      if (i === 0 && j === n - 1) continue;
      const c = pts[j];
      const d = pts[(j + 1) % n];
      if (segmentsIntersect(a, b, c, d, eps)) return true;
    }
  }
  return false;
}

export function polygonStatus(pts) {
  if (!pts || pts.length < 3) return { status: "undefined", reason: "too-few-vertices" };
  const ids = new Set(pts.map((p) => p.id).filter(Boolean));
  if (ids.size && ids.size < pts.length) return { status: "undefined", reason: "duplicate-vertex" };
  for (let i = 0; i < pts.length; i++) {
    if (dist(pts[i], pts[(i + 1) % pts.length]) <= 1e-9) return { status: "undefined", reason: "zero-edge" };
  }
  if (polygonSelfIntersects(pts)) return { status: "undefined", reason: "self-intersecting" };
  const areaSigned = shoelace(pts);
  if (Math.abs(areaSigned) <= 1e-10) return { status: "undefined", reason: "degenerate-area" };
  return {
    status: "valid",
    value: { area: Math.abs(areaSigned), perimeter: perimeter(pts, true), signed: areaSigned },
  };
}

export function circleFromCenterPoint(C, P) {
  if (!C || !P) return { status: "undefined", reason: "missing-point" };
  const r = dist(C, P);
  if (!(r > 1e-12)) return { status: "undefined", reason: "zero-radius" };
  return { status: "valid", value: { cx: C.x, cy: C.y, r, area: Math.PI * r * r, circumference: 2 * Math.PI * r } };
}

export function circleFromCenterRadius(C, r) {
  if (!C) return { status: "undefined", reason: "missing-point" };
  if (!(r > 0) || !finite(r)) return { status: "undefined", reason: "non-positive-radius" };
  return { status: "valid", value: { cx: C.x, cy: C.y, r, area: Math.PI * r * r, circumference: 2 * Math.PI * r } };
}

export function parallelThrough(P, L) {
  if (!P || !L) return { status: "undefined", reason: "missing-input" };
  const c = -(L.a * P.x + L.b * P.y);
  return { status: "valid", value: { a: L.a, b: L.b, c, P } };
}

export function perpendicularThrough(P, L) {
  if (!P || !L) return { status: "undefined", reason: "missing-input" };
  const a = L.b;
  const b = -L.a;
  const n = Math.hypot(a, b) || 1;
  const aa = a / n;
  const bb = b / n;
  const c = -(aa * P.x + bb * P.y);
  return { status: "valid", value: { a: aa, b: bb, c, P } };
}

export function perpendicularBisector(A, B) {
  const line = lineFromPoints(A, B);
  if (line.status !== "valid") return line;
  return perpendicularThrough(midpoint(A, B), line.value);
}

export function pointOnCircle(C, r, t) {
  return { x: C.x + r * Math.cos(t), y: C.y + r * Math.sin(t) };
}

export function angleParam(C, P) {
  return Math.atan2(P.y - C.y, P.x - C.x);
}

export function hitPoint(p, s, tol) {
  return dist(p, s) <= tol;
}

export function distToSegment(P, A, B) {
  const t = projectParam(P, A, B);
  if (t == null) return dist(P, A);
  const u = clamp(t, 0, 1);
  return dist(P, lerp(A, B, u));
}

export function distToLine(P, L) {
  return Math.abs(L.a * P.x + L.b * P.y + L.c) / Math.hypot(L.a, L.b);
}

export function pointInPolygon(P, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x, yi = pts[i].y, xj = pts[j].x, yj = pts[j].y;
    const intersect = yi > P.y !== yj > P.y && P.x < ((xj - xi) * (P.y - yi)) / (yj - yi + 0) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function lineDir(L) {
  return { x: -L.b, y: L.a };
}

function sortByLineParam(pts, L) {
  const dir = lineDir(L);
  return pts.slice().sort((p, q) => (p.x * dir.x + p.y * dir.y) - (q.x * dir.x + q.y * dir.y));
}

function sortByAngle(pts, C) {
  return pts.slice().sort((p, q) => Math.atan2(p.y - C.y, p.x - C.x) - Math.atan2(q.y - C.y, q.x - C.x));
}

/** Line ∩ circle: 0/1/2 points. Tangent counts as one point. */
export function intersectLineCircle(L, circ, eps = 1e-9) {
  if (!L || !circ) return { status: "undefined", reason: "missing-input" };
  if (!(circ.r > 0) || !finite(circ.r) || !finite(circ.cx) || !finite(circ.cy)) {
    return { status: "undefined", reason: "invalid-circle" };
  }
  const n = Math.hypot(L.a, L.b);
  if (!(n > eps)) return { status: "undefined", reason: "invalid-line" };
  const a = L.a / n;
  const b = L.b / n;
  const c = L.c / n;
  const signed = a * circ.cx + b * circ.cy + c;
  const d = Math.abs(signed);
  if (d > circ.r + eps) return { status: "valid", value: { points: [], count: 0, kind: "none" } };
  const fx = circ.cx - signed * a;
  const fy = circ.cy - signed * b;
  if (Math.abs(d - circ.r) <= eps) {
    return { status: "valid", value: { points: [{ x: fx, y: fy }], count: 1, kind: "tangent" } };
  }
  const h = Math.sqrt(Math.max(0, circ.r * circ.r - d * d));
  const dir = { x: -b, y: a };
  const p1 = { x: fx + h * dir.x, y: fy + h * dir.y };
  const p2 = { x: fx - h * dir.x, y: fy - h * dir.y };
  const points = sortByLineParam([p1, p2], { a, b, c });
  return { status: "valid", value: { points, count: 2, kind: "secant" } };
}

/** Circle ∩ circle: 0/1/2 points. Coincident circles are undefined. */
export function intersectCircles(c1, c2, eps = 1e-9) {
  if (!c1 || !c2) return { status: "undefined", reason: "missing-input" };
  if (!(c1.r > 0) || !(c2.r > 0) || !finite(c1.r) || !finite(c2.r)) {
    return { status: "undefined", reason: "invalid-circle" };
  }
  const dx = c2.cx - c1.cx;
  const dy = c2.cy - c1.cy;
  const d = Math.hypot(dx, dy);
  if (d <= eps && nearlyEqual(c1.r, c2.r, 1e-8)) {
    return { status: "undefined", reason: "coincident-circles" };
  }
  if (d <= eps) return { status: "valid", value: { points: [], count: 0, kind: "concentric" } };
  const r1 = c1.r;
  const r2 = c2.r;
  if (d > r1 + r2 + eps) return { status: "valid", value: { points: [], count: 0, kind: "separate" } };
  if (d < Math.abs(r1 - r2) - eps) return { status: "valid", value: { points: [], count: 0, kind: "contained" } };
  const ux = dx / d;
  const uy = dy / d;
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h2 = r1 * r1 - a * a;
  const mx = c1.cx + a * ux;
  const my = c1.cy + a * uy;
  if (Math.abs(h2) <= eps * Math.max(1, r1 * r1) || d + eps >= r1 + r2 || d - eps <= Math.abs(r1 - r2)) {
    return { status: "valid", value: { points: [{ x: mx, y: my }], count: 1, kind: "tangent" } };
  }
  const h = Math.sqrt(Math.max(0, h2));
  const p1 = { x: mx - h * uy, y: my + h * ux };
  const p2 = { x: mx + h * uy, y: my - h * ux };
  const points = sortByAngle([p1, p2], { x: c1.cx, y: c1.cy });
  return { status: "valid", value: { points, count: 2, kind: "secant" } };
}

/**
 * Keep branch IDs continuous: match current candidates to previous positions.
 * candidates must already be in a deterministic order for the first evaluation.
 */
export function assignIntersectionBranches(candidates, prevPoints) {
  const pts = Array.isArray(candidates) ? candidates : [];
  const prev = [prevPoints && prevPoints[0] ? prevPoints[0] : null, prevPoints && prevPoints[1] ? prevPoints[1] : null];
  const out = [null, null];
  if (pts.length === 0) return out;
  if (pts.length === 1) {
    const p = pts[0];
    if (!prev[0] && !prev[1]) {
      out[0] = p;
      return out;
    }
    const d0 = prev[0] ? dist(p, prev[0]) : Infinity;
    const d1 = prev[1] ? dist(p, prev[1]) : Infinity;
    if (d0 <= d1) out[0] = p;
    else out[1] = p;
    return out;
  }
  const c0 = pts[0];
  const c1 = pts[1];
  if (prev[0] && prev[1]) {
    const keep = dist(c0, prev[0]) + dist(c1, prev[1]);
    const swap = dist(c0, prev[1]) + dist(c1, prev[0]);
    if (keep <= swap) {
      out[0] = c0;
      out[1] = c1;
    } else {
      out[0] = c1;
      out[1] = c0;
    }
    return out;
  }
  if (prev[0] && !prev[1]) {
    if (dist(c0, prev[0]) <= dist(c1, prev[0])) {
      out[0] = c0;
      out[1] = c1;
    } else {
      out[0] = c1;
      out[1] = c0;
    }
    return out;
  }
  if (!prev[0] && prev[1]) {
    if (dist(c1, prev[1]) <= dist(c0, prev[1])) {
      out[0] = c0;
      out[1] = c1;
    } else {
      out[0] = c1;
      out[1] = c0;
    }
    return out;
  }
  out[0] = c0;
  out[1] = c1;
  return out;
}

export function angleBisector(A, B, C, eps = EPS) {
  if (!A || !B || !C) return { status: "undefined", reason: "missing-point" };
  const v1x = A.x - B.x;
  const v1y = A.y - B.y;
  const v2x = C.x - B.x;
  const v2y = C.y - B.y;
  const n1 = Math.hypot(v1x, v1y);
  const n2 = Math.hypot(v2x, v2y);
  if (n1 <= eps || n2 <= eps) return { status: "undefined", reason: "degenerate-angle" };
  const u1x = v1x / n1;
  const u1y = v1y / n1;
  const u2x = v2x / n2;
  const u2y = v2y / n2;
  const sx = u1x + u2x;
  const sy = u1y + u2y;
  const sn = Math.hypot(sx, sy);
  if (sn <= 1e-10) return { status: "undefined", reason: "straight-angle" };
  const dir = { x: sx / sn, y: sy / sn };
  const P = { x: B.x + dir.x, y: B.y + dir.y };
  const line = lineFromPoints(B, P);
  if (line.status !== "valid") return line;
  return { status: "valid", value: { A: B, B: P, line: line.value } };
}

export function reflectPointInLine(P, L) {
  if (!P || !L) return { status: "undefined", reason: "missing-input" };
  const n = Math.hypot(L.a, L.b);
  if (!(n > EPS)) return { status: "undefined", reason: "invalid-line" };
  const a = L.a / n;
  const b = L.b / n;
  const c = L.c / n;
  const d = a * P.x + b * P.y + c;
  const x = P.x - 2 * d * a;
  const y = P.y - 2 * d * b;
  if (!finite(x) || !finite(y)) return { status: "undefined", reason: "non-finite" };
  return { status: "valid", value: { x, y } };
}

export function reflectPointInPoint(P, C) {
  if (!P || !C) return { status: "undefined", reason: "missing-point" };
  const x = 2 * C.x - P.x;
  const y = 2 * C.y - P.y;
  if (!finite(x) || !finite(y)) return { status: "undefined", reason: "non-finite" };
  return { status: "valid", value: { x, y } };
}

export function translatePoint(P, from, to) {
  if (!P || !from || !to) return { status: "undefined", reason: "missing-point" };
  const x = P.x + (to.x - from.x);
  const y = P.y + (to.y - from.y);
  if (!finite(x) || !finite(y)) return { status: "undefined", reason: "non-finite" };
  return { status: "valid", value: { x, y } };
}

export function rotatePoint(P, C, degrees) {
  if (!P || !C) return { status: "undefined", reason: "missing-point" };
  if (!finite(degrees)) return { status: "undefined", reason: "bad-angle" };
  const rad = (degrees * Math.PI) / 180;
  const dx = P.x - C.x;
  const dy = P.y - C.y;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const x = C.x + cos * dx - sin * dy;
  const y = C.y + sin * dx + cos * dy;
  if (!finite(x) || !finite(y)) return { status: "undefined", reason: "non-finite" };
  return { status: "valid", value: { x, y } };
}
