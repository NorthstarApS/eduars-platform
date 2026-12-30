/** World <-> screen. Uniform zoom, one y-flip. DPR is render-only. */

export function createViewport(init = {}) {
  return {
    x: Number.isFinite(init.x) ? init.x : 0,
    y: Number.isFinite(init.y) ? init.y : 0,
    k: Number.isFinite(init.k) && init.k > 0 ? init.k : 48,
  };
}

export function toScreen(view, p) {
  return { x: p.x * view.k + view.x, y: -p.y * view.k + view.y };
}

export function toWorld(view, s) {
  return { x: (s.x - view.x) / view.k, y: (view.y - s.y) / view.k };
}

export function worldScreenWorld(view, p) {
  return toWorld(view, toScreen(view, p));
}

export function zoomAt(view, screen, factor, minK = 8, maxK = 400) {
  const before = toWorld(view, screen);
  const k = Math.max(minK, Math.min(maxK, view.k * factor));
  const next = { ...view, k };
  const after = toScreen(next, before);
  next.x += screen.x - after.x;
  next.y += screen.y - after.y;
  return next;
}

export function pan(view, dx, dy) {
  return { ...view, x: view.x + dx, y: view.y + dy };
}

export function fitPoints(points, width, height, pad = 48) {
  if (!points.length || width < 8 || height < 8) {
    return { x: width / 2, y: height / 2, k: 48 };
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const dx = Math.max(1e-6, maxX - minX);
  const dy = Math.max(1e-6, maxY - minY);
  const k = Math.max(8, Math.min(400, Math.min((width - pad * 2) / dx, (height - pad * 2) / dy)));
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return { k, x: width / 2 - cx * k, y: height / 2 + cy * k };
}

export function adaptiveStep(k) {
  const raw = 80 / k;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  const step = n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10;
  return step * pow;
}
