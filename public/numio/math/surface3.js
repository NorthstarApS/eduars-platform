/** Numio 3D surfaces z=f(x,y), plane cuts, and parametric curves. DOM-free. */

import { evalAst, freeSymbols, parseExpression } from "./expr.js";
import { finite3, planeNormal } from "./space3.js";

export const SURFACE_MIN_RES = 4;
export const SURFACE_MAX_RES = 80;
export const SURFACE_DEFAULT_RES = 32;
export const SURFACE_MAX_SPAN = 40;
export const SURFACE_Z_LIMIT = 1e6;
export const CURVE_MAX_SAMPLES = 800;
export const CURVE_DEFAULT_SAMPLES = 160;

export function clampRes(n) {
  const v = Math.round(Number(n));
  if (!Number.isFinite(v)) return SURFACE_DEFAULT_RES;
  return Math.max(SURFACE_MIN_RES, Math.min(SURFACE_MAX_RES, v));
}

export function defaultDomain() {
  return { xmin: -3, xmax: 3, ymin: -3, ymax: 3 };
}

export function normalizeDomain(raw = {}) {
  const d0 = defaultDomain();
  const xmin = Number(raw.xmin);
  const xmax = Number(raw.xmax);
  const ymin = Number(raw.ymin);
  const ymax = Number(raw.ymax);
  const domain = {
    xmin: finite3(xmin) ? xmin : d0.xmin,
    xmax: finite3(xmax) ? xmax : d0.xmax,
    ymin: finite3(ymin) ? ymin : d0.ymin,
    ymax: finite3(ymax) ? ymax : d0.ymax,
  };
  if (!(domain.xmax > domain.xmin) || !(domain.ymax > domain.ymin)) {
    return { ok: false, reason: "bad-domain", domain };
  }
  if (domain.xmax - domain.xmin > SURFACE_MAX_SPAN || domain.ymax - domain.ymin > SURFACE_MAX_SPAN) {
    return { ok: false, reason: "domain-too-large", domain };
  }
  return { ok: true, domain };
}

export function parseSurfaceSource(src, locale = "da") {
  const raw = String(src == null ? "" : src).trim();
  if (!raw) return { ok: false, reason: "empty" };
  let rhs = raw;
  const zeq = raw.match(/^z\s*=\s*(.+)$/i);
  const fxy = raw.match(/^[A-Za-z][A-Za-z0-9_]*\s*\(\s*x\s*,\s*y\s*\)\s*=\s*(.+)$/i);
  if (zeq) rhs = zeq[1].trim();
  else if (fxy) rhs = fxy[1].trim();
  const parsed = parseExpression(rhs, locale);
  if (!parsed.ok) return parsed;
  return { ok: true, ast: parsed.ast, source: raw, rhs, symbols: freeSymbols(parsed.ast) };
}

export function parseParametricSource(spec, locale = "da") {
  const xSrc = String(spec && spec.x != null ? spec.x : "").trim();
  const ySrc = String(spec && spec.y != null ? spec.y : "").trim();
  const zSrc = String(spec && spec.z != null ? spec.z : "").trim();
  if (!xSrc || !ySrc || !zSrc) return { ok: false, reason: "empty" };
  const px = parseExpression(xSrc, locale);
  if (!px.ok) return px;
  const py = parseExpression(ySrc, locale);
  if (!py.ok) return py;
  const pz = parseExpression(zSrc, locale);
  if (!pz.ok) return pz;
  return {
    ok: true,
    xAst: px.ast,
    yAst: py.ast,
    zAst: pz.ast,
    xSrc,
    ySrc,
    zSrc,
    symbols: [...new Set([...freeSymbols(px.ast), ...freeSymbols(py.ast), ...freeSymbols(pz.ast)])],
  };
}

export function evalSurfaceZ(ast, x, y, params = {}) {
  if (!ast) return NaN;
  const z = evalAst(ast, { ...params, x, y });
  return finite3(z) ? z : NaN;
}

