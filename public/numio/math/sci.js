/** Scientific calculator evaluation on the shared parser/AST.
 * Exact rationals where practical. No eval/Function. No general CAS.
 */

import {
  parseExpression,
  freeSymbols,
  localeSpec,
  FACT_MAX,
  COMB_N_MAX,
} from "./expr.js";

const PI = Math.PI;

function gcdBig(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a || 1n;
}

export class Rat {
  constructor(n, d = 1n) {
    n = BigInt(n);
    d = BigInt(d);
    if (d === 0n) throw new Error("rat-div0");
    if (d < 0n) {
      n = -n;
      d = -d;
    }
    const g = gcdBig(n, d);
    this.n = n / g;
    this.d = d / g;
  }
  add(o) { return new Rat(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o) { return new Rat(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o) { return new Rat(this.n * o.n, this.d * o.d); }
  div(o) {
    if (o.n === 0n) throw new Error("rat-div0");
    return new Rat(this.n * o.d, this.d * o.n);
  }
  neg() { return new Rat(-this.n, this.d); }
  inv() {
    if (this.n === 0n) throw new Error("rat-div0");
    return new Rat(this.d, this.n);
  }
  powInt(e) {
    if (e === 0n) return new Rat(1n);
    if (e < 0n) return this.inv().powInt(-e);
    let n = 1n;
    let d = 1n;
    let bn = this.n;
    let bd = this.d;
    let exp = e;
    while (exp > 0n) {
      if (exp & 1n) {
        n *= bn;
        d *= bd;
      }
      bn *= bn;
      bd *= bd;
      exp >>= 1n;
      if (n.toString(2).length > 4096 || d.toString(2).length > 4096) throw new Error("overflow");
    }
    return new Rat(n, d);
  }
  toNumber() { return Number(this.n) / Number(this.d); }
  isInt() { return this.d === 1n; }
  abs() { return this.n < 0n ? this.neg() : this; }
}

export function ratFromRaw(raw) {
  const s = String(raw || "");
  if (!s) return null;
  if (!s.includes(".")) {
    try { return new Rat(BigInt(s), 1n); } catch (e) { return null; }
  }
  const [w, f] = s.split(".");
  if (!/^\d+$/.test(w || "0") || !/^\d+$/.test(f)) return null;
  const den = 10n ** BigInt(f.length);
  const num = BigInt((w || "0") + f);
  return new Rat(num, den);
}

function ratFromNumber(v) {
  if (!Number.isFinite(v)) return null;
  if (Number.isInteger(v) && Math.abs(v) <= Number.MAX_SAFE_INTEGER) return new Rat(BigInt(v));
  return null;
}

function isPow10(d) {
  if (d <= 0n) return false;
  let x = d;
  while (x % 10n === 0n) x /= 10n;
  return x === 1n;
}

function formatRat(r, locale) {
  const spec = localeSpec(locale);
  if (r.d === 1n) return r.n.toString();
  if (isPow10(r.d)) {
    const neg = r.n < 0n;
    const n = neg ? -r.n : r.n;
    const digits = r.d.toString().length - 1;
    let s = n.toString().padStart(digits + 1, "0");
    const whole = s.slice(0, -digits) || "0";
    let frac = s.slice(-digits).replace(/0+$/, "");
    let out = frac ? whole + "." + frac : whole;
    if (spec.decimal === ",") out = out.replace(".", ",");
    return (neg ? "-" : "") + out;
  }
  return r.n.toString() + "/" + r.d.toString();
}

function formatApprox(n, locale, digits = 10) {
  if (!Number.isFinite(n)) return "–";
  const spec = localeSpec(locale);
  let s = String(Number(n.toPrecision(digits)));
  if (s.includes("e") || s.includes("E")) {
    if (spec.decimal === ",") s = s.replace(".", ",");
    return s;
  }
  const rounded = Number(n.toPrecision(12));
  s = String(rounded);
  if (Math.abs(rounded - Math.round(rounded)) < 1e-12) s = String(Math.round(rounded));
  else {
    const t = Number(rounded.toFixed(10));
    s = String(t);
  }
  if (spec.decimal === ",") s = s.replace(".", ",");
  return s;
}

function fail(reason, extra = {}) {
  return { ok: false, reason, ...extra };
}

function okExact(rat) {
  return { ok: true, exact: true, rat, value: rat.toNumber() };
}

function okApprox(value) {
  if (!Number.isFinite(value)) return fail("overflow");
  return { ok: true, exact: false, rat: null, value };
}

function asRat(res) {
  if (!res.ok) return res;
  if (res.exact && res.rat) return res;
  const r = ratFromNumber(res.value);
  if (r) return okExact(r);
  return res;
}

function toRad(x, angle) {
  return angle === "deg" ? (x * PI) / 180 : x;
}
function fromRad(x, angle) {
  return angle === "deg" ? (x * 180) / PI : x;
}

function factBig(n) {
  if (n < 0n) return fail("domain");
  if (n > BigInt(FACT_MAX)) return fail("overflow");
  let v = 1n;
  for (let i = 2n; i <= n; i++) {
    v *= i;
    if (v.toString(2).length > 4096) return fail("overflow");
  }
  return okExact(new Rat(v));
}

function combBig(n, k, perm) {
  if (n < 0n || k < 0n) return fail("domain");
  if (n > BigInt(COMB_N_MAX) || k > n) return fail(k > n ? "domain" : "overflow");
  let v = 1n;
  const kk = perm ? k : (k < n - k ? k : n - k);
  for (let i = 1n; i <= kk; i++) {
    v = perm ? v * (n - k + i) : (v * (n - kk + i)) / i;
    if (v.toString(2).length > 4096) return fail("overflow");
  }
  return okExact(new Rat(v));
}

function perfectSquare(r) {
  if (r.n < 0n) return null;
  const sn = sqrtBig(r.n);
  const sd = sqrtBig(r.d);
  if (sn == null || sd == null) return null;
  return new Rat(sn, sd);
}

function sqrtBig(n) {
  if (n < 0n) return null;
  if (n < 2n) return n;
  let x0 = n;
  let x1 = (n >> 1n) + 1n;
  while (x1 < x0) {
    x0 = x1;
    x1 = (x1 + n / x1) >> 1n;
  }
  return x0 * x0 === n ? x0 : null;
}

function evalExactNode(ast, env, angle) {
  if (!ast) return fail("malformed");
  switch (ast.k) {
    case "n": {
      if (ast.c === "pi" || ast.c === "e") return okApprox(ast.v);
      const r = ast.raw ? ratFromRaw(ast.raw) : ratFromNumber(ast.v);
      if (r) return okExact(r);
      return okApprox(ast.v);
    }
    case "sym": {
      const name = ast.v;
      if (!(name in env) && !(name.toLowerCase() in env) && !(name === "Ans" && "Ans" in env)) {
        if (name === "Ans" || name.toLowerCase() === "ans") return fail("empty-ans");
        return fail("unknown", { name });
      }
      const hit = env[name] ?? env[name.toLowerCase()] ?? env.Ans;
      if (hit && typeof hit === "object" && "ok" in hit) return hit;
      if (hit instanceof Rat) return okExact(hit);
      if (typeof hit === "number") {
        const r = ratFromNumber(hit);
        return r ? okExact(r) : okApprox(hit);
      }
      return fail("unknown", { name });
    }
    case "neg": {
      const a = evalExactNode(ast.a, env, angle);
      if (!a.ok) return a;
      if (a.exact) return okExact(a.rat.neg());
      return okApprox(-a.value);
    }
    case "fact": {
      const a = asRat(evalExactNode(ast.a, env, angle));
      if (!a.ok) return a;
      if (!a.exact || !a.rat.isInt()) return fail("domain");
      return factBig(a.rat.n);
    }
    case "pct": {
      const a = evalExactNode(ast.a, env, angle);
      if (!a.ok) return a;
      if (a.exact) return okExact(a.rat.div(new Rat(100n)));
      return okApprox(a.value / 100);
    }
    case "+":
    case "-":
    case "*":
    case "/": {
      const a = evalExactNode(ast.a, env, angle);
      const b = evalExactNode(ast.b, env, angle);
      if (!a.ok) return a;
      if (!b.ok) return b;
      if (ast.k === "/" && ((b.exact && b.rat.n === 0n) || (!b.exact && b.value === 0))) return fail("div0");
      if (a.exact && b.exact) {
        try {
          if (ast.k === "+") return okExact(a.rat.add(b.rat));
          if (ast.k === "-") return okExact(a.rat.sub(b.rat));
          if (ast.k === "*") return okExact(a.rat.mul(b.rat));
          return okExact(a.rat.div(b.rat));
        } catch (e) {
          if (String(e.message) === "overflow") return fail("overflow");
          if (String(e.message) === "rat-div0") return fail("div0");
          return fail("overflow");
        }
      }
      const av = a.value;
      const bv = b.value;
      let v;
      if (ast.k === "+") v = av + bv;
      else if (ast.k === "-") v = av - bv;
      else if (ast.k === "*") v = av * bv;
      else v = av / bv;
      return okApprox(v);
    }
    case "^": {
      const a = evalExactNode(ast.a, env, angle);
      const b = evalExactNode(ast.b, env, angle);
      if (!a.ok) return a;
      if (!b.ok) return b;
      if (a.exact && b.exact && b.rat.isInt()) {
        if (a.rat.n === 0n && b.rat.n < 0n) return fail("div0");
        try { return okExact(a.rat.powInt(b.rat.n)); }
        catch (e) { return fail(String(e.message) === "overflow" ? "overflow" : "overflow"); }
      }
      if (a.value < 0 && !Number.isInteger(b.value)) return fail("domain");
      const v = a.value ** b.value;
      return Number.isFinite(v) ? okApprox(v) : fail("overflow");
    }
    case "call":
      return evalExactCall(ast, env, angle);
    default:
      return fail("unsupported");
  }
}

function evalExactCall(ast, env, angle) {
  const args = [];
  for (const node of ast.args || []) {
    const r = evalExactNode(node, env, angle);
    if (!r.ok) return r;
    args.push(r);
  }
  const f = ast.f;
  const x = args[0];
  if (f === "sqrt") {
    if (x.value < 0) return fail("neg-sqrt");
    if (x.exact) {
      const s = perfectSquare(x.rat);
      if (s) return okExact(s);
    }
    return okApprox(Math.sqrt(x.value));
  }
  if (f === "abs") {
    if (x.exact) return okExact(x.rat.abs());
    return okApprox(Math.abs(x.value));
  }
  if (f === "sin" || f === "cos" || f === "tan") {
    const rad = toRad(x.value, angle);
    if (f === "tan") {
      const c = Math.cos(rad);
      if (Math.abs(c) < 1e-12) return fail("tan-undef");
    }
    if (angle === "deg" && x.exact && x.rat && x.rat.isInt()) {
      let d = Number(((x.rat.n % 360n) + 360n) % 360n);
      if (f === "sin" && (d === 30 || d === 150)) return { ok: true, exact: true, rat: new Rat(1n, 2n), value: 0.5 };
      if (f === "sin" && (d === 210 || d === 330)) return { ok: true, exact: true, rat: new Rat(-1n, 2n), value: -0.5 };
      if (f === "sin" && (d === 0 || d === 180)) return okExact(new Rat(0n));
      if (f === "sin" && d === 90) return okExact(new Rat(1n));
      if (f === "sin" && d === 270) return okExact(new Rat(-1n));
      if (f === "cos" && (d === 60 || d === 300)) return { ok: true, exact: true, rat: new Rat(1n, 2n), value: 0.5 };
      if (f === "cos" && (d === 0)) return okExact(new Rat(1n));
      if (f === "cos" && d === 90) return okExact(new Rat(0n));
      if (f === "cos" && d === 180) return okExact(new Rat(-1n));
    }
    if (angle === "rad" && ast.args[0] && isPiOver(ast.args[0], 6) && f === "sin") {
      return { ok: true, exact: true, rat: new Rat(1n, 2n), value: 0.5 };
    }
    const v = f === "sin" ? Math.sin(rad) : f === "cos" ? Math.cos(rad) : Math.tan(rad);
    return okApprox(v);
  }
  if (f === "asin" || f === "acos" || f === "atan") {
    if ((f === "asin" || f === "acos") && (x.value < -1 || x.value > 1)) return fail("domain");
    const v = f === "asin" ? Math.asin(x.value) : f === "acos" ? Math.acos(x.value) : Math.atan(x.value);
    return okApprox(fromRad(v, angle));
  }
  if (f === "exp") {
    const v = Math.exp(x.value);
    return Number.isFinite(v) ? okApprox(v) : fail("overflow");
  }
  if (f === "ln") {
    if (!(x.value > 0)) return fail("domain");
    if (ast.args[0] && ast.args[0].c === "e") return okExact(new Rat(1n));
    return okApprox(Math.log(x.value));
  }
  if (f === "log10" || (f === "log" && args.length === 1)) {
    if (!(x.value > 0)) return fail("domain");
    if (x.exact && x.rat.isInt() && x.rat.n > 0n) {
      let n = x.rat.n;
      let k = 0n;
      while (n % 10n === 0n) { n /= 10n; k += 1n; }
      if (n === 1n) return okExact(new Rat(k));
    }
    return okApprox(Math.log10(x.value));
  }
  if (f === "log") {
    if (!(x.value > 0) || !(args[1].value > 0) || args[1].value === 1) return fail("domain");
    return okApprox(Math.log(x.value) / Math.log(args[1].value));
  }
  if (f === "fact") {
    const a = asRat(x);
    if (!a.ok || !a.exact || !a.rat.isInt()) return fail("domain");
    return factBig(a.rat.n);
  }
  if (f === "ncr" || f === "npr") {
    const a = asRat(args[0]);
    const b = asRat(args[1]);
    if (!a.exact || !b.exact || !a.rat.isInt() || !b.rat.isInt()) return fail("domain");
    return combBig(a.rat.n, b.rat.n, f === "npr");
  }
  if (f === "mix") {
    if (args[2].value === 0) return fail("div0");
    if (args[0].exact && args[1].exact && args[2].exact) {
      try { return okExact(args[0].rat.add(args[1].rat.div(args[2].rat))); }
      catch (e) { return fail("div0"); }
    }
    return okApprox(args[0].value + args[1].value / args[2].value);
  }
  if (f === "min") return reduceStat(args, "min");
  if (f === "max") return reduceStat(args, "max");
  if (f === "mean") return meanExact(args);
  if (f === "median") return medianExact(args);
  if (f === "stdev") return stdevApprox(args, true);
  if (f === "stdevp") return stdevApprox(args, false);
  if (f === "if" || f === "piecewise") return fail("unsupported");
  return fail("unsupported");
}

function isPiOver(ast, den) {
  if (!ast) return false;
  if (ast.k === "/" && ast.a && ast.a.c === "pi" && ast.b && ast.b.k === "n" && ast.b.v === den) return true;
  return false;
}

function reduceStat(args, kind) {
  if (!args.length) return fail("domain");
  if (args.every((a) => a.exact)) {
    let best = args[0].rat;
    for (const a of args.slice(1)) {
      const cmp = a.rat.n * best.d - best.n * a.rat.d;
      if (kind === "min" ? cmp < 0n : cmp > 0n) best = a.rat;
    }
    return okExact(best);
  }
  const xs = args.map((a) => a.value);
  return okApprox(kind === "min" ? Math.min(...xs) : Math.max(...xs));
}

function meanExact(args) {
  if (!args.length) return fail("domain");
  if (args.every((a) => a.exact)) {
    let s = new Rat(0n);
    for (const a of args) s = s.add(a.rat);
    return okExact(s.div(new Rat(BigInt(args.length))));
  }
  const xs = args.map((a) => a.value);
  return okApprox(xs.reduce((p, c) => p + c, 0) / xs.length);
}

function medianExact(args) {
  if (!args.length) return fail("domain");
  if (args.every((a) => a.exact)) {
    const s = args.map((a) => a.rat).sort((a, b) => {
      const c = a.n * b.d - b.n * a.d;
      return c < 0n ? -1 : c > 0n ? 1 : 0;
    });
    const m = Math.floor(s.length / 2);
    if (s.length % 2) return okExact(s[m]);
    return okExact(s[m - 1].add(s[m]).div(new Rat(2n)));
  }
  const xs = args.map((a) => a.value).sort((a, b) => a - b);
  const m = Math.floor(xs.length / 2);
  return okApprox(xs.length % 2 ? xs[m] : (xs[m - 1] + xs[m]) / 2);
}

function stdevApprox(args, sample) {
  if (sample && args.length < 2) return fail("domain");
  if (!args.length) return fail("domain");
  const xs = args.map((a) => a.value);
  const mu = xs.reduce((p, c) => p + c, 0) / xs.length;
  const den = sample ? xs.length - 1 : xs.length;
  const v = xs.reduce((p, c) => p + (c - mu) * (c - mu), 0) / den;
  return okApprox(Math.sqrt(v));
}

export function formatSciResult(res, locale = "da", mode = "exact") {
  if (!res || !res.ok) return "";
  if (mode === "exact" && res.exact && res.rat) return formatRat(res.rat, locale);
  return formatApprox(res.value, locale);
}

export function evaluateSci(src, opts = {}) {
  const locale = opts.locale || "da";
  const angle = opts.angle === "rad" ? "rad" : "deg";
  const env = opts.env || {};
  const parsed = parseExpression(src, locale);
  if (!parsed.ok) return fail(parsed.reason === "empty" ? "malformed" : "malformed", { parse: parsed.reason });
  const symbols = freeSymbols(parsed.ast);
  for (const s of symbols) {
    const lower = s.toLowerCase();
    if (lower === "x" || lower === "y") return fail("unsupported", { name: s });
    if (lower === "ans") {
      if (!("Ans" in env) && !("ans" in env)) return fail("empty-ans");
      continue;
    }
    if (!(s in env) && !(lower in env)) return fail("unknown", { name: s });
  }
  const res = evalExactNode(parsed.ast, env, angle);
  if (!res.ok) return res;
  if (!Number.isFinite(res.value)) return fail("overflow");
  return { ...res, ast: parsed.ast, source: src };
}

function assignmentOf(src) {
  const m = String(src || "").trim().match(/^([A-Za-z][A-Za-z0-9_]*)\s*=\s*(.+)$/);
  if (!m) return null;
  const name = m[1];
  if (["x", "y", "pi", "e", "ans"].includes(name.toLowerCase())) return null;
  return { name, rhs: m[2].trim() };
}

export function emptySciDoc() {
  return {
    schema: "numio-sci-v1",
    angle: "deg",
    mode: "exact",
    rows: [],
    history: [],
    ans: null,
    ansExact: null,
    revision: 0,
    nextSeq: 1,
  };
}

export function cloneSciDoc(doc) {
  return JSON.parse(JSON.stringify(doc || emptySciDoc()));
}

function envFromAns(ans, ansExact) {
  const env = {};
  if (ansExact && ansExact.n != null) env.Ans = new Rat(BigInt(ansExact.n), BigInt(ansExact.d));
  else if (Number.isFinite(ans)) env.Ans = ans;
  return env;
}

export function recomputeSci(doc, locale = "da") {
  const next = cloneSciDoc(doc);
  const env = {};
  const visiting = new Set();
  const done = new Map();
  const byName = new Map();
  for (const row of next.rows) {
    const asg = assignmentOf(row.source);
    if (asg) byName.set(asg.name.toLowerCase(), row);
  }

  function evalRow(row) {
    if (done.has(row.id)) return done.get(row.id);
    if (visiting.has(row.id)) {
      const cyc = { ok: false, reason: "cycle", id: row.id };
      done.set(row.id, cyc);
      return cyc;
    }
    visiting.add(row.id);
    const asg = assignmentOf(row.source);
    const expr = asg ? asg.rhs : row.source;
    const parsed = parseExpression(expr, locale);
    if (!parsed.ok) {
      const bad = { ok: false, reason: "malformed", id: row.id };
      visiting.delete(row.id);
      done.set(row.id, bad);
      return bad;
    }
    const local = { ...env };
    if (next.ansExact) local.Ans = new Rat(BigInt(next.ansExact.n), BigInt(next.ansExact.d));
    else if (Number.isFinite(next.ans)) local.Ans = next.ans;
    for (const sym of freeSymbols(parsed.ast)) {
      const lower = sym.toLowerCase();
      if (lower === "ans" || lower === "x" || lower === "y") continue;
      const dep = byName.get(lower);
      if (dep) {
        const dv = evalRow(dep);
        if (!dv.ok) {
          visiting.delete(row.id);
          const bad = dv.reason === "cycle" ? dv : { ok: false, reason: dv.reason, id: row.id };
          done.set(row.id, bad);
          return bad;
        }
        local[sym] = dv.exact && dv.rat ? new Rat(BigInt(dv.rat.n), BigInt(dv.rat.d)) : dv.value;
      }
    }
    const res = evaluateSci(expr, { locale, angle: next.angle, env: local });
    visiting.delete(row.id);
    const packed = res.ok
      ? {
          ok: true,
          exact: res.exact,
          value: res.value,
          rat: res.rat ? { n: res.rat.n.toString(), d: res.rat.d.toString() } : null,
          displayExact: formatSciResult(res, locale, "exact"),
          displayApprox: formatSciResult({ ...res, exact: false }, locale, "approx"),
          id: row.id,
        }
      : { ok: false, reason: res.reason, id: row.id, name: res.name };
    done.set(row.id, packed);
    if (asg && packed.ok) {
      env[asg.name] = packed.exact && packed.rat ? new Rat(BigInt(packed.rat.n), BigInt(packed.rat.d)) : packed.value;
    }
    return packed;
  }

  let lastValid = null;
  next.ans = null;
  next.ansExact = null;
  for (const row of next.rows) {
    const r = evalRow(row);
    row.result = r;
    if (r.ok) {
      lastValid = r;
      next.ans = r.value;
      next.ansExact = r.rat;
    }
  }
  if (!lastValid) {
    next.ans = null;
    next.ansExact = null;
  }
  return next;
}

export function addSciRow(doc, source, locale = "da") {
  const next = cloneSciDoc(doc);
  const id = "s" + next.nextSeq;
  next.nextSeq += 1;
  next.rows.push({ id, source: String(source || "") });
  next.revision += 1;
  const computed = recomputeSci(next, locale);
  const row = computed.rows[computed.rows.length - 1];
  if (row.result && row.result.ok) {
    computed.history = (computed.history || []).concat([{ id: row.id, source: row.source, display: row.result.displayExact }]).slice(-40);
  }
  return computed;
}

export function updateSciRow(doc, id, source, locale = "da") {
  const next = cloneSciDoc(doc);
  const row = next.rows.find((r) => r.id === id);
  if (!row) return next;
  row.source = String(source || "");
  next.revision += 1;
  return recomputeSci(next, locale);
}

export function deleteSciRow(doc, id, locale = "da") {
  const next = cloneSciDoc(doc);
  next.rows = next.rows.filter((r) => r.id !== id);
  next.revision += 1;
  return recomputeSci(next, locale);
}

export function errorText(reason, lang = "da") {
  const table = {
    da: {
      div0: "Division med nul",
      "neg-sqrt": "Kvadratrod er kun defineret for x ≥ 0",
      "tan-undef": "Tangens er udefineret",
      overflow: "Tallet er for stort",
      malformed: "Ugyldigt udtryk",
      unsupported: "Ikke understøttet",
      cycle: "Cyklisk reference",
      "empty-ans": "Ans er tom",
      domain: "Ugyldigt definitionsområde",
      unknown: "Ukendt symbol",
    },
    de: {
      div0: "Division durch null",
      "neg-sqrt": "Quadratwurzel ist nur für x ≥ 0 definiert",
      "tan-undef": "Tangens ist undefiniert",
      overflow: "Die Zahl ist zu groß",
      malformed: "Ungültiger Ausdruck",
      unsupported: "Nicht unterstützt",
      cycle: "Zyklischer Bezug",
      "empty-ans": "Ans ist leer",
      domain: "Ungültiger Definitionsbereich",
      unknown: "Unbekanntes Symbol",
    },
    en: {
      div0: "Division by zero",
      "neg-sqrt": "Square root is defined only for x ≥ 0",
      "tan-undef": "Tangent is undefined",
      overflow: "The number is too large",
      malformed: "Invalid expression",
      unsupported: "Unsupported",
      cycle: "Cyclic reference",
      "empty-ans": "Ans is empty",
      domain: "Invalid domain",
      unknown: "Unknown symbol",
    },
  };
  const pack = table[lang] || table.da;
  return pack[reason] || pack.malformed;
}

export { envFromAns };
