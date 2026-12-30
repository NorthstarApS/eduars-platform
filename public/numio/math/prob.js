/** Original distribution algorithms for Numio P4A/P4B.
 * Normal, binomial, Poisson. No remote API. No eval/Function. Original code only.
 * PDF/PMF is distinct from CDF. Probabilities do not depend on plot sampling.
 * P4B: inverse CDF / percentile where mathematically defined.
 */

import { parseExpression, evalAst, localeSpec, formatNumber } from "./expr.js";

export const SCHEMA = "numio-prob-v1";
export const DISTROS = ["normal", "binomial", "poisson"];
export const VIEWS = ["density", "cumulative"];
export const MODES = ["left", "interval", "right", "two"];
export const PRECISIONS = ["standard", "high"];
export const DISPLAYS = ["decimal", "percent"];

export const LIMITS = {
  nMax: 10000,
  lambdaMax: 1e6,
  muAbsMax: 1e12,
  sigmaMax: 1e12,
  boundAbsMax: 1e12,
  plotSamplesMax: 720,
  tableRowsMax: 400,
  poissonTail: 1e-16,
  inputCharsMax: 80,
  poissonQuantileMax: 40000,
};

const LOG_SQRT_2PI = 0.5 * Math.log(2 * Math.PI);
const SQRT2 = Math.SQRT2;

function finite(n) {
  return typeof n === "number" && Number.isFinite(n);
}

export function clampProb(p) {
  if (!finite(p)) return p;
  if (p < 0 && p > -1e-12) return 0;
  if (p > 1 && p < 1 + 1e-12) return 1;
  return p;
}

function fail(reason, extra = {}) {
  return { ok: false, reason, ...extra };
}

function ok(value, extra = {}) {
  return { ok: true, value, ...extra };
}

function erfSeries(x) {
  const ax = Math.abs(x);
  const x2 = ax * ax;
  let term = ax;
  let sum = ax;
  for (let n = 1; n < 120; n++) {
    term *= -x2 / n;
    const add = term / (2 * n + 1);
    sum += add;
    if (Math.abs(add) <= 1e-18 * Math.max(1, Math.abs(sum))) break;
  }
  const erf = (2 / Math.sqrt(Math.PI)) * sum;
  return x < 0 ? -erf : erf;
}

function erfcAsymptotic(ax) {
  const z = ax * ax;
  let term = 1;
  let sum = 1;
  for (let n = 1; n < 60; n++) {
    const next = term * (-(2 * n - 1) / (2 * z));
    if (Math.abs(next) >= Math.abs(term)) break;
    term = next;
    sum += term;
    if (Math.abs(term) < 1e-18) break;
  }
  return Math.exp(-z) / (ax * Math.sqrt(Math.PI)) * sum;
}

/** Complementary error function. Uses Math.erfc when present. */
export function erfc(x) {
  if (typeof Math.erfc === "function") return Math.erfc(x);
  if (x === 0) return 1;
  const ax = Math.abs(x);
  const c = ax < 2.2 ? 1 - erfSeries(ax) : erfcAsymptotic(ax);
  return x >= 0 ? c : 2 - c;
}

export function normalPdf(x, mu, sigma) {
  if (!finite(x) || !finite(mu) || !finite(sigma) || sigma <= 0) return NaN;
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z - Math.log(sigma) - LOG_SQRT_2PI);
}

export function normalCdf(x, mu, sigma) {
  if (!finite(x) || !finite(mu) || !finite(sigma) || sigma <= 0) return NaN;
  const z = (x - mu) / sigma;
  return clampProb(0.5 * erfc(-z / SQRT2));
}

export function normalSf(x, mu, sigma) {
  if (!finite(x) || !finite(mu) || !finite(sigma) || sigma <= 0) return NaN;
  const z = (x - mu) / sigma;
  return clampProb(0.5 * erfc(z / SQRT2));
}

/** Acklam rational approximation for the standard normal quantile, then Newton polish. */
function invNormAcklam(p) {
  const a = [
    -3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02,
    1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00,
  ];
  const b = [
    -5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02,
    6.680131188771972e+01, -1.328068155288572e+01,
  ];
  const c = [
    -7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00,
    -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00,
  ];
  const d = [
    7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00,
    3.754408661907416e+00,
  ];
  const plow = 0.02425;
  const phigh = 1 - plow;
  let q;
  let r;
  if (p < plow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5])
      / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > phigh) {
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5])
      / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  q = p - 0.5;
  r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q
    / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