export function sampleSurfacePoint(ast, x, y, domain, params = {}) {
  if (!finite3(x) || !finite3(y)) return { ok: false, reason: "non-finite" };
  if (domain) {
    if (x < domain.xmin - 1e-12 || x > domain.xmax + 1e-12 || y < domain.ymin - 1e-12 || y > domain.ymax + 1e-12) {
      return { ok: false, reason: "outside-domain" };
    }
  }
  const z = evalSurfaceZ(ast, x, y, params);
  if (!finite3(z) || Math.abs(z) > SURFACE_Z_LIMIT) return { ok: false, reason: "undefined", x, y, z: null };
  return { ok: true, x, y, z };
}

function definedZ(z) {
  return finite3(z) && Math.abs(z) <= SURFACE_Z_LIMIT;
}

function yieldTick() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function jumpLimit(zSpan) {
  return Math.max(12, 6 * Math.max(1, zSpan));
}

function cellDefined(z00, z10, z01, z11) {
  return definedZ(z00) && definedZ(z10) && definedZ(z01) && definedZ(z11);
}

function cellBridgesSingularity(z00, z10, z01, z11, zSpan) {
  const zs = [z00, z10, z01, z11];
  let min = Infinity;
  let max = -Infinity;
  for (const z of zs) {
    min = Math.min(min, z);
    max = Math.max(max, z);
  }
  if (max - min > jumpLimit(zSpan)) return true;
  if (min < 0 && max > 0 && max - min > Math.max(8, 4 * Math.max(1, zSpan))) return true;
  return false;
}

const POLE_PROBE_DEPTH = 18;

function oppositeSigns(a, b) {
  return (a < 0 && b > 0) || (a > 0 && b < 0);
}

function lerpResidualLimit(z0, z1, zm) {
  return Math.max(2, 0.45 * Math.max(1, Math.abs(z0), Math.abs(z1), Math.abs(zm)));
}

function probeEdgeForPole(ast, x0, y0, z0, x1, y1, z1, params, depth) {
  if (!ast) return false;
  if (!definedZ(z0) || !definedZ(z1)) return true;
  const xm = (x0 + x1) / 2;
  const ym = (y0 + y1) / 2;
  const zm = evalSurfaceZ(ast, xm, ym, params);
  if (!definedZ(zm)) return true;

  const mag0 = Math.abs(z0);
  const mag1 = Math.abs(z1);
  const magm = Math.abs(zm);
  const maxEnd = Math.max(mag0, mag1);
  const minEnd = Math.min(mag0, mag1);

  if (oppositeSigns(z0, z1)) {
    if (magm > maxEnd) return true;
    if (depth >= POLE_PROBE_DEPTH) {
      return magm > 1e-6 && minEnd > 1e-6 && magm + 1e-12 >= minEnd * 0.5;
    }
    if (oppositeSigns(z0, zm)) return probeEdgeForPole(ast, x0, y0, z0, xm, ym, zm, params, depth + 1);
    if (oppositeSigns(zm, z1)) return probeEdgeForPole(ast, xm, ym, zm, x1, y1, z1, params, depth + 1);
    return false;
  }

  const spike = magm > maxEnd * 1.25 + 1e-9;
  const residual = Math.abs(zm - (z0 + z1) / 2);
  const jump = Math.abs(z1 - z0);
  if (!spike && !(residual > lerpResidualLimit(z0, z1, zm) && jump > 4)) return false;

  let ax = x0;
  let ay = y0;
  let az = z0;
  let bx = x1;
  let by = y1;
  let bz = z1;
  for (let d = depth; d < POLE_PROBE_DEPTH; d++) {
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    const mz = evalSurfaceZ(ast, mx, my, params);
    if (!definedZ(mz)) return true;
    const lz = evalSurfaceZ(ast, (ax + mx) / 2, (ay + my) / 2, params);
    const rz = evalSurfaceZ(ast, (mx + bx) / 2, (my + by) / 2, params);
    if (!definedZ(lz) || !definedZ(rz)) return true;
    const leftPeak = Math.max(Math.abs(az), Math.abs(lz), Math.abs(mz));
    const rightPeak = Math.max(Math.abs(mz), Math.abs(rz), Math.abs(bz));
    if (rightPeak > leftPeak) {
      ax = mx;
      ay = my;
      az = mz;
    } else {
      bx = mx;
      by = my;
      bz = mz;
    }
  }
  return false;
}

