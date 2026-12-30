/** Three.js view adapter for the Numio 3D workshop. Client-only. Math stays in the kernel. */

import { heightColor } from "./surface3.js";

const DEFAULT_VIEW = {
  theta: 0.7,
  phi: 1.05,
  radius: 12,
  target: { x: 0, y: 0, z: 0 },
};

function cloneView(v) {
  return {
    theta: v.theta,
    phi: v.phi,
    radius: v.radius,
    target: { x: v.target.x, y: v.target.y, z: v.target.z },
  };
}

export function detectWebGL(canvas) {
  try {
    const c = canvas || document.createElement("canvas");
    const opts = { failIfMajorPerformanceCaveat: false };
    return !!(c.getContext("webgl2", opts) || c.getContext("webgl", opts) || c.getContext("experimental-webgl", opts));
  } catch (e) {
    return false;
  }
}

export async function createSpace3Renderer(canvas, hooks = {}) {
  if (!detectWebGL(canvas) && !detectWebGL()) return { ok: false, reason: "no-webgl" };
  if (!detectWebGL(canvas)) return { ok: false, reason: "no-webgl" };
  let THREE;
  try {
    THREE = await import("./vendor/three.module.js");
  } catch (e) {
    return { ok: false, reason: "import-failed" };
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: "low-power",
      preserveDrawingBuffer: false,
    });
  } catch (e) {
    return { ok: false, reason: "no-webgl" };
  }
  if (!renderer.getContext()) {
    renderer.dispose();
    return { ok: false, reason: "no-webgl" };
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0xf7f6ff, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 400);
  const root = new THREE.Group();
  scene.add(root);
  scene.add(new THREE.AmbientLight(0xffffff, 0.72));
  const dir = new THREE.DirectionalLight(0xffffff, 0.55);
  dir.position.set(6, 10, 8);
  scene.add(dir);
  const grid = new THREE.GridHelper(20, 20, 0xc9c4ea, 0xe4e0f4);
  grid.rotation.x = Math.PI / 2;
  scene.add(grid);
  camera.up.set(0, 0, 1);
  const axes = new THREE.AxesHelper(4);
  scene.add(axes);

  const raycaster = new THREE.Raycaster();
  raycaster.params.Line.threshold = 0.12;
  raycaster.params.Points.threshold = 0.18;
  const pointer = new THREE.Vector2();
  const meshes = new Map();
  const listeners = [];
  let view = cloneView(DEFAULT_VIEW);
  let frame = 0;
  let disposed = false;
  let width = 1;
  let height = 1;
  let fpsFrames = 0;
  let fpsLast = performance.now();
  let fps = 0;
  let needsRender = true;

  function on(el, type, fn, opts) {
    el.addEventListener(type, fn, opts);
    listeners.push(() => el.removeEventListener(type, fn, opts));
  }

  function applyCamera() {
    const t = view.target;
    const sp = Math.sin(view.phi);
    camera.position.set(
      t.x + view.radius * sp * Math.cos(view.theta),
      t.y + view.radius * sp * Math.sin(view.theta),
      t.z + view.radius * Math.cos(view.phi),
    );
    camera.up.set(0, 0, 1);
    camera.lookAt(t.x, t.y, t.z);
    camera.updateMatrixWorld();
  }

  function resize() {
    const w = Math.max(1, canvas.clientWidth || canvas.width || 1);
    const h = Math.max(1, canvas.clientHeight || canvas.height || 1);
    if (w === width && h === height) return;
    width = w;
    height = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    needsRender = true;
  }

  function disposeObject(obj) {
    obj.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (m.map) m.map.dispose();
          m.dispose();
        }
      }
    });
  }

  function clearMeshes() {
    for (const obj of meshes.values()) {
      root.remove(obj);
      disposeObject(obj);
    }
    meshes.clear();
  }

  function colorOf(style, fallback) {
    try {
      return new THREE.Color(style && style.color ? style.color : fallback);
    } catch (e) {
      return new THREE.Color(fallback);
    }
  }

  function addPoint(id, p, style) {
    const geo = new THREE.SphereGeometry(0.12, 12, 10);
    const mat = new THREE.MeshLambertMaterial({ color: colorOf(style, "#5546D9") });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(p.x, p.y, p.z);
    mesh.userData = { id, kind: "point3" };
    root.add(mesh);
    meshes.set(id, mesh);
  }

  function addLine(id, A, B, style, kind) {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(A.x, A.y, A.z),
      new THREE.Vector3(B.x, B.y, B.z),
    ]);
    const mat = new THREE.LineBasicMaterial({ color: colorOf(style, "#23829e"), linewidth: 2 });
    const line = new THREE.Line(geo, mat);
    line.userData = { id, kind };
    root.add(line);
    meshes.set(id, line);
    if (kind === "vector3") {
      const dirV = new THREE.Vector3(B.x - A.x, B.y - A.y, B.z - A.z);
      const len = dirV.length() || 1;
      const head = new THREE.ConeGeometry(0.08, 0.28, 10);
      const hmat = new THREE.MeshLambertMaterial({ color: colorOf(style, "#23829e") });
      const cone = new THREE.Mesh(head, hmat);
      cone.position.set(B.x, B.y, B.z);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirV.clone().normalize());
      cone.userData = { id, kind };
      root.add(cone);
      meshes.set(id + ":head", cone);
      void len;
    }
  }

  function addPlane(id, plane, style) {
    const geo = new THREE.PlaneGeometry(8, 8);
    const mat = new THREE.MeshLambertMaterial({
      color: colorOf(style, "#23829e"),
      transparent: true,
      opacity: style && style.opacity != null ? style.opacity : 0.22,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    const n = new THREE.Vector3(plane.nx, plane.ny, plane.nz).normalize();
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    mesh.position.set(plane.ox, plane.oy, plane.oz);
    mesh.userData = { id, kind: "plane3" };
    root.add(mesh);
    meshes.set(id, mesh);
  }

  function addSolid(id, solid, style) {
    const positions = [];
    for (const face of solid.faces) {
      if (face.length < 3) continue;
      for (let i = 1; i < face.length - 1; i++) {
        for (const idx of [face[0], face[i], face[i + 1]]) {
          const v = solid.vertices[idx];
          positions.push(v.x, v.y, v.z);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({
      color: colorOf(style, "#c47b12"),
      transparent: true,
      opacity: style && style.opacity != null ? style.opacity : 0.72,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData = { id, kind: "solid3" };
    root.add(mesh);
    meshes.set(id, mesh);
    const edges = new THREE.EdgesGeometry(geo, 20);
    const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x3f3a6b }));
    line.userData = { id, kind: "solid3" };
    root.add(line);
    meshes.set(id + ":edges", line);
  }

  function addSurface(id, surface, style) {
    const positions = [];
    const normals = [];
    const colors = [];
    const indices = surface.indices || [];
    const verts = surface.vertices || [];
    const norms = surface.normals || [];
    for (let i = 0; i < verts.length; i++) {
      const v = verts[i];
      const n = norms[i] || { x: 0, y: 0, z: 1 };
      const c = heightColor(v.z, surface.zmin, surface.zmax);
      positions.push(v.x, v.y, v.z);
      normals.push(n.x, n.y, n.z);
      colors.push(c.r, c.g, c.b);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    const opacity = style && style.opacity != null ? style.opacity : 0.78;
    const mat = new THREE.MeshLambertMaterial({
      color: colorOf(style, "#7c3aed"),
      vertexColors: true,
      transparent: opacity < 0.999,
      opacity,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData = { id, kind: "surface3" };
    root.add(mesh);
    meshes.set(id, mesh);
  }

  function addCurve(id, curve, style) {
    const group = new THREE.Group();
    group.userData = { id, kind: "curve3" };
    const color = colorOf(style, "#d1343b");
    for (const poly of curve.polylines || []) {
      if (!poly || poly.length < 2) continue;
      const pts = poly.map((p) => new THREE.Vector3(p.x, p.y, p.z));
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, linewidth: 2 }));
      line.userData = { id, kind: "curve3" };
      group.add(line);
    }
    root.add(group);
    meshes.set(id, group);
  }

  function objectSig(obj, v) {
    if (v.type === "surface3") {
      return JSON.stringify({
        kind: v.type,
        source: v.source,
        nx: v.nx,
        ny: v.ny,
        triangles: v.triangles,
        holes: v.holes,
        defined: v.defined,
        zmin: v.zmin,
        zmax: v.zmax,
        color: obj.style && obj.style.color,
        opacity: obj.style && obj.style.opacity,
      });
    }
    if (v.type === "curve3") {
      return JSON.stringify({
        kind: v.type,
        n: (v.polylines || []).length,
        samples: v.samples,
        color: obj.style && obj.style.color,
      });
    }
    return JSON.stringify({ kind: v.type, value: v, color: obj.style && obj.style.color, opacity: obj.style && obj.style.opacity });
  }

  function sync(doc, cache) {
    if (disposed) return;
    const keep = new Set();
    for (const obj of doc.objects) {
      if (obj.style && obj.style.hidden) continue;
      const ev = cache.get(obj.id);
      if (!ev || ev.status !== "valid" || !ev.value) continue;
      const v = ev.value;
      const sig = objectSig(obj, v);
      const existing = meshes.get(obj.id);
      if (existing && existing.userData && existing.userData.sig === sig) {
        keep.add(obj.id);
        if (v.type === "vector3") keep.add(obj.id + ":head");
        if (v.type === "solid3") keep.add(obj.id + ":edges");
        continue;
      }
      if (existing) {
        root.remove(existing);
        disposeObject(existing);
        meshes.delete(obj.id);
        for (const extra of [obj.id + ":head", obj.id + ":edges"]) {
          const node = meshes.get(extra);
          if (node) {
            root.remove(node);
            disposeObject(node);
            meshes.delete(extra);
          }
        }
      }
      if (v.type === "point3") addPoint(obj.id, v, obj.style);
      else if (v.type === "line3" || v.type === "segment3" || v.type === "vector3") addLine(obj.id, v.A, v.B, obj.style, v.type);
      else if (v.type === "plane3") addPlane(obj.id, v, obj.style);
      else if (v.type === "solid3") addSolid(obj.id, v, obj.style);
      else if (v.type === "surface3") addSurface(obj.id, v, obj.style);
      else if (v.type === "curve3") addCurve(obj.id, v, obj.style);
      const created = meshes.get(obj.id);
      if (created) created.userData.sig = sig;
      keep.add(obj.id);
      if (v.type === "vector3") keep.add(obj.id + ":head");
      if (v.type === "solid3") keep.add(obj.id + ":edges");
    }
    for (const [id, obj] of [...meshes.entries()]) {
      if (keep.has(id)) continue;
      root.remove(obj);
      disposeObject(obj);
      meshes.delete(id);
    }
    needsRender = true;
  }

  function worldBounds(doc, cache) {
    const pts = [];
    for (const obj of doc.objects) {
      const ev = cache.get(obj.id);
      if (!ev || ev.status !== "valid" || !ev.value) continue;
      const v = ev.value;
      if (v.type === "point3") pts.push(v);
      else if (v.A && v.B) pts.push(v.A, v.B);
      else if (v.vertices) pts.push(...v.vertices);
      else if (v.polylines) {
        for (const poly of v.polylines) pts.push(...poly);
      }
      else if (v.type === "plane3") pts.push({ x: v.ox, y: v.oy, z: v.oz });
    }
    return pts;
  }

  function fit(doc, cache) {
    const pts = worldBounds(doc, cache);
    if (!pts.length) {
      view = cloneView(DEFAULT_VIEW);
      applyCamera();
      needsRender = true;
      return;
    }
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (const p of pts) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
      minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
    }
    view.target = { x: (minX + maxX) / 2, y: (minY + maxY) / 2, z: (minZ + maxZ) / 2 };
    const span = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 2);
    view.radius = Math.max(4, span * 2.2);
    applyCamera();
    needsRender = true;
  }

  function setPreset(name) {
    if (name === "front") { view.theta = -Math.PI / 2; view.phi = Math.PI / 2; }
    else if (name === "top") { view.theta = -Math.PI / 2; view.phi = 0.08; }
    else if (name === "side") { view.theta = 0; view.phi = Math.PI / 2; }
    else if (name === "reset") view = cloneView(DEFAULT_VIEW);
    applyCamera();
    needsRender = true;
  }

  function setPointer(ev) {
    const r = canvas.getBoundingClientRect();
    pointer.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
  }

  function pick(ev) {
    setPointer(ev);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects([...meshes.values()], true);
    if (!hits.length) return null;
    const hit = hits[0];
    const id = (hit.object.userData && hit.object.userData.id) || null;
    return { id, point: { x: hit.point.x, y: hit.point.y, z: hit.point.z }, object: hit.object };
  }

  function ray(ev) {
    setPointer(ev);
    raycaster.setFromCamera(pointer, camera);
    const o = raycaster.ray.origin;
    const d = raycaster.ray.direction;
    return {
      origin: { x: o.x, y: o.y, z: o.z },
      dir: { x: d.x, y: d.y, z: d.z },
    };
  }

  function render() {
    if (disposed) return;
    resize();
    applyCamera();
    renderer.render(scene, camera);
    fpsFrames += 1;
    const now = performance.now();
    if (now - fpsLast >= 500) {
      fps = (fpsFrames * 1000) / (now - fpsLast);
      fpsFrames = 0;
      fpsLast = now;
    }
    needsRender = false;
  }

  function loop() {
    if (disposed) return;
    frame = requestAnimationFrame(loop);
    if (needsRender) render();
  }

  let drag = null;
  const pointers = new Map();

  function pinchState() {
    const pts = [...pointers.values()];
    if (pts.length < 2) return null;
    const dx = pts[0].x - pts[1].x;
    const dy = pts[0].y - pts[1].y;
    return { dist: Math.hypot(dx, dy), cx: (pts[0].x + pts[1].x) / 2, cy: (pts[0].y + pts[1].y) / 2 };
  }

  on(canvas, "pointerdown", (ev) => {
    canvas.setPointerCapture(ev.pointerId);
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pointers.size === 2) {
      drag = { kind: "pinch", pinch: pinchState() };
      return;
    }
    const pickHit = pick(ev);
    if (hooks.onPointerDown) {
      const handled = hooks.onPointerDown(ev, pickHit, ray(ev));
      if (handled) {
        drag = { kind: "tool" };
        return;
      }
    }
    drag = {
      kind: ev.button === 1 || ev.shiftKey || ev.button === 2 ? "pan" : "orbit",
      x: ev.clientX,
      y: ev.clientY,
    };
  });
  on(canvas, "pointermove", (ev) => {
    if (pointers.has(ev.pointerId)) pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (!drag) return;
    if (drag.kind === "pinch") {
      const now = pinchState();
      if (now && drag.pinch && now.dist > 0) {
        view.radius = Math.max(1.2, Math.min(80, view.radius * (drag.pinch.dist / now.dist)));
        needsRender = true;
      }
      drag.pinch = now;
      return;
    }
    if (drag.kind === "tool") {
      if (hooks.onPointerMove) hooks.onPointerMove(ev, pick(ev), ray(ev));
      return;
    }
    const dx = ev.clientX - drag.x;
    const dy = ev.clientY - drag.y;
    drag.x = ev.clientX;
    drag.y = ev.clientY;
    if (drag.kind === "pan") {
      const panScale = view.radius * 0.0025;
      const right = new THREE.Vector3();
      const up = new THREE.Vector3();
      camera.matrixWorld.extractBasis(right, up, new THREE.Vector3());
      view.target.x -= right.x * dx * panScale;
      view.target.y -= right.y * dx * panScale;
      view.target.z -= right.z * dx * panScale;
      view.target.x += up.x * dy * panScale;
      view.target.y += up.y * dy * panScale;
      view.target.z += up.z * dy * panScale;
    } else {
      view.theta -= dx * 0.008;
      view.phi = Math.max(0.08, Math.min(Math.PI - 0.08, view.phi + dy * 0.008));
    }
    needsRender = true;
  });
  function endPointer(ev) {
    pointers.delete(ev.pointerId);
    if (drag && drag.kind === "tool" && hooks.onPointerUp) hooks.onPointerUp(ev, pick(ev), ray(ev));
    if (pointers.size < 2 && drag && drag.kind === "pinch") drag = null;
    if (pointers.size === 0) drag = null;
  }
  on(canvas, "pointerup", endPointer);
  on(canvas, "pointercancel", endPointer);
  on(canvas, "wheel", (ev) => {
    ev.preventDefault();
    const factor = ev.deltaY > 0 ? 1.08 : 0.92;
    view.radius = Math.max(1.2, Math.min(80, view.radius * factor));
    needsRender = true;
  }, { passive: false });
  on(canvas, "contextmenu", (ev) => ev.preventDefault());
  on(window, "resize", () => { needsRender = true; });

  applyCamera();
  resize();
  loop();

  return {
    ok: true,
    threeRevision: THREE.REVISION,
    sync,
    fit,
    setPreset,
    pick,
    ray,
    render,
    requestRender() { needsRender = true; },
    getView: () => cloneView(view),
    setView(next) {
      view = cloneView({ ...view, ...next, target: next.target || view.target });
      applyCamera();
      needsRender = true;
    },
    getFps: () => fps,
    snapshot() {
      if (disposed) return null;
      render();
      try {
        return canvas.toDataURL("image/png");
      } catch (e) {
        return null;
      }
    },
    measureFps(ms = 700) {
      return new Promise((resolve) => {
        let frames = 0;
        const start = performance.now();
        const tick = () => {
          if (disposed) return resolve(0);
          needsRender = true;
          render();
          frames += 1;
          if (performance.now() - start >= ms) {
            fps = (frames * 1000) / (performance.now() - start);
            resolve(fps);
            return;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    },
    memory() {
      return {
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        listeners: listeners.length,
        meshes: meshes.size,
      };
    },
    listenerCount: () => listeners.length,
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frame);
      for (const off of listeners) off();
      listeners.length = 0;
      clearMeshes();
      disposeObject(scene);
      renderer.dispose();
    },
  };
}