export function validateAlpha(dist, alpha) {
  if (!finite(alpha)) return fail("alpha-domain");
  if (dist === "binomial") {
    if (!(alpha > 0 && alpha <= 1)) return fail("alpha-domain-discrete");
    return ok(true);
  }
  if (!(alpha > 0 && alpha < 1)) return fail("alpha-domain");
  return ok(true);
}

export function normalQuantile(alpha, mu, sigma) {
  if (!finite(mu) || !finite(sigma) || sigma <= 0) return fail("sigma-domain");
  const domain = validateAlpha("normal", alpha);
  if (!domain.ok) return domain;
  if (alpha === 0.5) return ok(mu, { z: 0 });
  let z = invNormAcklam(alpha);
  if (!finite(z)) return fail("numeric");
  for (let i = 0; i < 6; i++) {
    const pdf = normalPdf(z, 0, 1);
    if (!(pdf > 0) || !finite(pdf)) break;
    const err = normalCdf(z, 0, 1) - alpha;
    const step = err / pdf;
    if (!finite(step)) break;
    z -= step;
    if (Math.abs(step) < 1e-14) break;
  }
  const x = mu + sigma * z;
  if (!finite(x) || Math.abs(x) > LIMITS.boundAbsMax) return fail("too-large");
  return ok(x, { z });
}

export function binomialQuantile(n, p, alpha) {
  if (!Number.isInteger(n) || n < 0 || !finite(p) || p < 0 || p > 1) return fail("p-domain");
  const domain = validateAlpha("binomial", alpha);
  if (!domain.ok) return domain;
  if (n === 0 || p === 0) return ok(0);
  if (p === 1) return ok(n);
  const pmf = binomialPmfTable(n, p);
  let cdf = 0;
  for (let k = 0; k <= n; k++) {
    cdf += pmf[k];
    if (cdf + 1e-15 >= alpha) return ok(k, { cdf: clampProb(cdf) });
  }
  return ok(n, { cdf: 1 });
}

export function poissonQuantile(lambda, alpha) {
  if (!finite(lambda) || lambda < 0) return fail("lambda-domain");
  const domain = validateAlpha("poisson", alpha);
  if (!domain.ok) return domain;
  if (lambda === 0) return ok(0);
  let pmf = Math.exp(-lambda);
  let cdf = 0;
  const kMax = Math.min(LIMITS.poissonQuantileMax, Math.max(
    poissonSupport(lambda).k1,
    Math.ceil(lambda + 20 * Math.sqrt(lambda) + 40),
  ));
  for (let k = 0; k <= kMax; k++) {
    if (!finite(pmf) || pmf < 0) pmf = 0;
    cdf += pmf;
    if (cdf + 1e-15 >= alpha) return ok(k, { cdf: clampProb(cdf) });
    pmf *= lambda / (k + 1);
  }
  return fail("quantile-unresolved");
}

export function quantileAt(dist, set, alpha) {
  if (dist === "normal") return normalQuantile(alpha, set.mu, set.sigma);
  if (dist === "binomial") return binomialQuantile(set.n, set.p, alpha);
  if (dist === "poisson") return poissonQuantile(set.lambda, alpha);
  return fail("dist-domain");
}

function logChoose(n, k) {
  if (k < 0 || k > n) return -Infinity;
  k = Math.min(k, n - k);
  let s = 0;
  for (let i = 1; i <= k; i++) s += Math.log(n - k + i) - Math.log(i);
  return s;
}

export function binomialPmf(n, p, k) {
  if (!Number.isInteger(n) || n < 0 || !finite(p) || p < 0 || p > 1) return NaN;
  if (!Number.isInteger(k)) return 0;
  if (k < 0 || k > n) return 0;
  if (n === 0) return k === 0 ? 1 : 0;
  if (p === 0) return k === 0 ? 1 : 0;
  if (p === 1) return k === n ? 1 : 0;
  const logp = logChoose(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p);
  if (logp < -745) return 0;
  return Math.exp(logp);
}