function cellInteriorSingularity(ast, xs, ys, zs, i, j, nx, params) {
  if (!ast) return false;
  const x0 = xs[i];
  const x1 = xs[i + 1];
  const y0 = ys[j];
  const y1 = ys[j + 1];
  const z00 = zs[gridIndex(i, j, nx)];
  const z10 = zs[gridIndex(i + 1, j, nx)];
  const z01 = zs[gridIndex(i, j + 1, nx)];
  const z11 = zs[gridIndex(i + 1, j + 1, nx)];
  if (!cellDefined(z00, z10, z01, z11)) return true;
  if (probeEdgeForPole(ast, x0, y0, z00, x1, y0, z10, params, 0)) return true;
  if (probeEdgeForPole(ast, x1, y0, z10, x1, y1, z11, params, 0)) return true;
  if (probeEdgeForPole(ast, x0, y1, z01, x1, y1, z11, params, 0)) return true;
  if (probeEdgeForPole(ast, x0, y0, z00, x0, y1, z01, params, 0)) return true;
  const zc = evalSurfaceZ(ast, (x0 + x1) / 2, (y0 + y1) / 2, params);
  if (!definedZ(zc)) return true;
  return false;
}

function cellOmitted(ast, xs, ys, zs, i, j, nx, zSpan, params) {
  const z00 = zs[gridIndex(i, j, nx)];
  const z10 = zs[gridIndex(i + 1, j, nx)];
  const z01 = zs[gridIndex(i, j + 1, nx)];
  const z11 = zs[gridIndex(i + 1, j + 1, nx)];
  if (!cellDefined(z00, z10, z01, z11)) return true;
  if (cellBridgesSingularity(z00, z10, z01, z11, zSpan)) return true;
  return cellInteriorSingularity(ast, xs, ys, zs, i, j, nx, params);
}

function gridIndex(i, j, nx) {
  return j * (nx + 1) + i;
}

function sampleGridSync(ast, domain, nx, ny, params, cancelled) {
  const xs = new Array(nx + 1);
  const ys = new Array(ny + 1);
  const zs = new Array((nx + 1) * (ny + 1));
  for (let i = 0; i <= nx; i++) xs[i] = domain.xmin + ((domain.xmax - domain.xmin) * i) / nx;
  for (let j = 0; j <= ny; j++) ys[j] = domain.ymin + ((domain.ymax - domain.ymin) * j) / ny;
  let defined = 0;
  let holes = 0;
  for (let j = 0; j <= ny; j++) {
    if (cancelled && cancelled()) return { ok: false, reason: "cancelled" };
    for (let i = 0; i <= nx; i++) {
      const z = evalSurfaceZ(ast, xs[i], ys[j], params);
      const idx = gridIndex(i, j, nx);
      if (definedZ(z)) {
        zs[idx] = z;
        defined += 1;
      } else {
        zs[idx] = NaN;
        holes += 1;
      }
    }
  }
  return { ok: true, xs, ys, zs, defined, holes };
}

