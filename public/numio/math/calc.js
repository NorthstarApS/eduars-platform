/** Numeric derivative, tangent and definite integral. Interval is required.
 * Symbolic CAS is not implemented.
 */

const EPS = 1e-12;

function finite(n) {
  return Number.isFinite(n);
}

export function documentedInterval(a, b) {
  const x0 = Number(a);
  const x1 = Number(b);
  if (![x0, x1].every(finite)) return { ok: false, reason: "interval-required" };
  if (!(x1 > x0)) return { ok: false, reason: "interval-order" };
  return { ok: true, a: x0, b: x1, label: "[" + x0 + "; " + x1 + "]" };
}

function poleLike(fn, x, y) {
  if (!finite(y)) return true;
  const h = 1e-5;
  const yl = fn(x - h);
  const yr = fn(x + h);
  if (!finite(yl) || !finite(yr)) return true;
  if (Math.abs(y) > 1e6) return true;
  if (Math.abs(yl) > 1e4 && Math.abs(yr) > 1e4 && yl * yr < 0) return true;
  return false;
}

export function findDiscontinuities(fn, a, b, samples = 240) {
  const hits = [];
  const n = Math.max(32, samples);
  const dx = (b - a) / n;
  let prevX = a;
  let prevY = fn(prevX);
  if (!finite(prevY)) hits.push(prevX);
  for (let i = 1; i <= n; i++) {
    const x = a + i * dx;
    const y = fn(x);
    if (!finite(y) || poleLike(fn, x, y)) hits.push(x);
    else if (finite(prevY) && Math.abs(y - prevY) > 1e3 && prevY * y < 0) hits.push((prevX + x) / 2);
    prevX = x;
    prevY = y;
  }
  const uniq = [];
  for (const x of hits) {
    if (!uniq.some((u) => Math.abs(u - x) < dx * 1.5)) uniq.push(x);
  }
  return uniq;
}

export function numericDerivative(fn, x, interval) {
  const spec = documentedInterval(interval && interval.a, interval && interval.b);
  if (!spec.ok) return spec;
  const x0 = Number(x);
  if (!finite(x0)) return { ok: false, reason: "bad-x", interval: spec };
  if (x0 < spec.a - EPS || x0 > spec.b + EPS) return { ok: false, reason: "x-outside-interval", interval: spec };
  const y0 = fn(x0);
  if (!finite(y0) || poleLike(fn, x0, y0)) {
    return { ok: false, reason: "discontinuity", interval: spec, at: x0 };
  }
  const h = Math.max(1e-6, (spec.b - spec.a) * 1e-5);
  if (x0 - h < spec.a - 1e-9 || x0 + h > spec.b + 1e-9) {
    const disc = findDiscontinuities(fn, spec.a, spec.b);
    if (disc.length) return { ok: false, reason: "discontinuity", interval: spec, discontinuities: disc };
  }
  const yp = fn(x0 + h);
  const ym = fn(x0 - h);
  if (!finite(yp) || !finite(ym) || poleLike(fn, x0 + h, yp) || poleLike(fn, x0 - h, ym)) {
    return { ok: false, reason: "discontinuity", interval: spec, at: x0 };
  }
  const nearby = findDiscontinuities(fn, Math.max(spec.a, x0 - 8 * h), Math.min(spec.b, x0 + 8 * h), 40);
  if (nearby.length) return { ok: false, reason: "discontinuity", interval: spec, discontinuities: nearby };
  const value = (yp - ym) / (2 * h);
  if (!finite(value)) return { ok: false, reason: "undefined", interval: spec };
  return {
    ok: true,
    value,
    x: x0,
    y: y0,
    method: "central-difference",
    h,
    interval: spec,
    label: "approx",
  };
}

export function tangentAt(fn, x, interval) {
  const d = numericDerivative(fn, x, interval);
  if (!d.ok) return d;
  return {
    ok: true,
    x: d.x,
    y: d.y,
    slope: d.value,
    intercept: d.y - d.value * d.x,
    interval: d.interval,
    method: d.method,
    label: "approx",
    at(t) {
      return d.y + d.value * (t - d.x);
    },
  };
}

export function numericIntegral(fn, a, b, interval) {
  const spec = documentedInterval(interval && interval.a != null ? interval.a : a, interval && interval.b != null ? interval.b : b);
  if (!spec.ok) return spec;
  const lo = Number(a);
  const hi = Number(b);
  if (![lo, hi].every(finite)) return { ok: false, reason: "bad-bounds", interval: spec };
  if (lo === hi) return { ok: true, value: 0, a: lo, b: hi, interval: spec, method: "simpson", label: "approx" };
  const left = Math.min(lo, hi);
  const right = Math.max(lo, hi);
  if (left < spec.a - 1e-9 || right > spec.b + 1e-9) {
    return { ok: false, reason: "bounds-outside-interval", interval: spec };
  }
  const disc = findDiscontinuities(fn, left, right);
  if (disc.length) return { ok: false, reason: "discontinuity", interval: spec, discontinuities: disc };
  let n = 200;
  if (n % 2) n += 1;
  const h = (right - left) / n;
  let sum = fn(left) + fn(right);
  if (!finite(sum)) return { ok: false, reason: "discontinuity", interval: spec };
  for (let i = 1; i < n; i++) {
    const y = fn(left + i * h);
    if (!finite(y)) return { ok: false, reason: "discontinuity", interval: spec };
    sum += y * (i % 2 === 0 ? 2 : 4);
  }
  let value = (h / 3) * sum;
  if (lo > hi) value = -value;
  if (!finite(value)) return { ok: false, reason: "undefined", interval: spec };
  return {
    ok: true,
    value,
    a: lo,
    b: hi,
    interval: spec,
    method: "simpson",
    n,
    label: "approx",
  };
}