function binomialPmfTable(n, p) {
  const pmf = new Float64Array(n + 1);
  if (n === 0 || p === 0) {
    pmf[0] = 1;
    return pmf;
  }
  if (p === 1) {
    pmf[n] = 1;
    return pmf;
  }
  const mode = Math.min(n, Math.max(0, Math.floor((n + 1) * p)));
  pmf[mode] = binomialPmf(n, p, mode);
  for (let k = mode; k < n; k++) {
    pmf[k + 1] = pmf[k] * ((n - k) / (k + 1)) * (p / (1 - p));
  }
  for (let k = mode; k > 0; k--) {
    pmf[k - 1] = pmf[k] * (k / (n - k + 1)) * ((1 - p) / p);
  }
  let sum = 0;
  for (let k = 0; k <= n; k++) {
    if (!finite(pmf[k]) || pmf[k] < 0) pmf[k] = 0;
    sum += pmf[k];
  }
  if (sum > 0 && Math.abs(sum - 1) > 1e-12) {
    for (let k = 0; k <= n; k++) pmf[k] /= sum;
  }
  return pmf;
}

export function binomialCdf(n, p, k) {
  if (!Number.isInteger(n) || n < 0 || !finite(p) || p < 0 || p > 1) return NaN;
  if (!finite(k)) return NaN;
  const kk = Math.floor(k);
  if (kk < 0) return 0;
  if (kk >= n) return 1;
  if (n === 0 || p === 0) return 1;
  if (p === 1) return kk >= n ? 1 : 0;
  const pmf = binomialPmfTable(n, p);
  let s = 0;
  for (let i = 0; i <= kk; i++) s += pmf[i];
  return clampProb(s);
}

export function binomialSfRight(n, p, a) {
  // P(X >= a) for real a, discrete: 1 - F(ceil(a) - 1)
  if (!finite(a)) return NaN;
  return clampProb(1 - binomialCdf(n, p, Math.ceil(a) - 1));
}

function logFactorial(k) {
  let s = 0;
  for (let i = 2; i <= k; i++) s += Math.log(i);
  return s;
}

export function poissonPmf(lambda, k) {
  if (!finite(lambda) || lambda < 0) return NaN;
  if (!Number.isInteger(k) || k < 0) return 0;
  if (lambda === 0) return k === 0 ? 1 : 0;
  const logp = k * Math.log(lambda) - lambda - logFactorial(k);
  if (logp < -745) return 0;
  return Math.exp(logp);
}

export function poissonSupport(lambda) {
  if (lambda === 0) return { k0: 0, k1: 0 };
  const sd = Math.sqrt(lambda);
  const span = Math.max(20, Math.ceil(12 * sd + 10));
  const k0 = Math.max(0, Math.floor(lambda - span));
  const k1 = Math.min(LIMITS.nMax * 4, Math.ceil(lambda + span));
  return { k0, k1 };
}

function poissonPmfTable(lambda) {
  const { k0, k1 } = poissonSupport(lambda);
  const pmf = new Float64Array(k1 + 1);
  if (lambda === 0) {
    pmf[0] = 1;
    return { pmf, k0: 0, k1: 0, mass: 1 };
  }
  const mode = Math.min(k1, Math.max(k0, Math.floor(lambda)));
  pmf[mode] = poissonPmf(lambda, mode);
  for (let k = mode; k < k1; k++) pmf[k + 1] = pmf[k] * lambda / (k + 1);
  for (let k = mode; k > 0; k--) pmf[k - 1] = pmf[k] * k / lambda;
  let mass = 0;
  for (let k = 0; k <= k1; k++) {
    if (!finite(pmf[k]) || pmf[k] < 0) pmf[k] = 0;
    mass += pmf[k];
  }
  return { pmf, k0, k1, mass };
}

export function poissonCdf(lambda, k) {
  if (!finite(lambda) || lambda < 0 || !finite(k)) return NaN;
  const kk = Math.floor(k);
  if (kk < 0) return 0;
  if (lambda === 0) return 1;
  const { pmf, k1, mass } = poissonPmfTable(lambda);
  if (kk >= k1) return clampProb(Math.min(1, mass > 0 ? 1 : 1));
  let s = 0;
  const last = Math.min(kk, k1);
  for (let i = 0; i <= last; i++) s += pmf[i];
  if (mass > 0 && Math.abs(mass - 1) > 0 && Math.abs(mass - 1) < 1e-10) s /= mass;
  return clampProb(s);
}