async function sampleGridAsync(ast, domain, nx, ny, params, cancelled) {
  const xs = new Array(nx + 1);
  const ys = new Array(ny + 1);
  const zs = new Array((nx + 1) * (ny + 1));
  for (let i = 0; i <= nx; i++) xs[i] = domain.xmin + ((domain.xmax - domain.xmin) * i) / nx;
  for (let j = 0; j <= ny; j++) ys[j] = domain.ymin + ((domain.ymax - domain.ymin) * j) / ny;
  let defined = 0;
  let holes = 0;
  for (let j = 0; j <= ny; j++) {
    if (cancelled && cancelled()) return { ok: false, reason: "cancelled" };
    for (let i = 0; i <= nx; i++) {
      const z = evalSurfaceZ(ast, xs[i], ys[j], params);
      const idx = gridIndex(i, j, nx);
      if (definedZ(z)) {
        zs[idx] = z;
        defined += 1;
      } else {
        zs[idx] = NaN;
        holes += 1;
      }
    }
    if (j % 4 === 3) await yieldTick();
  }
  return { ok: true, xs, ys, zs, defined, holes };
}

function zSpanOf(zs) {
  let min = Infinity;
  let max = -Infinity;
  for (const z of zs) {
    if (!definedZ(z)) continue;
    min = Math.min(min, z);
    max = Math.max(max, z);
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { zmin: 0, zmax: 1, span: 1 };
  return { zmin: min, zmax: max, span: Math.max(1e-9, max - min) };
}

function maxCellError(ast, domain, grid, params) {
  const { xs, ys, zs } = grid;
  const nx = xs.length - 1;
  const ny = ys.length - 1;
  let worst = 0;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const z00 = zs[gridIndex(i, j, nx)];
      const z10 = zs[gridIndex(i + 1, j, nx)];
      const z01 = zs[gridIndex(i, j + 1, nx)];
      const z11 = zs[gridIndex(i + 1, j + 1, nx)];
      if (!cellDefined(z00, z10, z01, z11)) continue;
      const xm = (xs[i] + xs[i + 1]) / 2;
      const ym = (ys[j] + ys[j + 1]) / 2;
      const zm = evalSurfaceZ(ast, xm, ym, params);
      if (!definedZ(zm)) {
        worst = Math.max(worst, 1);
        continue;
      }
      const pred = (z00 + z10 + z01 + z11) / 4;
      worst = Math.max(worst, Math.abs(zm - pred));
    }
  }
  return worst;
}

function chooseAdaptiveRes(ast, domain, requested, params, cancelled) {
  let nx = clampRes(requested);
  let ny = nx;
  let grid = sampleGridSync(ast, domain, nx, ny, params, cancelled);
  if (!grid.ok) return grid;
  const tol = 0.08;
  while (nx < SURFACE_MAX_RES) {
    if (cancelled && cancelled()) return { ok: false, reason: "cancelled" };
    const err = maxCellError(ast, domain, grid, params);
    if (err <= tol) break;
    const next = clampRes(Math.ceil(nx * 1.5));
    if (next === nx) break;
    nx = next;
    ny = next;
    grid = sampleGridSync(ast, domain, nx, ny, params, cancelled);
    if (!grid.ok) return grid;
  }
  return { ok: true, nx, ny, grid };
}

async function chooseAdaptiveResAsync(ast, domain, requested, params, cancelled) {
  let nx = clampRes(requested);
  let ny = nx;
  let grid = await sampleGridAsync(ast, domain, nx, ny, params, cancelled);
  if (!grid.ok) return grid;
  const tol = 0.08;
  while (nx < SURFACE_MAX_RES) {
    if (cancelled && cancelled()) return { ok: false, reason: "cancelled" };
    const err = maxCellError(ast, domain, grid, params);
    if (err <= tol) break;
    const next = clampRes(Math.ceil(nx * 1.5));
    if (next === nx) break;
    nx = next;
    ny = next;
    grid = await sampleGridAsync(ast, domain, nx, ny, params, cancelled);
    if (!grid.ok) return grid;
  }
  return { ok: true, nx, ny, grid };
}

function addTri(indices, a, b, c) {
  indices.push(a, b, c);
}

