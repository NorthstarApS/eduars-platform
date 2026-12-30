/** Numio 3D math: vectors, planes, solids, measures. DOM-free. No renderer. */

export const EPS3 = 1e-10;

export function finite3(n) {
  return typeof n === "number" && Number.isFinite(n);
}

export function vec3(x = 0, y = 0, z = 0) {
  return { x: Number(x), y: Number(y), z: Number(z) };
}

export function clone3(p) {
  return { x: p.x, y: p.y, z: p.z };
}

export function add3(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function sub3(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function scale3(a, s) {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

export function dot3(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function cross3(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function norm3(a) {
  return Math.hypot(a.x, a.y, a.z);
}

export function normalize3(a) {
  const n = norm3(a);
  if (!(n > EPS3)) return null;
  return { x: a.x / n, y: a.y / n, z: a.z / n };
}

export function dist3(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

export function midpoint3(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
}

export function nearly3(a, b, eps = 1e-9) {
  return Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
}

export function point3Value(p, extra = {}) {
  return { type: "point3", x: p.x, y: p.y, z: p.z, ...extra };
}

export function isPoint3(v) {
  return v && v.type === "point3" && finite3(v.x) && finite3(v.y) && finite3(v.z);
}

export function collinear3(a, b, c, eps = 1e-9) {
  const ab = sub3(b, a);
  const ac = sub3(c, a);
  return norm3(cross3(ab, ac)) <= eps * Math.max(1, norm3(ab) * norm3(ac));
}

export function planeFromPoints(a, b, c) {
  if (collinear3(a, b, c)) return { ok: false, reason: "collinear" };
  const n = normalize3(cross3(sub3(b, a), sub3(c, a)));
  if (!n) return { ok: false, reason: "collinear" };
  return planeFromNormalPoint(n, a);
}

export function planeFromNormalPoint(normal, point) {
  const n = normalize3(normal);
  if (!n) return { ok: false, reason: "zero-normal" };
  const d = -dot3(n, point);
  const helper = Math.abs(n.x) < 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
  const u = normalize3(cross3(n, helper));
  const v = cross3(n, u);
  return {
    ok: true,
    value: {
      type: "plane3",
      nx: n.x,
      ny: n.y,
      nz: n.z,
      d,
      ox: point.x,
      oy: point.y,
      oz: point.z,
      ux: u.x,
      uy: u.y,
      uz: u.z,
      vx: v.x,
      vy: v.y,
      vz: v.z,
    },
  };
}

export const DECLARED_PLANES = {
  xy: planeFromNormalPoint({ x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 0 }).value,
  xz: planeFromNormalPoint({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 0 }).value,
  yz: planeFromNormalPoint({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }).value,
};

export function planeNormal(plane) {
  return { x: plane.nx, y: plane.ny, z: plane.nz };
}

export function planeOrigin(plane) {
  return { x: plane.ox, y: plane.oy, z: plane.oz };
}

export function signedHeight(plane, p) {
  return dot3(planeNormal(plane), p) + plane.d;
}

export function projectOnPlane(plane, p) {
  const h = signedHeight(plane, p);
  return sub3(p, scale3(planeNormal(plane), h));
}

export function pointOnDeclaredPlane(plane, u, v, height) {
  const o = planeOrigin(plane);
  const U = { x: plane.ux, y: plane.uy, z: plane.uz };
  const V = { x: plane.vx, y: plane.vy, z: plane.vz };
  const n = planeNormal(plane);
  return add3(add3(add3(o, scale3(U, u)), scale3(V, v)), scale3(n, height));
}

export function planeUV(plane, p) {
  const rel = sub3(projectOnPlane(plane, p), planeOrigin(plane));
  return {
    u: dot3(rel, { x: plane.ux, y: plane.uy, z: plane.uz }),
    v: dot3(rel, { x: plane.vx, y: plane.vy, z: plane.vz }),
  };
}

export function rayPlaneIntersect(origin, dir, plane) {
  const n = planeNormal(plane);
  const denom = dot3(n, dir);
  if (Math.abs(denom) < EPS3) return null;
  const t = -(dot3(n, origin) + plane.d) / denom;
  if (!finite3(t)) return null;
  return add3(origin, scale3(dir, t));
}

export function offsetPlane(plane, height) {
  const n = planeNormal(plane);
  const o = add3(planeOrigin(plane), scale3(n, height));
  return planeFromNormalPoint(n, o).value;
}

export function polygonArea3(pts) {
  if (!pts || pts.length < 3) return 0;
  let acc = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < pts.length; i++) {
    acc = add3(acc, cross3(pts[i], pts[(i + 1) % pts.length]));
  }
  return 0.5 * norm3(acc);
}

export function tetraVolume(a, b, c, d) {
  return Math.abs(dot3(sub3(b, a), cross3(sub3(c, a), sub3(d, a)))) / 6;
}

export function meshVolume(vertices, faces) {
  if (!vertices.length || !faces.length) return 0;
  let vol = 0;
  const o = vertices[0];
  for (const face of faces) {
    if (face.length < 3) continue;
    for (let i = 1; i < face.length - 1; i++) {
      const a = vertices[face[0]];
      const b = vertices[face[i]];
      const c = vertices[face[i + 1]];
      vol += dot3(a, cross3(b, c));
    }
  }
  void o;
  return Math.abs(vol) / 6;
}

export function meshSurface(vertices, faces) {
  let s = 0;
  for (const face of faces) {
    s += polygonArea3(face.map((i) => vertices[i]));
  }
  return s;
}

function axisFrame(axis) {
  const w = normalize3(axis) || { x: 0, y: 0, z: 1 };
  const helper = Math.abs(w.z) < 0.9 ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 };
  const u = normalize3(cross3(helper, w));
  const v = cross3(w, u);
  return { u, v, w };
}

function circlePoints(center, radius, frame, n = 32) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    pts.push(add3(center, add3(scale3(frame.u, radius * Math.cos(t)), scale3(frame.v, radius * Math.sin(t)))));
  }
  return pts;
}

export function cubeMesh(a, origin = { x: 0, y: 0, z: 0 }) {
  const o = origin;
  const V = [
    { x: o.x, y: o.y, z: o.z },
    { x: o.x + a, y: o.y, z: o.z },
    { x: o.x + a, y: o.y + a, z: o.z },
    { x: o.x, y: o.y + a, z: o.z },
    { x: o.x, y: o.y, z: o.z + a },
    { x: o.x + a, y: o.y, z: o.z + a },
    { x: o.x + a, y: o.y + a, z: o.z + a },
    { x: o.x, y: o.y + a, z: o.z + a },
  ];
  const F = [
    [0, 1, 2, 3],
    [4, 7, 6, 5],
    [0, 4, 5, 1],
    [1, 5, 6, 2],
    [2, 6, 7, 3],
    [3, 7, 4, 0],
  ];
  return { vertices: V, faces: F };
}

export function boxMesh(a, b, c, origin = { x: 0, y: 0, z: 0 }) {
  const o = origin;
  const V = [
    { x: o.x, y: o.y, z: o.z },
    { x: o.x + a, y: o.y, z: o.z },
    { x: o.x + a, y: o.y + b, z: o.z },
    { x: o.x, y: o.y + b, z: o.z },
    { x: o.x, y: o.y, z: o.z + c },
    { x: o.x + a, y: o.y, z: o.z + c },
    { x: o.x + a, y: o.y + b, z: o.z + c },
    { x: o.x, y: o.y + b, z: o.z + c },
  ];
  const F = [
    [0, 1, 2, 3],
    [4, 7, 6, 5],
    [0, 4, 5, 1],
    [1, 5, 6, 2],
    [2, 6, 7, 3],
    [3, 7, 4, 0],
  ];
  return { vertices: V, faces: F };
}

export function pyramidMesh({ a, b, h, ox = 0, oy = 0, origin = { x: 0, y: 0, z: 0 } }) {
  const o = origin;
  const V = [
    { x: o.x, y: o.y, z: o.z },
    { x: o.x + a, y: o.y, z: o.z },
    { x: o.x + a, y: o.y + b, z: o.z },
    { x: o.x, y: o.y + b, z: o.z },
    { x: o.x + a / 2 + ox, y: o.y + b / 2 + oy, z: o.z + h },
  ];
  const F = [
    [0, 1, 2, 3],
    [0, 1, 4],
    [1, 2, 4],
    [2, 3, 4],
    [3, 0, 4],
  ];
  return { vertices: V, faces: F, apex: V[4], centered: Math.abs(ox) < EPS3 && Math.abs(oy) < EPS3 };
}

export function cylinderMesh({ r, h, center = { x: 0, y: 0, z: 0 }, axis = { x: 0, y: 0, z: 1 }, n = 32 }) {
  const frame = axisFrame(axis);
  const bot = circlePoints(center, r, frame, n);
  const topC = add3(center, scale3(frame.w, h));
  const top = circlePoints(topC, r, frame, n);
  const vertices = [...bot, ...top, center, topC];
  const faces = [];
  const botIdx = bot.map((_, i) => i);
  const topIdx = top.map((_, i) => n + i);
  faces.push(botIdx.slice().reverse());
  faces.push(topIdx);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    faces.push([i, j, n + j, n + i]);
  }
  return { vertices, faces, center, top: topC, axis: frame.w };
}

export function coneMesh({ r, h, center = { x: 0, y: 0, z: 0 }, axis = { x: 0, y: 0, z: 1 }, n = 32 }) {
  const frame = axisFrame(axis);
  const bot = circlePoints(center, r, frame, n);
  const apex = add3(center, scale3(frame.w, h));
  const vertices = [...bot, center, apex];
  const faces = [];
  faces.push(bot.map((_, i) => i).reverse());
  for (let i = 0; i < n; i++) faces.push([i, (i + 1) % n, n + 1]);
  return { vertices, faces, center, apex, axis: frame.w };
}

export function sphereMesh({ r, center = { x: 0, y: 0, z: 0 }, n = 16 }) {
  const vertices = [];
  const faces = [];
  for (let i = 0; i <= n; i++) {
    const v = i / n;
    const phi = v * Math.PI;
    for (let j = 0; j <= n; j++) {
      const u = j / n;
      const th = u * Math.PI * 2;
      vertices.push({
        x: center.x + r * Math.sin(phi) * Math.cos(th),
        y: center.y + r * Math.sin(phi) * Math.sin(th),
        z: center.z + r * Math.cos(phi),
      });
    }
  }
  const stride = n + 1;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const a = i * stride + j;
      faces.push([a, a + 1, a + stride + 1, a + stride]);
    }
  }
  return { vertices, faces, center };
}