export function poissonPmfSum(lambda) {
  if (!finite(lambda) || lambda < 0) return NaN;
  if (lambda === 0) return 1;
  return poissonPmfTable(lambda).mass;
}

export function defaultSets() {
  return {
    normal: { mu: 0, sigma: 1, a: -1, b: 1, alpha: 0.5 },
    binomial: { n: 10, p: 0.5, a: 2, b: 4, alpha: 0.5 },
    poisson: { lambda: 2, a: 0, b: 2, alpha: 0.5 },
  };
}

export function emptyProbDoc() {
  return {
    schema: SCHEMA,
    revision: 0,
    dist: "normal",
    view: "density",
    mode: "interval",
    precision: "standard",
    display: "decimal",
    sets: defaultSets(),
  };
}

export function cloneProbDoc(doc) {
  return JSON.parse(JSON.stringify(doc));
}

export function isDiscrete(dist) {
  return dist === "binomial" || dist === "poisson";
}

export function currentSet(doc) {
  return doc.sets[doc.dist];
}

export function parseParam(src, locale = "da") {
  const raw = String(src == null ? "" : src).trim();
  if (!raw) return fail("empty");
  if (raw.length > LIMITS.inputCharsMax) return fail("too-large");
  const parsed = parseExpression(raw, locale);
  if (!parsed.ok) return fail(parsed.reason || "malformed");
  const value = evalAst(parsed.ast, {});
  if (!finite(value)) return fail("domain");
  if (Math.abs(value) > LIMITS.boundAbsMax) return fail("too-large");
  return ok(value);
}

export function validateParams(dist, set) {
  if (dist === "normal") {
    if (!finite(set.mu) || Math.abs(set.mu) > LIMITS.muAbsMax) return fail("mu-domain");
    if (!finite(set.sigma) || set.sigma <= 0) return fail("sigma-domain");
    if (set.sigma > LIMITS.sigmaMax) return fail("too-large");
    return ok(true);
  }
  if (dist === "binomial") {
    if (!finite(set.n) || !Number.isInteger(set.n) || set.n < 0) return fail("n-domain");
    if (set.n > LIMITS.nMax) return fail("n-limit");
    if (!finite(set.p) || set.p < 0 || set.p > 1) return fail("p-domain");
    return ok(true);
  }
  if (dist === "poisson") {
    if (!finite(set.lambda) || set.lambda < 0) return fail("lambda-domain");
    if (set.lambda > LIMITS.lambdaMax) return fail("too-large");
    return ok(true);
  }
  return fail("dist-domain");
}

export function densityAt(dist, set, x) {
  if (dist === "normal") return normalPdf(x, set.mu, set.sigma);
  if (dist === "binomial") return binomialPmf(set.n, set.p, x);
  if (dist === "poisson") return poissonPmf(set.lambda, x);
  return NaN;
}

export function cdfAt(dist, set, x) {
  if (dist === "normal") return normalCdf(x, set.mu, set.sigma);
  if (dist === "binomial") return binomialCdf(set.n, set.p, x);
  if (dist === "poisson") return poissonCdf(set.lambda, x);
  return NaN;
}

function leftProb(dist, set, b) {
  if (!finite(b)) return fail("bound-domain");
  if (isDiscrete(dist)) return ok(cdfAt(dist, set, Math.floor(b)));
  return ok(cdfAt(dist, set, b));
}

function rightProb(dist, set, a) {
  if (!finite(a)) return fail("bound-domain");
  if (dist === "normal") return ok(normalSf(a, set.mu, set.sigma));
  if (dist === "binomial") return ok(binomialSfRight(set.n, set.p, a));
  if (dist === "poisson") return ok(clampProb(1 - poissonCdf(set.lambda, Math.ceil(a) - 1)));
  return fail("dist-domain");
}

function intervalProb(dist, set, a, b) {
  if (!finite(a) || !finite(b)) return fail("bound-domain");
  if (a > b) return fail("bounds-order");
  if (dist === "normal") {
    const p = clampProb(normalCdf(b, set.mu, set.sigma) - normalCdf(a, set.mu, set.sigma));
    return ok(p);
  }
  const hi = Math.floor(b);
  const lo = Math.ceil(a) - 1;
  const p = clampProb(cdfAt(dist, set, hi) - cdfAt(dist, set, lo));
  return ok(p);
}