function computeNormals(vertices, indices) {
  const normals = vertices.map(() => ({ x: 0, y: 0, z: 0 }));
  for (let t = 0; t < indices.length; t += 3) {
    const ia = indices[t];
    const ib = indices[t + 1];
    const ic = indices[t + 2];
    const a = vertices[ia];
    const b = vertices[ib];
    const c = vertices[ic];
    const ux = b.x - a.x;
    const uy = b.y - a.y;
    const uz = b.z - a.z;
    const vx = c.x - a.x;
    const vy = c.y - a.y;
    const vz = c.z - a.z;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    normals[ia].x += nx; normals[ia].y += ny; normals[ia].z += nz;
    normals[ib].x += nx; normals[ib].y += ny; normals[ib].z += nz;
    normals[ic].x += nx; normals[ic].y += ny; normals[ic].z += nz;
  }
  return normals.map((n) => {
    const len = Math.hypot(n.x, n.y, n.z);
    if (!(len > 1e-12)) return { x: 0, y: 0, z: 1 };
    return { x: n.x / len, y: n.y / len, z: n.z / len };
  });
}

function meshFromGrid(grid, nx, ny, ast, params) {
  const { xs, ys, zs } = grid;
  const span = zSpanOf(zs);
  const vertices = [];
  const indexOf = new Array(zs.length).fill(-1);
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const gi = gridIndex(i, j, nx);
      if (!definedZ(zs[gi])) continue;
      indexOf[gi] = vertices.length;
      vertices.push({ x: xs[i], y: ys[j], z: zs[gi] });
    }
  }
  const indices = [];
  let skipped = 0;
  let cells = 0;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      cells += 1;
      if (cellOmitted(ast, xs, ys, zs, i, j, nx, span.span, params)) {
        skipped += 1;
        continue;
      }
      const i00 = gridIndex(i, j, nx);
      const i10 = gridIndex(i + 1, j, nx);
      const i01 = gridIndex(i, j + 1, nx);
      const i11 = gridIndex(i + 1, j + 1, nx);
      const a = indexOf[i00];
      const b = indexOf[i10];
      const c = indexOf[i11];
      const d = indexOf[i01];
      addTri(indices, a, b, c);
      addTri(indices, a, c, d);
    }
  }
  const normals = computeNormals(vertices, indices);
  return {
    vertices,
    normals,
    indices,
    triangles: indices.length / 3,
    skippedCells: skipped,
    cells,
    holes: grid.holes,
    defined: grid.defined,
    zmin: span.zmin,
    zmax: span.zmax,
    xs,
    ys,
    zs,
  };
}

export function buildSurfaceMesh(spec, { cancelled } = {}) {
  const domainN = normalizeDomain(spec.domain || spec);
  if (!domainN.ok) return domainN;
  if (!spec.ast) return { ok: false, reason: "bad-ast" };
  const adaptive = spec.adaptive !== false;
  const requested = clampRes(spec.nx || spec.resolution || SURFACE_DEFAULT_RES);
  let nx;
  let ny;
  let grid;
  if (adaptive) {
    const chosen = chooseAdaptiveRes(spec.ast, domainN.domain, requested, spec.params || {}, cancelled);
    if (!chosen.ok) return chosen;
    nx = chosen.nx;
    ny = chosen.ny;
    grid = chosen.grid;
  } else {
    nx = requested;
    ny = clampRes(spec.ny || requested);
    grid = sampleGridSync(spec.ast, domainN.domain, nx, ny, spec.params || {}, cancelled);
    if (!grid.ok) return grid;
  }
  const mesh = meshFromGrid(grid, nx, ny, spec.ast, spec.params || {});
  return {
    ok: true,
    domain: domainN.domain,
    nx,
    ny,
    requested,
    adaptive,
    ...mesh,
  };
}