export function cubeMeasures(a) {
  return {
    volume: a ** 3,
    surface: 6 * a * a,
    volumeFormula: "a³",
    surfaceFormula: "6a²",
    exact: true,
  };
}

export function boxMeasures(a, b, c) {
  return {
    volume: a * b * c,
    surface: 2 * (a * b + b * c + a * c),
    volumeFormula: "abc",
    surfaceFormula: "2(ab+bc+ac)",
    exact: true,
  };
}

export function cylinderMeasures(r, h) {
  return {
    volume: Math.PI * r * r * h,
    surface: 2 * Math.PI * r * r + 2 * Math.PI * r * h,
    volumeFormula: "πr²h",
    surfaceFormula: "2πr²+2πrh",
    exact: true,
  };
}

export function coneMeasures(r, h) {
  const s = Math.hypot(r, h);
  return {
    volume: (Math.PI * r * r * h) / 3,
    surface: Math.PI * r * r + Math.PI * r * s,
    volumeFormula: "πr²h/3",
    surfaceFormula: "πr²+πr√(r²+h²)",
    exact: true,
  };
}

export function sphereMeasures(r) {
  return {
    volume: (4 * Math.PI * r * r * r) / 3,
    surface: 4 * Math.PI * r * r,
    volumeFormula: "4πr³/3",
    surfaceFormula: "4πr²",
    exact: true,
  };
}