function twoSidedProb(dist, set, a, b) {
  if (!finite(a) || !finite(b)) return fail("bound-domain");
  if (!(a < b)) return fail("bounds-order");
  const left = leftProb(dist, set, a);
  const right = rightProb(dist, set, b);
  if (!left.ok) return left;
  if (!right.ok) return right;
  return ok(clampProb(left.value + right.value));
}

export function formulaText(doc, locale = "da") {
  const spec = localeSpec(locale);
  const set = currentSet(doc);
  const a = formatBound(set.a, locale, isDiscrete(doc.dist));
  const b = formatBound(set.b, locale, isDiscrete(doc.dist));
  if (doc.dist === "normal") {
    const mu = formatNumber(set.mu, locale, 6);
    const sigma = formatNumber(set.sigma, locale, 6);
    const dens = "φ(x) = (1/(σ√(2π))) exp(−½((x−μ)/σ)²), μ=" + mu + ", σ=" + sigma;
    if (doc.view === "cumulative") {
      if (doc.mode === "left") return "F(x) = P(X ≤ x);  P(X ≤ " + b + ")";
      if (doc.mode === "right") return "P(X ≥ a) = 1 − F(a);  a=" + a;
      if (doc.mode === "two") return "P(X ≤ a eller X ≥ b) = F(a) + 1 − F(b);  a=" + a + ", b=" + b;
      return "P(a ≤ X ≤ b) = F(b) − F(a);  a=" + a + ", b=" + b;
    }
    if (doc.mode === "left") return dens + ";  P(X ≤ " + b + ")";
    if (doc.mode === "right") return dens + ";  P(X ≥ " + a + ")";
    if (doc.mode === "two") return dens + ";  P(X ≤ " + a + " eller X ≥ " + b + ")";
    return dens + ";  P(" + a + " ≤ X ≤ " + b + ")";
  }
  if (doc.dist === "binomial") {
    const n = String(set.n);
    const p = formatNumber(set.p, locale, 6);
    const mass = "P(X=k) = C(n,k) p^k (1−p)^{n−k}, n=" + n + ", p=" + p;
    if (doc.mode === "left") return mass + ";  P(X ≤ " + b + ")";
    if (doc.mode === "right") return mass + ";  P(X ≥ " + a + ") = 1 − F(⌈a⌉−1)";
    if (doc.mode === "two") return mass + ";  P(X ≤ " + a + " eller X ≥ " + b + ")";
    return mass + ";  P(" + a + " ≤ X ≤ " + b + ") = F(⌊b⌋) − F(⌈a⌉−1)";
  }
  const lambda = formatNumber(set.lambda, locale, 6);
  const mass = "P(X=k) = e^{−λ} λ^k / k!, λ=" + lambda;
  void spec;
  if (doc.mode === "left") return mass + ";  P(X ≤ " + b + ")";
  if (doc.mode === "right") return mass + ";  P(X ≥ " + a + ") = 1 − F(⌈a⌉−1)";
  if (doc.mode === "two") return mass + ";  P(X ≤ " + a + " eller X ≥ " + b + ")";
  return mass + ";  P(" + a + " ≤ X ≤ " + b + ") = F(⌊b⌋) − F(⌈a⌉−1)";
}

export function formatBound(x, locale, discrete) {
  if (!finite(x)) return "–";
  if (discrete && Number.isInteger(x)) return String(x);
  return formatNumber(x, locale, 6);
}

export function formatProb(p, locale, precision, display) {
  if (!finite(p)) return "–";
  const digits = precision === "high" ? 12 : 6;
  if (display === "percent") {
    const pct = p * 100;
    return formatNumber(pct, locale, digits) + " %";
  }
  return formatNumber(p, locale, digits);
}