export async function buildSurfaceMeshAsync(spec, { cancelled, generation } = {}) {
  const domainN = normalizeDomain(spec.domain || spec);
  if (!domainN.ok) return domainN;
  if (!spec.ast) return { ok: false, reason: "bad-ast" };
  const adaptive = spec.adaptive !== false;
  const requested = clampRes(spec.nx || spec.resolution || SURFACE_DEFAULT_RES);
  let nx;
  let ny;
  let grid;
  if (adaptive) {
    const chosen = await chooseAdaptiveResAsync(spec.ast, domainN.domain, requested, spec.params || {}, cancelled);
    if (!chosen.ok) return chosen;
    nx = chosen.nx;
    ny = chosen.ny;
    grid = chosen.grid;
  } else {
    nx = requested;
    ny = clampRes(spec.ny || requested);
    grid = await sampleGridAsync(spec.ast, domainN.domain, nx, ny, spec.params || {}, cancelled);
    if (!grid.ok) return grid;
  }
  if (cancelled && cancelled()) return { ok: false, reason: "cancelled" };
  const mesh = meshFromGrid(grid, nx, ny, spec.ast, spec.params || {});
  return {
    ok: true,
    generation: generation == null ? null : generation,
    domain: domainN.domain,
    nx,
    ny,
    requested,
    adaptive,
    ...mesh,
  };
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function edgeCross(p, q, zp, zq, iso) {
  if (!definedZ(zp) || !definedZ(zq)) return null;
  if ((zp - iso) * (zq - iso) > 0) return null;
  if (Math.abs(zp - zq) < 1e-14) return null;
  const t = (iso - zp) / (zq - zp);
  if (t < -1e-12 || t > 1 + 1e-12) return null;
  return { x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t), z: lerp(zp, zq, t) };
}

function planeHeightAt(plane, x, y) {
  const n = planeNormal(plane);
  if (Math.abs(n.z) < 1e-10) return NaN;
  return -(n.x * x + n.y * y + plane.d) / n.z;
}

export function planeFromZ(c) {
  const z = Number(c);
  if (!finite3(z)) return null;
  return {
    type: "plane3",
    nx: 0,
    ny: 0,
    nz: 1,
    d: -z,
    ox: 0,
    oy: 0,
    oz: z,
    ux: 1,
    uy: 0,
    uz: 0,
    vx: 0,
    vy: 1,
    vz: 0,
  };
}

export function intersectSurfacePlane(surface, plane) {
  if (!surface || !surface.xs || !plane) return { ok: false, reason: "missing", polylines: [] };
  const n = planeNormal(plane);
  if (Math.abs(n.z) < 1e-8) {
    return { ok: false, reason: "vertical-plane", polylines: [], note: "vertical plane cuts are deferred" };
  }
  const nx = surface.nx;
  const ny = surface.ny;
  const segments = [];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const x0 = surface.xs[i];
      const x1 = surface.xs[i + 1];
      const y0 = surface.ys[j];
      const y1 = surface.ys[j + 1];
      const z00 = surface.zs[gridIndex(i, j, nx)];
      const z10 = surface.zs[gridIndex(i + 1, j, nx)];
      const z01 = surface.zs[gridIndex(i, j + 1, nx)];
      const z11 = surface.zs[gridIndex(i + 1, j + 1, nx)];
      const zSpan = Math.max(1e-9, (surface.zmax ?? 1) - (surface.zmin ?? 0));
      if (cellOmitted(surface.ast, surface.xs, surface.ys, surface.zs, i, j, nx, zSpan, surface.params || {})) continue;
      const g00 = z00 - planeHeightAt(plane, x0, y0);
      const g10 = z10 - planeHeightAt(plane, x1, y0);
      const g01 = z01 - planeHeightAt(plane, x0, y1);
      const g11 = z11 - planeHeightAt(plane, x1, y1);
      if (![g00, g10, g01, g11].every(finite3)) continue;
      const p00 = { x: x0, y: y0 };
      const p10 = { x: x1, y: y0 };
      const p01 = { x: x0, y: y1 };
      const p11 = { x: x1, y: y1 };
      const hits = [
        edgeCross(p00, p10, g00, g10, 0),
        edgeCross(p10, p11, g10, g11, 0),
        edgeCross(p11, p01, g11, g01, 0),
        edgeCross(p01, p00, g01, g00, 0),
      ].filter(Boolean);
      if (hits.length === 2) {
        const a = hits[0];
        const b = hits[1];
        a.z = planeHeightAt(plane, a.x, a.y);
        b.z = planeHeightAt(plane, b.x, b.y);
        if (definedZ(a.z) && definedZ(b.z)) segments.push([a, b]);
      } else if (hits.length === 4) {
        const mid = (g00 + g10 + g01 + g11) / 4;
        const pairs = mid >= 0 ? [[hits[0], hits[1]], [hits[2], hits[3]]] : [[hits[0], hits[3]], [hits[1], hits[2]]];
        for (const [a, b] of pairs) {
          a.z = planeHeightAt(plane, a.x, a.y);
          b.z = planeHeightAt(plane, b.x, b.y);
          if (definedZ(a.z) && definedZ(b.z)) segments.push([a, b]);
        }
      }
    }
  }
  return { ok: true, segments, count: segments.length };
}