export function pyramidMeasures(mesh, { a, b, h, ox = 0, oy = 0 }) {
  const derivedV = meshVolume(mesh.vertices, mesh.faces);
  const derivedS = meshSurface(mesh.vertices, mesh.faces);
  const centered = Math.abs(ox) < 1e-9 && Math.abs(oy) < 1e-9;
  if (centered) {
    const baseArea = a * b;
    return {
      volume: (baseArea * h) / 3,
      surface: derivedS,
      volumeFormula: "baseArea·h/3",
      surfaceFormula: "faces",
      exact: true,
      derivedVolume: derivedV,
      derivedSurface: derivedS,
    };
  }
  return {
    volume: derivedV,
    surface: derivedS,
    volumeFormula: "faces",
    surfaceFormula: "faces",
    exact: false,
    derivedVolume: derivedV,
    derivedSurface: derivedS,
  };
}

export function solidMeasures(kind, params, mesh) {
  if (kind === "cube") return cubeMeasures(params.a);
  if (kind === "box") return boxMeasures(params.a, params.b, params.c);
  if (kind === "cylinder") return cylinderMeasures(params.r, params.h);
  if (kind === "cone") return coneMeasures(params.r, params.h);
  if (kind === "sphere") return sphereMeasures(params.r);
  if (kind === "pyramid") return pyramidMeasures(mesh, params);
  return { volume: meshVolume(mesh.vertices, mesh.faces), surface: meshSurface(mesh.vertices, mesh.faces), volumeFormula: "faces", surfaceFormula: "faces", exact: false };
}