export function inverseFormulaText(doc, locale = "da") {
  const set = currentSet(doc);
  const alpha = formatNumber(set.alpha, locale, 8);
  if (doc.dist === "normal") {
    const mu = formatNumber(set.mu, locale, 6);
    const sigma = formatNumber(set.sigma, locale, 6);
    return "x_α = μ + σ Φ⁻¹(α);  α=" + alpha + ", μ=" + mu + ", σ=" + sigma;
  }
  if (doc.dist === "binomial") {
    return "k_α = min{k : F(k) ≥ α};  α=" + alpha + ", n=" + String(set.n)
      + ", p=" + formatNumber(set.p, locale, 6);
  }
  return "k_α = min{k : F(k) ≥ α};  α=" + alpha + ", λ=" + formatNumber(set.lambda, locale, 6);
}

export function evaluateDoc(doc) {
  if (!doc || doc.schema !== SCHEMA) return fail("schema");
  const dist = doc.dist;
  const set = currentSet(doc);
  if (!set) return fail("dist-domain");
  const params = validateParams(dist, set);
  if (!params.ok) return params;
  if (!finite(set.a) || !finite(set.b)) return fail("bound-domain");
  if (Math.abs(set.a) > LIMITS.boundAbsMax || Math.abs(set.b) > LIMITS.boundAbsMax) return fail("too-large");
  let result;
  if (doc.mode === "left") result = leftProb(dist, set, set.b);
  else if (doc.mode === "right") result = rightProb(dist, set, set.a);
  else if (doc.mode === "two") result = twoSidedProb(dist, set, set.a, set.b);
  else result = intervalProb(dist, set, set.a, set.b);
  if (!result.ok) return result;
  const p = clampProb(result.value);
  if (!finite(p) || p < 0 || p > 1) return fail("numeric");
  return ok(p, {
    formula: formulaText(doc),
    shade: shadeSpec(doc),
  });
}

export function evaluateInverse(doc) {
  if (!doc || doc.schema !== SCHEMA) return fail("schema");
  const dist = doc.dist;
  const set = currentSet(doc);
  if (!set) return fail("dist-domain");
  const params = validateParams(dist, set);
  if (!params.ok) return params;
  const q = quantileAt(dist, set, set.alpha);
  if (!q.ok) return q;
  return ok(q.value, {
    formula: inverseFormulaText(doc),
    cdf: q.cdf,
    z: q.z,
  });
}

export function shadeSpec(doc) {
  const set = currentSet(doc);
  if (doc.mode === "left") return { kind: "left", a: null, b: set.b };
  if (doc.mode === "right") return { kind: "right", a: set.a, b: null };
  if (doc.mode === "two") return { kind: "two", a: set.a, b: set.b };
  return { kind: "interval", a: set.a, b: set.b };
}

export function snapBound(dist, x) {
  if (!finite(x)) return x;
  if (isDiscrete(dist)) return Math.round(x);
  return x;
}

export function plotDomain(doc) {
  const set = currentSet(doc);
  if (doc.dist === "normal") {
    const mu = set.mu;
    const sigma = set.sigma;
    return { x0: mu - 4.2 * sigma, x1: mu + 4.2 * sigma, y0: 0, y1: doc.view === "cumulative" ? 1.08 : Math.max(0.45, 1.15 * normalPdf(mu, mu, sigma)) };
  }
  if (doc.dist === "binomial") {
    return { x0: -0.6, x1: set.n + 0.6, y0: 0, y1: doc.view === "cumulative" ? 1.08 : 1 };
  }
  const { k1 } = poissonSupport(set.lambda);
  const hi = Math.max(8, k1, Math.ceil(set.lambda + 4 * Math.sqrt(Math.max(set.lambda, 1))));
  return { x0: -0.6, x1: hi + 0.6, y0: 0, y1: doc.view === "cumulative" ? 1.08 : 1 };
}

export function samplePlot(doc, samples = 240) {
  const n = Math.max(16, Math.min(LIMITS.plotSamplesMax, samples | 0));
  const set = currentSet(doc);
  const params = validateParams(doc.dist, set);
  if (!params.ok) return { ok: false, reason: params.reason, points: [] };
  const domain = plotDomain(doc);
  const points = [];
  if (doc.dist === "normal") {
    for (let i = 0; i <= n; i++) {
      const x = domain.x0 + (domain.x1 - domain.x0) * (i / n);
      const y = doc.view === "cumulative" ? cdfAt("normal", set, x) : densityAt("normal", set, x);
      points.push({ x, y });
    }
    return { ok: true, points, domain, kind: "curve" };
  }
  const kMin = 0;
  const kMax = doc.dist === "binomial" ? set.n : poissonSupport(set.lambda).k1;
  const span = kMax - kMin + 1;
  const step = span > LIMITS.plotSamplesMax ? Math.ceil(span / LIMITS.plotSamplesMax) : 1;
  for (let k = kMin; k <= kMax; k += step) {
    const y = doc.view === "cumulative" ? cdfAt(doc.dist, set, k) : densityAt(doc.dist, set, k);
    points.push({ x: k, y, k });
  }
  return { ok: true, points, domain, kind: "bars" };
}