export function sampleParametricCurve(spec, params = {}, { cancelled } = {}) {
  const t0 = Number(spec.t0);
  const t1 = Number(spec.t1);
  if (![t0, t1].every(finite3) || !(t1 > t0)) return { ok: false, reason: "bad-interval", polylines: [] };
  const n = Math.max(8, Math.min(CURVE_MAX_SAMPLES, Math.round(Number(spec.n) || CURVE_DEFAULT_SAMPLES)));
  const polylines = [];
  let cur = [];
  let holes = 0;
  for (let i = 0; i <= n; i++) {
    if (cancelled && cancelled()) return { ok: false, reason: "cancelled", polylines: [] };
    const t = t0 + ((t1 - t0) * i) / n;
    const env = { ...params, t };
    const x = evalAst(spec.xAst, env);
    const y = evalAst(spec.yAst, env);
    const z = evalAst(spec.zAst, env);
    if (![x, y, z].every(finite3) || Math.abs(x) > SURFACE_Z_LIMIT || Math.abs(y) > SURFACE_Z_LIMIT || Math.abs(z) > SURFACE_Z_LIMIT) {
      holes += 1;
      if (cur.length > 1) polylines.push(cur);
      cur = [];
      continue;
    }
    if (cur.length) {
      const prev = cur[cur.length - 1];
      const jump = Math.hypot(x - prev.x, y - prev.y, z - prev.z);
      if (jump > 20) {
        if (cur.length > 1) polylines.push(cur);
        cur = [{ x, y, z, t }];
        continue;
      }
    }
    cur.push({ x, y, z, t });
  }
  if (cur.length > 1) polylines.push(cur);
  return { ok: true, polylines, samples: n + 1, holes, t0, t1, n };
}

export function heightColor(z, zmin, zmax) {
  const span = Math.max(1e-9, zmax - zmin);
  const t = Math.max(0, Math.min(1, (z - zmin) / span));
  const r = Math.round(40 + 180 * t);
  const g = Math.round(90 + 70 * (1 - Math.abs(t - 0.5) * 2));
  const b = Math.round(200 - 140 * t);
  return { r: r / 255, g: g / 255, b: b / 255 };
}

export function surface3FromEval(ev) {
  if (!ev || ev.status !== "valid" || !ev.value || ev.value.type !== "surface3") return null;
  return ev.value;
}

export function curve3FromEval(ev) {
  if (!ev || ev.status !== "valid" || !ev.value || ev.value.type !== "curve3") return null;
  return ev.value;
}