export function formatMeasure(value, { pi = false } = {}) {
  if (!finite3(value)) return "—";
  if (pi) {
    const k = value / Math.PI;
    if (nearly3(k, Math.round(k * 1e6) / 1e6, 1e-8)) {
      const r = Math.round(k * 1e6) / 1e6;
      if (nearly3(r, Math.round(r))) return String(Math.round(r)) + "π";
      return String(r) + "π";
    }
  }
  const r = Math.round(value * 1e6) / 1e6;
  return String(Object.is(r, -0) ? 0 : r);
}

export function scalarFromEval(ev) {
  if (!ev || ev.status !== "valid" || !ev.value) return null;
  if (ev.value.type === "scalar" && finite3(ev.value.value)) return ev.value.value;
  if (ev.value.type === "measure" && finite3(ev.value.value)) return ev.value.value;
  return null;
}

export function point3FromEval(ev) {
  if (!ev || ev.status !== "valid" || !isPoint3(ev.value)) return null;
  return ev.value;
}

export function plane3FromEval(ev) {
  if (!ev || ev.status !== "valid" || !ev.value || ev.value.type !== "plane3") return null;
  return ev.value;
}

export function line3FromEval(ev) {
  if (!ev || ev.status !== "valid" || !ev.value) return null;
  const t = ev.value.type;
  if (t === "line3" || t === "segment3" || t === "vector3") return ev.value;
  return null;
}

export function solid3FromEval(ev) {
  if (!ev || ev.status !== "valid" || !ev.value || ev.value.type !== "solid3") return null;
  return ev.value;
}

export function resolveParam(args, ins, key, index) {
  const fromInput = scalarFromEval(ins[index]);
  if (fromInput != null) return fromInput;
  const n = Number(args[key]);
  return finite3(n) ? n : null;
}

export function axisFromArgs(args) {
  const ax = Number(args.ax);
  const ay = Number(args.ay);
  const az = Number(args.az);
  if ([ax, ay, az].every(finite3) && Math.hypot(ax, ay, az) > EPS3) return { x: ax, y: ay, z: az };
  return { x: 0, y: 0, z: 1 };
}

export function originFromArgs(args) {
  const x = Number(args.ox0);
  const y = Number(args.oy0);
  const z = Number(args.oz0);
  return {
    x: finite3(x) ? x : 0,
    y: finite3(y) ? y : 0,
    z: finite3(z) ? z : 0,
  };
}

export function dragOnPlane(plane, current, hit) {
  const h = signedHeight(plane, current);
  const proj = projectOnPlane(plane, hit);
  return add3(proj, scale3(planeNormal(plane), h));
}

export function dragOnAxis(origin, axis, hit) {
  const w = normalize3(axis);
  if (!w) return clone3(origin);
  const t = dot3(sub3(hit, origin), w);
  return add3(origin, scale3(w, t));
}

export function formatPoint3(p) {
  const f = (n) => {
    const r = Math.round(n * 1e6) / 1e6;
    return String(Object.is(r, -0) ? 0 : r);
  };
  return "(" + f(p.x) + ", " + f(p.y) + ", " + f(p.z) + ")";
}