export function selectedKs(doc) {
  const set = currentSet(doc);
  if (!isDiscrete(doc.dist)) return [];
  const ks = [];
  const kMax = doc.dist === "binomial" ? set.n : poissonSupport(set.lambda).k1;
  for (let k = 0; k <= kMax; k++) {
    if (inSelection(doc, k)) ks.push(k);
  }
  return ks;
}

export function inSelection(doc, x) {
  const set = currentSet(doc);
  if (doc.mode === "left") {
    return isDiscrete(doc.dist) ? x <= Math.floor(set.b) : x <= set.b;
  }
  if (doc.mode === "right") {
    return isDiscrete(doc.dist) ? x >= Math.ceil(set.a) : x >= set.a;
  }
  if (doc.mode === "two") {
    if (!(set.a < set.b)) return false;
    if (isDiscrete(doc.dist)) return x <= Math.floor(set.a) || x >= Math.ceil(set.b);
    return x <= set.a || x >= set.b;
  }
  if (set.a > set.b) return false;
  if (isDiscrete(doc.dist)) return x >= Math.ceil(set.a) && x <= Math.floor(set.b);
  return x >= set.a && x <= set.b;
}

export function buildTable(doc, around = null) {
  if (!isDiscrete(doc.dist)) return { ok: true, rows: [], truncated: false, k0: 0, k1: -1 };
  const set = currentSet(doc);
  const params = validateParams(doc.dist, set);
  if (!params.ok) return { ok: false, reason: params.reason, rows: [] };
  const kMax = doc.dist === "binomial" ? set.n : poissonSupport(set.lambda).k1;
  const limit = LIMITS.tableRowsMax;
  let k0 = 0;
  let k1 = kMax;
  let truncated = false;
  if (kMax + 1 > limit) {
    truncated = true;
    const mid = around == null ? Math.round((set.a + set.b) / 2) : around;
    k0 = Math.max(0, Math.min(kMax - limit + 1, mid - Math.floor(limit / 2)));
    k1 = Math.min(kMax, k0 + limit - 1);
  }
  const rows = [];
  for (let k = k0; k <= k1; k++) {
    rows.push({
      k,
      pmf: densityAt(doc.dist, set, k),
      cdf: cdfAt(doc.dist, set, k),
      selected: inSelection(doc, k),
    });
  }
  return { ok: true, rows, truncated, k0, k1, kMax };
}

export function tableToCsv(table, locale = "da") {
  const spec = localeSpec(locale);
  const sep = spec.argSep === ";" ? ";" : ",";
  const lines = ["k" + sep + "P(X=k)" + sep + "P(X<=k)"];
  for (const row of table.rows || []) {
    const pmf = String(row.pmf).replace(".", spec.decimal);
    const cdf = String(row.cdf).replace(".", spec.decimal);
    lines.push(row.k + sep + pmf + sep + cdf);
  }
  return lines.join("\n");
}

export function bump(doc) {
  const next = cloneProbDoc(doc);
  next.revision = (next.revision || 0) + 1;
  return next;
}

export function loadProbDoc(raw) {
  if (!raw || raw.schema !== SCHEMA) return emptyProbDoc();
  const doc = emptyProbDoc();
  doc.revision = Number.isInteger(raw.revision) ? raw.revision : 0;
  if (DISTROS.includes(raw.dist)) doc.dist = raw.dist;
  if (VIEWS.includes(raw.view)) doc.view = raw.view;
  if (MODES.includes(raw.mode)) doc.mode = raw.mode;
  if (PRECISIONS.includes(raw.precision)) doc.precision = raw.precision;
  if (DISPLAYS.includes(raw.display)) doc.display = raw.display;
  const sets = defaultSets();
  for (const dist of DISTROS) {
    const src = raw.sets && raw.sets[dist] ? raw.sets[dist] : {};
    for (const key of Object.keys(sets[dist])) {
      if (finite(src[key])) sets[dist][key] = src[key];
    }
  }
  doc.sets = sets;
  return doc;
}

export function errorText(reason, locale = "da") {
  const da = {
    empty: "Angiv et tal.",
    malformed: "Udtrykket kunne ikke læses.",
    domain: "Værdien ligger uden for definitionsmængden.",
    "too-large": "Tallet er for stort til beregningen.",
    "mu-domain": "μ skal være et reelt tal.",
    "sigma-domain": "σ skal være større end 0.",
    "n-domain": "n skal være et heltal ≥ 0.",
    "n-limit": "n er over den tilladte grænse.",
    "p-domain": "p skal ligge mellem 0 og 1.",
    "alpha-domain": "α skal ligge strengt mellem 0 og 1.",
    "alpha-domain-discrete": "α skal være større end 0 og højst 1.",
    "quantile-unresolved": "Percentilen kunne ikke bestemmes inden for den dokumenterede søgegrænse.",
    "lambda-domain": "λ skal være ≥ 0.",
    "bound-domain": "Grænsen er ugyldig.",
    "bounds-order": "Venstre grænse skal være mindre end eller lig højre grænse.",
    "dist-domain": "Ukendt fordeling.",
    numeric: "Sandsynligheden kunne ikke beregnes stabilt.",
    schema: "Dokumentet er ikke en fordelingsfil.",
  };
  const de = {
    empty: "Bitte eine Zahl angeben.",
    malformed: "Der Ausdruck konnte nicht gelesen werden.",
    domain: "Der Wert liegt außerhalb des Definitionsbereichs.",
    "too-large": "Die Zahl ist zu groß für die Berechnung.",
    "mu-domain": "μ muss eine reelle Zahl sein.",
    "sigma-domain": "σ muss größer als 0 sein.",
    "n-domain": "n muss eine ganze Zahl ≥ 0 sein.",
    "n-limit": "n liegt über der zulässigen Grenze.",
    "p-domain": "p muss zwischen 0 und 1 liegen.",
    "alpha-domain": "α muss streng zwischen 0 und 1 liegen.",
    "alpha-domain-discrete": "α muss größer als 0 und höchstens 1 sein.",
    "quantile-unresolved": "Das Perzentil konnte innerhalb der dokumentierten Suchgrenze nicht bestimmt werden.",
    "lambda-domain": "λ muss ≥ 0 sein.",
    "bound-domain": "Die Grenze ist ungültig.",
    "bounds-order": "Die linke Grenze muss kleiner oder gleich der rechten sein.",
    "dist-domain": "Unbekannte Verteilung.",
    numeric: "Die Wahrscheinlichkeit konnte nicht stabil berechnet werden.",
    schema: "Das Dokument ist keine Verteilungsdatei.",
  };
  const en = {
    empty: "Enter a number.",
    malformed: "The expression could not be read.",
    domain: "The value is outside the domain.",
    "too-large": "The number is too large for this calculation.",
    "mu-domain": "μ must be a real number.",
    "sigma-domain": "σ must be greater than 0.",
    "n-domain": "n must be an integer ≥ 0.",
    "n-limit": "n is above the allowed limit.",
    "p-domain": "p must be between 0 and 1.",
    "alpha-domain": "α must lie strictly between 0 and 1.",
    "alpha-domain-discrete": "α must be greater than 0 and at most 1.",
    "quantile-unresolved": "The percentile could not be found within the documented search limit.",
    "lambda-domain": "λ must be ≥ 0.",
    "bound-domain": "The bound is invalid.",
    "bounds-order": "The left bound must be less than or equal to the right bound.",
    "dist-domain": "Unknown distribution.",
    numeric: "The probability could not be computed stably.",
    schema: "The document is not a distribution file.",
  };
  const pack = locale === "de" ? de : locale === "en" ? en : da;
  return pack[reason] || pack.domain;
}

export function twoSidedOrderError(locale = "da") {
  if (locale === "de") return "Für zweiseitig muss a kleiner als b sein.";
  if (locale === "en") return "For two-sided, a must be less than b.";
  return "Ved tosidet skal a være mindre end b.";
}
