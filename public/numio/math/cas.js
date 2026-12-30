/** Limited curriculum CAS on the shared parser/AST.
 * Exact rationals, polynomials, school solve/diff/integrate.
 * P5B adds a verified subset: rational equations with summed fractions,
 * substitution UI support, exact school trig values, 2×2 rational matrices,
 * and a few extra integrals. Not a full computer-algebra system.
 * No eval/Function. No network.
 */

import { parseExpression, freeSymbols, evalAst, localeSpec } from "./expr.js";
import { Rat, ratFromRaw } from "./sci.js";

export const SCHEMA = "numio-cas-v1";
export const LIMITS = {
  maxSrc: 480,
  maxNodes: 220,
  maxDepth: 26,
  maxOps: 24000,
  maxPolyDeg: 12,
  maxRows: 80,
  typicalMs: 2000,
  hardMs: 5000,
};

export const COMMANDS = new Set([
  "eval",
  "simplify",
  "expand",
  "factor",
  "solve",
  "diff",
  "integrate",
  "approx",
  "subst",
  "assign",
  "plotSample",
]);

const ZERO = new Rat(0n);
const ONE = new Rat(1n);
const NEG1 = new Rat(-1n);

let ops = 0;
function tick(n = 1) {
  ops += n;
  if (ops > LIMITS.maxOps) throw casError("limit");
}
function casError(reason) {
  const e = new Error(reason);
  e.reason = reason;
  return e;
}

function ratEq(a, b) {
  return a.n === b.n && a.d === b.d;
}
function ratIsZero(a) {
  return a.n === 0n;
}
function ratIsOne(a) {
  return a.n === 1n && a.d === 1n;
}
function ratIsInt(a) {
  return a.d === 1n;
}
function ratAbs(a) {
  return a.n < 0n ? a.neg() : a;
}
function ratSign(a) {
  return a.n < 0n ? -1 : a.n > 0n ? 1 : 0;
}
function ratFromAstNum(ast) {
  if (!ast || ast.k !== "n") return null;
  if (ast.raw) {
    const r = ratFromRaw(String(ast.raw).replace(",", "."));
    if (r) return r;
  }
  if (Number.isInteger(ast.v) && Math.abs(ast.v) <= Number.MAX_SAFE_INTEGER) return new Rat(BigInt(ast.v));
  return null;
}
function ratSqrtExact(r) {
  if (r.n < 0n) return null;
  const ns = bigSqrt(r.n);
  const ds = bigSqrt(r.d);
  if (ns == null || ds == null) return null;
  return new Rat(ns, ds);
}
function bigSqrt(n) {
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
function formatRat(r, locale = "da") {
  const spec = localeSpec(locale);
  if (r.d === 1n) return r.n.toString();
  return r.n.toString() + "/" + r.d.toString();
}

class Poly {
  constructor(c = [ZERO]) {
    this.c = c.length ? c.map((x) => (x instanceof Rat ? x : new Rat(x))) : [ZERO];
    this.trim();
  }
  trim() {
    while (this.c.length > 1 && ratIsZero(this.c[this.c.length - 1])) this.c.pop();
    if (!this.c.length) this.c = [ZERO];
    return this;
  }
  deg() {
    this.trim();
    return ratIsZero(this.c[0]) && this.c.length === 1 ? -1 : this.c.length - 1;
  }
  isZero() {
    return this.deg() < 0;
  }
  clone() {
    return new Poly(this.c.map((x) => new Rat(x.n, x.d)));
  }
  lead() {
    return this.c[this.c.length - 1];
  }
  add(o) {
    tick();
    const n = Math.max(this.c.length, o.c.length);
    const c = [];
    for (let i = 0; i < n; i++) c.push((this.c[i] || ZERO).add(o.c[i] || ZERO));
    return new Poly(c);
  }
  sub(o) {
    return this.add(o.neg());
  }
  neg() {
    return new Poly(this.c.map((x) => x.neg()));
  }
  mul(o) {
    tick(this.c.length * o.c.length);
    if (this.deg() + o.deg() > LIMITS.maxPolyDeg) throw casError("limit");
    const c = Array.from({ length: this.c.length + o.c.length - 1 }, () => ZERO);
    for (let i = 0; i < this.c.length; i++) {
      for (let j = 0; j < o.c.length; j++) c[i + j] = c[i + j].add(this.c[i].mul(o.c[j]));
    }
    return new Poly(c);
  }
  scale(r) {
    return new Poly(this.c.map((x) => x.mul(r)));
  }
  divmod(den) {
    tick();
    if (den.isZero()) throw casError("div0");
    let rem = this.clone();
    const q = Array.from({ length: Math.max(1, this.deg() - den.deg() + 1) }, () => ZERO);
    while (!rem.isZero() && rem.deg() >= den.deg()) {
      const k = rem.deg() - den.deg();
      const coef = rem.lead().div(den.lead());
      q[k] = q[k].add(coef);
      const sub = Array(k).fill(ZERO).concat(den.c.map((x) => x.mul(coef)));
      rem = rem.sub(new Poly(sub));
    }
    return { q: new Poly(q), r: rem };
  }
  evalAt(x) {
    let acc = ZERO;
    for (let i = this.c.length - 1; i >= 0; i--) acc = acc.mul(x).add(this.c[i]);
    return acc;
  }
  derivative() {
    if (this.deg() <= 0) return new Poly([ZERO]);
    const c = [];
    for (let i = 1; i < this.c.length; i++) c.push(this.c[i].mul(new Rat(BigInt(i))));
    return new Poly(c);
  }
  integral() {
    const c = [ZERO];
    for (let i = 0; i < this.c.length; i++) c.push(this.c[i].div(new Rat(BigInt(i + 1))));
    return new Poly(c);
  }
}

function polyConst(r) {
  return new Poly([r instanceof Rat ? r : new Rat(r)]);
}
function polyX() {
  return new Poly([ZERO, ONE]);
}
function polyEq(a, b) {
  a.trim();
  b.trim();
  if (a.c.length !== b.c.length) return false;
  return a.c.every((x, i) => ratEq(x, b.c[i]));
}
function polyGcd(a, b) {
  a = a.clone();
  b = b.clone();
  let guard = 0;
  while (!b.isZero()) {
    if (++guard > 64) throw casError("limit");
    const { r } = a.divmod(b);
    a = b;
    b = r;
  }
  if (a.isZero()) return polyConst(ONE);
  return a.scale(ONE.div(a.lead()));
}

function asPoly(ast, v = "x") {
  tick();
  if (!ast) return null;
  if (ast.k === "n") {
    const r = ratFromAstNum(ast);
    return r ? polyConst(r) : null;
  }
  if (ast.k === "sym") {
    if (ast.v === v) return polyX();
    return null;
  }
  if (ast.k === "neg") {
    const p = asPoly(ast.a, v);
    return p && p.neg();
  }
  if (ast.k === "+") {
    const a = asPoly(ast.a, v);
    const b = asPoly(ast.b, v);
    return a && b ? a.add(b) : null;
  }
  if (ast.k === "-") {
    const a = asPoly(ast.a, v);
    const b = asPoly(ast.b, v);
    return a && b ? a.sub(b) : null;
  }
  if (ast.k === "*") {
    const a = asPoly(ast.a, v);
    const b = asPoly(ast.b, v);
    return a && b ? a.mul(b) : null;
  }
  if (ast.k === "/") {
    const a = asPoly(ast.a, v);
    const b = asPoly(ast.b, v);
    if (!a || !b || b.deg() !== 0 || b.isZero()) return null;
    return a.scale(ONE.div(b.c[0]));
  }
  if (ast.k === "^") {
    const base = asPoly(ast.a, v);
    const exp = ratFromAstNum(ast.b);
    if (!base || !exp || !ratIsInt(exp) || exp.n < 0n || exp.n > BigInt(LIMITS.maxPolyDeg)) return null;
    let out = polyConst(ONE);
    let e = exp.n;
    let b = base;
    while (e > 0n) {
      if (e & 1n) out = out.mul(b);
      e >>= 1n;
      if (e > 0n) b = b.mul(b);
    }
    return out;
  }
  return null;
}

function astStats(ast, depth = 0, acc = { nodes: 0, depth: 0 }) {
  if (!ast) return acc;
  acc.nodes += 1;
  acc.depth = Math.max(acc.depth, depth);
  if (acc.nodes > LIMITS.maxNodes || depth > LIMITS.maxDepth) throw casError("limit");
  astStats(ast.a, depth + 1, acc);
  astStats(ast.b, depth + 1, acc);
  if (ast.args) for (const a of ast.args) astStats(a, depth + 1, acc);
  if (ast.rows) for (const row of ast.rows) for (const cell of row) astStats(cell, depth + 1, acc);
  return acc;
}

function cloneAst(ast) {
  return ast ? JSON.parse(JSON.stringify(ast)) : null;
}

function nAst(r) {
  if (r.d === 1n) return { k: "n", v: Number(r.n), raw: r.n.toString() };
  return { k: "/", a: { k: "n", v: Number(r.n), raw: r.n.toString() }, b: { k: "n", v: Number(r.d), raw: r.d.toString() } };
}
function polyAst(p, v = "x") {
  p.trim();
  const terms = [];
  for (let i = p.c.length - 1; i >= 0; i--) {
    const c = p.c[i];
    if (ratIsZero(c)) continue;
    let term;
    if (i === 0) term = nAst(ratAbs(c));
    else if (i === 1) term = ratIsOne(ratAbs(c)) ? { k: "sym", v } : { k: "*", a: nAst(ratAbs(c)), b: { k: "sym", v } };
    else {
      const pow = { k: "^", a: { k: "sym", v }, b: { k: "n", v: i, raw: String(i) } };
      term = ratIsOne(ratAbs(c)) ? pow : { k: "*", a: nAst(ratAbs(c)), b: pow };
    }
    if (ratSign(c) < 0) term = { k: "neg", a: term };
    terms.push(term);
  }
  if (!terms.length) return nAst(ZERO);
  let ast = terms[0].k === "neg" ? terms[0] : terms[0];
  for (let i = 1; i < terms.length; i++) {
    if (terms[i].k === "neg") ast = { k: "-", a: ast, b: terms[i].a };
    else ast = { k: "+", a: ast, b: terms[i] };
  }
  return ast;
}

function formatAst(ast, locale = "da") {
  if (!ast) return "";
  const spec = localeSpec(locale);
  const wrap = (node, parentPrec) => {
    const s = fmt(node);
    const p = prec(node);
    return p < parentPrec ? "(" + s + ")" : s;
  };
  const prec = (node) => {
    if (!node) return 99;
    if (node.k === "+" || node.k === "-") return 1;
    if (node.k === "*" || node.k === "/") return 2;
    if (node.k === "neg") return 3;
    if (node.k === "^") return 4;
    return 5;
  };
  const fmt = (node) => {
    if (!node) return "";
    switch (node.k) {
      case "n":
        if (node.c === "pi") return "pi";
        if (node.c === "e") return "e";
        return String(node.raw != null ? node.raw : node.v).replace(".", spec.decimal);
      case "sym":
        return node.v;
      case "mat":
        return "[" + (node.rows || []).map((row) => "[" + row.map(fmt).join("; ") + "]").join("; ") + "]";
      case "neg":
        return "−" + wrap(node.a, 3);
      case "+":
        return wrap(node.a, 1) + " + " + wrap(node.b, 1);
      case "-":
        return wrap(node.a, 1) + " − " + wrap(node.b, 2);
      case "*": {
        const left = wrap(node.a, 2);
        const right = wrap(node.b, 2);
        const juxta = (node.a && (node.a.k === "n" || node.a.k === "sym")) && (node.b && (node.b.k === "sym" || node.b.k === "^" || node.b.k === "call"));
        return juxta ? left + right : left + "·" + right;
      }
      case "/":
        return wrap(node.a, 2) + "/" + wrap(node.b, 3);
      case "^": {
        const base = wrap(node.a, 5);
        if (node.b && node.b.k === "n" && node.b.v === 2) return base + "²";
        if (node.b && node.b.k === "n" && node.b.v === 3) return base + "³";
        return base + "^" + wrap(node.b, 4);
      }
      case "call":
        if (node.f === "abs" && node.args && node.args[0]) return "|" + fmt(node.args[0]) + "|";
        return node.f + "(" + (node.args || []).map(fmt).join(spec.argSep + " ") + ")";
      case "=":
        return fmt(node.a) + " = " + fmt(node.b);
      default:
        return "?";
    }
  };
  return fmt(ast);
}

function isConstantAst(ast) {
  if (!ast) return true;
  if (ast.k === "n") return true;
  if (ast.k === "sym") return ast.v === "pi" || ast.v === "e";
  if (ast.k === "neg") return isConstantAst(ast.a);
  if (ast.a || ast.b) return isConstantAst(ast.a) && isConstantAst(ast.b);
  if (ast.args) return ast.args.every(isConstantAst);
  return false;
}

function collectDomain(ast, v, conds) {
  if (!ast) return;
  if (ast.k === "/") {
    if (!isConstantAst(ast.b)) {
      const denPoly = asPoly(ast.b, v);
      const roots = denPoly ? rationalRoots(denPoly) : [];
      if (roots.length === 1 && denPoly.deg() === 1) {
        conds.push({ kind: "ne", ast: { k: "sym", v }, text: v + " ≠ " + formatRat(roots[0]) });
      } else {
        conds.push({ kind: "ne0", ast: cloneAst(ast.b), text: formatAst(ast.b) + " ≠ 0" });
      }
    }
    collectDomain(ast.a, v, conds);
    collectDomain(ast.b, v, conds);
    return;
  }
  if (ast.k === "call" && ast.f === "sqrt" && ast.args && ast.args[0] && !isConstantAst(ast.args[0])) {
    const inner = ast.args[0];
    const square = (inner.k === "^" && inner.b && inner.b.k === "n" && inner.b.v === 2)
      || (inner.k === "*" && inner.a && inner.b && formatAst(inner.a) === formatAst(inner.b));
    if (!square) conds.push({ kind: "ge0", ast: cloneAst(inner), text: formatAst(inner) + " ≥ 0" });
  }
  if (ast.k === "call" && ast.f === "ln" && ast.args && ast.args[0] && !isConstantAst(ast.args[0])) {
    const inner = ast.args[0];
    if (inner.k === "call" && inner.f === "abs" && inner.args && inner.args[0]) {
      conds.push({ kind: "ne0", ast: cloneAst(inner.args[0]), text: formatAst(inner.args[0]) + " ≠ 0" });
    } else {
      conds.push({ kind: "gt0", ast: cloneAst(inner), text: formatAst(inner) + " > 0" });
    }
  }
  collectDomain(ast.a, v, conds);
  collectDomain(ast.b, v, conds);
  if (ast.args) for (const a of ast.args) collectDomain(a, v, conds);
  if (ast.rows) for (const row of ast.rows) for (const cell of row) collectDomain(cell, v, conds);
}

function uniqueConds(conds) {
  const seen = new Set();
  const out = [];
  for (const c of conds) {
    const key = c.text;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(c);
  }
  return out;
}

function substAst(ast, name, valueAst) {
  if (!ast) return ast;
  if (ast.k === "sym" && ast.v === name) return cloneAst(valueAst);
  const out = { ...ast };
  if (ast.a) out.a = substAst(ast.a, name, valueAst);
  if (ast.b) out.b = substAst(ast.b, name, valueAst);
  if (ast.args) out.args = ast.args.map((a) => substAst(a, name, valueAst));
  if (ast.rows) out.rows = ast.rows.map((row) => row.map((cell) => substAst(cell, name, valueAst)));
  return out;
}

function looksLikeMatrix(src) {
  return /\[\[/.test(src) || /\bdet\s*\(/.test(src) || /\binv\s*\(/.test(src);
}

function sqrtAst(n) {
  return { k: "call", f: "sqrt", args: [{ k: "n", v: n, raw: String(n) }] };
}
function halfSqrt(n) {
  return { k: "/", a: sqrtAst(n), b: { k: "n", v: 2, raw: "2" } };
}

function asPiCoeff(ast) {
  if (!ast) return null;
  if (ast.k === "n" && ast.c === "pi") return ONE;
  if (ast.k === "n") {
    const r = ratFromAstNum(ast);
    return r && ratIsZero(r) ? ZERO : null;
  }
  if (ast.k === "neg") {
    const c = asPiCoeff(ast.a);
    return c ? c.neg() : null;
  }
  if (ast.k === "*") {
    const ca = asPiCoeff(ast.a);
    const cb = asPiCoeff(ast.b);
    const ra = ratFromAstNum(simplifyAst(ast.a, new Set()));
    const rb = ratFromAstNum(simplifyAst(ast.b, new Set()));
    if (ca && rb) return ca.mul(rb);
    if (cb && ra) return cb.mul(ra);
    return null;
  }
  if (ast.k === "/") {
    const ca = asPiCoeff(ast.a);
    const rb = ratFromAstNum(simplifyAst(ast.b, new Set()));
    if (ca && rb && !ratIsZero(rb)) return ca.div(rb);
    return null;
  }
  return null;
}

function ratMod(a, m) {
  const q = a.div(m);
  const n = q.n / q.d;
  const whole = n >= 0n ? n : n - 1n;
  return a.sub(m.mul(new Rat(whole)));
}

function exactTrigValue(fn, arg) {
  if (!arg || (fn !== "sin" && fn !== "cos" && fn !== "tan")) return null;
  const simp = simplifyAst(arg, new Set());
  const asRat = ratFromAstNum(simp) || (simp.k === "neg" && ratFromAstNum(simp.a) ? ratFromAstNum(simp.a).neg() : null);
  if (asRat && ratIsZero(asRat)) {
    if (fn === "sin" || fn === "tan") return nAst(ZERO);
    if (fn === "cos") return nAst(ONE);
  }
  const coeff = asPiCoeff(simp);
  if (!coeff) return null;
  let turns = ratMod(coeff, new Rat(2n));
  const table = {
    "0/1": { sin: nAst(ZERO), cos: nAst(ONE), tan: nAst(ZERO) },
    "1/6": { sin: nAst(new Rat(1n, 2n)), cos: halfSqrt(3), tan: { k: "/", a: sqrtAst(3), b: { k: "n", v: 3, raw: "3" } } },
    "1/4": { sin: halfSqrt(2), cos: halfSqrt(2), tan: nAst(ONE) },
    "1/3": { sin: halfSqrt(3), cos: nAst(new Rat(1n, 2n)), tan: sqrtAst(3) },
    "1/2": { sin: nAst(ONE), cos: nAst(ZERO), tan: null },
    "2/3": { sin: halfSqrt(3), cos: nAst(new Rat(-1n, 2n)), tan: { k: "neg", a: sqrtAst(3) } },
    "3/4": { sin: halfSqrt(2), cos: { k: "neg", a: halfSqrt(2) }, tan: nAst(NEG1) },
    "5/6": { sin: nAst(new Rat(1n, 2n)), cos: { k: "neg", a: halfSqrt(3) }, tan: { k: "neg", a: { k: "/", a: sqrtAst(3), b: { k: "n", v: 3, raw: "3" } } } },
    "1/1": { sin: nAst(ZERO), cos: nAst(NEG1), tan: nAst(ZERO) },
    "7/6": { sin: nAst(new Rat(-1n, 2n)), cos: { k: "neg", a: halfSqrt(3) }, tan: { k: "/", a: sqrtAst(3), b: { k: "n", v: 3, raw: "3" } } },
    "5/4": { sin: { k: "neg", a: halfSqrt(2) }, cos: { k: "neg", a: halfSqrt(2) }, tan: nAst(ONE) },
    "4/3": { sin: { k: "neg", a: halfSqrt(3) }, cos: nAst(new Rat(-1n, 2n)), tan: sqrtAst(3) },
    "3/2": { sin: nAst(NEG1), cos: nAst(ZERO), tan: null },
    "5/3": { sin: { k: "neg", a: halfSqrt(3) }, cos: nAst(new Rat(1n, 2n)), tan: { k: "neg", a: sqrtAst(3) } },
    "7/4": { sin: { k: "neg", a: halfSqrt(2) }, cos: halfSqrt(2), tan: nAst(NEG1) },
    "11/6": { sin: nAst(new Rat(-1n, 2n)), cos: halfSqrt(3), tan: { k: "neg", a: { k: "/", a: sqrtAst(3), b: { k: "n", v: 3, raw: "3" } } } },
  };
  const key = turns.n.toString() + "/" + turns.d.toString();
  const row = table[key];
  if (!row) return null;
  if (fn === "tan" && row.tan == null) throw casError("div0");
  return cloneAst(row[fn]);
}

function sameAst(a, b) {
  return formatAst(a) === formatAst(b);
}
function isSquaredCall(ast, fn) {
  return ast && ast.k === "^" && ast.b && ast.b.k === "n" && ast.b.v === 2 && ast.a && ast.a.k === "call" && ast.a.f === fn && ast.a.args && ast.a.args[0];
}
function pythagoreanSum(a, b) {
  const pairs = [[a, b], [b, a]];
  for (const [p, q] of pairs) {
    if (isSquaredCall(p, "sin") && isSquaredCall(q, "cos") && sameAst(p.a.args[0], q.a.args[0])) return nAst(ONE);
  }
  return null;
}

function ratFromCell(ast) {
  const s = simplifyAst(ast, new Set());
  if (s.k === "n") return ratFromAstNum(s);
  if (s.k === "neg" && s.a) {
    const r = ratFromAstNum(s.a);
    return r ? r.neg() : null;
  }
  if (s.k === "/") {
    const a = ratFromCell(s.a);
    const b = ratFromCell(s.b);
    if (a && b && !ratIsZero(b)) return a.div(b);
  }
  return null;
}

function matrixFromAst(ast) {
  if (!ast || ast.k !== "mat" || !ast.rows || ast.rows.length !== 2) return null;
  const m = [];
  for (const row of ast.rows) {
    if (!row || row.length !== 2) return null;
    const r0 = ratFromCell(row[0]);
    const r1 = ratFromCell(row[1]);
    if (!r0 || !r1) return null;
    m.push([r0, r1]);
  }
  return m;
}
function matrixAst(m) {
  return { k: "mat", rows: m.map((row) => row.map((c) => nAst(c))) };
}
function matDet(m) {
  return m[0][0].mul(m[1][1]).sub(m[0][1].mul(m[1][0]));
}
function evalMatrixCommand(fn, ast) {
  const m = matrixFromAst(ast.k === "mat" ? simplifyAst(ast, new Set()) : ast);
  if (!m) return { ok: false, reason: "unsupported" };
  if (fn === "det") return { ok: true, ast: nAst(matDet(m)) };
  const d = matDet(m);
  if (ratIsZero(d)) return { ok: false, reason: "div0" };
  const inv = [
    [m[1][1].div(d), m[0][1].neg().div(d)],
    [m[1][0].neg().div(d), m[0][0].div(d)],
  ];
  return { ok: true, ast: matrixAst(inv) };
}
function evalMatrixArith(op, a, b) {
  if (op === "neg") {
    const m = matrixFromAst(a);
    if (!m) return { ok: false, reason: "unsupported" };
    return { ok: true, ast: matrixAst(m.map((row) => row.map((c) => c.neg()))) };
  }
  if (op === "+" || op === "-") {
    const A = matrixFromAst(a);
    const B = matrixFromAst(b);
    if (!A || !B) return { ok: false, reason: "unsupported" };
    const out = [0, 1].map((i) => [0, 1].map((j) => (op === "+" ? A[i][j].add(B[i][j]) : A[i][j].sub(B[i][j]))));
    return { ok: true, ast: matrixAst(out) };
  }
  if (op === "*") {
    const A = a.k === "mat" ? matrixFromAst(a) : null;
    const B = b.k === "mat" ? matrixFromAst(b) : null;
    const sa = a.k !== "mat" ? ratFromCell(a) : null;
    const sb = b.k !== "mat" ? ratFromCell(b) : null;
    if (A && B) {
      const out = [0, 1].map((i) => [0, 1].map((j) => A[i][0].mul(B[0][j]).add(A[i][1].mul(B[1][j]))));
      return { ok: true, ast: matrixAst(out) };
    }
    if (A && sb) return { ok: true, ast: matrixAst(A.map((row) => row.map((c) => c.mul(sb)))) };
    if (B && sa) return { ok: true, ast: matrixAst(B.map((row) => row.map((c) => c.mul(sa)))) };
    return { ok: false, reason: "unsupported" };
  }
  if (op === "/") {
    const A = matrixFromAst(a);
    const sb = ratFromCell(b);
    if (!A || !sb || ratIsZero(sb)) return { ok: false, reason: sb && ratIsZero(sb) ? "div0" : "unsupported" };
    return { ok: true, ast: matrixAst(A.map((row) => row.map((c) => c.div(sb)))) };
  }
  return { ok: false, reason: "unsupported" };
}

function parseMatrixExpr(src, locale) {
  const s = String(src || "");
  let i = 0;
  const skip = () => {
    while (i < s.length && (s[i] === " " || s[i] === "\t")) i += 1;
  };
  const fail = (reason = "malformed") => ({ ok: false, reason });
  function parseExpr() {
    let left = parseTerm();
    if (!left.ok) return left;
    for (;;) {
      skip();
      if (s[i] !== "+" && s[i] !== "-") break;
      const op = s[i++];
      const right = parseTerm();
      if (!right.ok) return right;
      left = { ok: true, ast: { k: op, a: left.ast, b: right.ast } };
    }
    return left;
  }
  function parseTerm() {
    let left = parseFactor();
    if (!left.ok) return left;
    for (;;) {
      skip();
      if (s[i] !== "*" && s[i] !== "/") break;
      const op = s[i++];
      const right = parseFactor();
      if (!right.ok) return right;
      left = { ok: true, ast: { k: op, a: left.ast, b: right.ast } };
    }
    return left;
  }
  function parseFactor() {
    skip();
    if (s[i] === "+") {
      i += 1;
      return parseFactor();
    }
    if (s[i] === "-") {
      i += 1;
      const inner = parseFactor();
      if (!inner.ok) return inner;
      return { ok: true, ast: { k: "neg", a: inner.ast } };
    }
    if (s.startsWith("det(", i) || s.startsWith("inv(", i)) {
      const fn = s.startsWith("det(", i) ? "det" : "inv";
      i += 4;
      const inner = parseExpr();
      if (!inner.ok) return inner;
      skip();
      if (s[i] !== ")") return fail();
      i += 1;
      return { ok: true, ast: { k: "call", f: fn, args: [inner.ast] } };
    }
    if (s[i] === "(") {
      i += 1;
      const inner = parseExpr();
      if (!inner.ok) return inner;
      skip();
      if (s[i] !== ")") return fail();
      i += 1;
      return inner;
    }
    if (s[i] === "[") return parseMat();
    return parseScalar();
  }
  function parseMat() {
    skip();
    if (s[i] !== "[") return fail();
    i += 1;
    const rows = [];
    for (;;) {
      skip();
      if (s[i] !== "[") return fail();
      i += 1;
      const row = [];
      for (;;) {
        const cell = parseExpr();
        if (!cell.ok) return cell;
        row.push(cell.ast);
        skip();
        if (s[i] === ";" || (s[i] === "," && localeSpec(locale).decimal !== ",")) {
          i += 1;
          continue;
        }
        break;
      }
      skip();
      if (s[i] !== "]") return fail();
      i += 1;
      if (row.length !== 2) return { ok: false, reason: "unsupported" };
      rows.push(row);
      skip();
      if (s[i] === ";" || (s[i] === "," && localeSpec(locale).decimal !== ",")) {
        i += 1;
        continue;
      }
      break;
    }
    skip();
    if (s[i] !== "]") return fail();
    i += 1;
    if (rows.length !== 2) return { ok: false, reason: "unsupported" };
    return { ok: true, ast: { k: "mat", rows } };
  }
  function parseScalar() {
    skip();
    const start = i;
    let depth = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === "(") depth += 1;
      else if (ch === ")") {
        if (depth === 0) break;
        depth -= 1;
      } else if (depth === 0 && (ch === "]" || ch === ";" || ch === "+" || ch === "*" )) break;
      else if (depth === 0 && ch === "," && localeSpec(locale).decimal !== ",") break;
      else if (depth === 0 && ch === "-" && i > start) break;
      else if (depth === 0 && ch === "/") {
        let j = i + 1;
        while (j < s.length && s[j] === " ") j += 1;
        if (s[j] === "[" || s.startsWith("det(", j) || s.startsWith("inv(", j) || s[j] === "(") break;
      }
      i += 1;
    }
    const text = s.slice(start, i).trim();
    if (!text) return fail();
    const parsed = parseExpression(text, locale);
    if (!parsed.ok) return parsed;
    return { ok: true, ast: parsed.ast };
  }
  const parsed = parseExpr();
  if (!parsed.ok) return parsed;
  skip();
  if (i !== s.length) return fail();
  return parsed;
}

function asRatFunc(ast, v) {
  tick();
  if (!ast) return null;
  if (ast.k === "n") {
    const r = ratFromAstNum(ast);
    return r ? { num: polyConst(r), den: polyConst(ONE) } : null;
  }
  if (ast.k === "sym") {
    if (ast.v === v) return { num: polyX(), den: polyConst(ONE) };
    return null;
  }
  if (ast.k === "neg") {
    const a = asRatFunc(ast.a, v);
    return a ? { num: a.num.neg(), den: a.den } : null;
  }
  if (ast.k === "+" || ast.k === "-") {
    const a = asRatFunc(ast.a, v);
    const b = asRatFunc(ast.b, v);
    if (!a || !b) return null;
    const num = ast.k === "+" ? a.num.mul(b.den).add(b.num.mul(a.den)) : a.num.mul(b.den).sub(b.num.mul(a.den));
    return { num, den: a.den.mul(b.den) };
  }
  if (ast.k === "*") {
    const a = asRatFunc(ast.a, v);
    const b = asRatFunc(ast.b, v);
    if (!a || !b) return null;
    return { num: a.num.mul(b.num), den: a.den.mul(b.den) };
  }
  if (ast.k === "/") {
    const a = asRatFunc(ast.a, v);
    const b = asRatFunc(ast.b, v);
    if (!a || !b || b.num.isZero()) return null;
    return { num: a.num.mul(b.den), den: a.den.mul(b.num) };
  }
  if (ast.k === "^") {
    const exp = ratFromAstNum(ast.b);
    if (!exp || !ratIsInt(exp) || exp.n < 0n || exp.n > 8n) return null;
    const base = asRatFunc(ast.a, v);
    if (!base) return null;
    let num = polyConst(ONE);
    let den = polyConst(ONE);
    for (let e = 0n; e < exp.n; e++) {
      num = num.mul(base.num);
      den = den.mul(base.den);
    }
    return { num, den };
  }
  return null;
}

function applyEnv(ast, env) {
  let cur = ast;
  for (const [k, v] of Object.entries(env || {})) cur = substAst(cur, k, v);
  return cur;
}

function parseSrc(src, locale) {
  const raw = String(src == null ? "" : src).trim();
  if (!raw) return { ok: false, reason: "empty" };
  if (raw.length > LIMITS.maxSrc) return { ok: false, reason: "limit" };
  if (looksLikeMatrix(raw)) {
    const matrixParsed = parseMatrixExpr(raw, locale);
    if (!matrixParsed.ok) return matrixParsed;
    try {
      astStats(matrixParsed.ast);
    } catch (e) {
      return { ok: false, reason: e.reason || "limit" };
    }
    return { ok: true, ast: matrixParsed.ast, source: raw };
  }
  const parsed = parseExpression(raw, locale);
  if (!parsed.ok) return parsed;
  try {
    astStats(parsed.ast);
  } catch (e) {
    return { ok: false, reason: e.reason || "limit" };
  }
  return { ok: true, ast: parsed.ast, source: raw };
}

export function parseNotebookLine(src) {
  const raw = String(src == null ? "" : src).trim();
  const asg = raw.match(/^([A-Za-z][A-Za-z0-9_]*)\s*:=\s*(.+)$/);
  if (asg) return { kind: "assign", name: asg[1], rhs: asg[2].trim(), source: raw };
  const eq = raw.match(/^(.+?)\s*=\s*(.+)$/);
  if (eq && !/:=/.test(raw)) return { kind: "equation", left: eq[1].trim(), right: eq[2].trim(), source: raw };
  return { kind: "expr", source: raw };
}

function simplifyAst(ast, assumptions) {
  tick();
  if (!ast) return ast;
  if (ast.k === "n" || ast.k === "sym") return cloneAst(ast);
  if (ast.k === "neg") {
    const a = simplifyAst(ast.a, assumptions);
    if (a.k === "n") {
      const r = ratFromAstNum(a);
      if (r) return nAst(r.neg());
    }
    if (a.k === "neg") return a.a;
    if (a.k === "mat") {
      const evaluated = evalMatrixArith("neg", a, null);
      if (!evaluated.ok) throw casError(evaluated.reason || "unsupported");
      return evaluated.ast;
    }
    return { k: "neg", a };
  }
  if (ast.k === "+" || ast.k === "-" || ast.k === "*" || ast.k === "/" || ast.k === "^") {
    const a = simplifyAst(ast.a, assumptions);
    const b = simplifyAst(ast.b, assumptions);
    if (a.k === "mat" || b.k === "mat") {
      const evaluated = evalMatrixArith(ast.k, a, b);
      if (!evaluated.ok) throw casError(evaluated.reason || "unsupported");
      return evaluated.ast;
    }
    const ra = ratFromAstNum(a) || (a.k === "neg" && ratFromAstNum(a.a) ? ratFromAstNum(a.a).neg() : null);
    const rb = ratFromAstNum(b) || (b.k === "neg" && ratFromAstNum(b.a) ? ratFromAstNum(b.a).neg() : null);
    if (ra && rb) {
      try {
        if (ast.k === "+") return nAst(ra.add(rb));
        if (ast.k === "-") return nAst(ra.sub(rb));
        if (ast.k === "*") return nAst(ra.mul(rb));
        if (ast.k === "/") {
          if (ratIsZero(rb)) throw casError("div0");
          return nAst(ra.div(rb));
        }
        if (ast.k === "^" && ratIsInt(rb) && rb.n >= -12n && rb.n <= 12n) return nAst(ra.powInt(rb.n));
      } catch (e) {
        if (e.reason) throw e;
      }
    }
    if (ast.k === "+") {
      if (a.k === "n" && ratIsZero(ratFromAstNum(a) || ONE)) return b;
      if (b.k === "n" && ratIsZero(ratFromAstNum(b) || ONE)) return a;
      const pyth = pythagoreanSum(a, b);
      if (pyth) return pyth;
    }
    if (ast.k === "-") {
      if (b.k === "n" && ratIsZero(ratFromAstNum(b) || ONE)) return a;
      if (a.k === "n" && ratIsZero(ratFromAstNum(a) || ONE)) return simplifyAst({ k: "neg", a: b }, assumptions);
    }
    if (ast.k === "*") {
      if ((a.k === "n" && ratIsZero(ratFromAstNum(a) || ONE)) || (b.k === "n" && ratIsZero(ratFromAstNum(b) || ONE))) return nAst(ZERO);
      if (a.k === "n" && ratIsOne(ratFromAstNum(a) || ZERO)) return b;
      if (b.k === "n" && ratIsOne(ratFromAstNum(b) || ZERO)) return a;
      const ra = ratFromAstNum(a) || (a.k === "neg" && ratFromAstNum(a.a) ? ratFromAstNum(a.a).neg() : null);
      const rb = ratFromAstNum(b) || (b.k === "neg" && ratFromAstNum(b.a) ? ratFromAstNum(b.a).neg() : null);
      if (ra && ratEq(ra, NEG1)) return simplifyAst({ k: "neg", a: b }, assumptions);
      if (rb && ratEq(rb, NEG1)) return simplifyAst({ k: "neg", a: a }, assumptions);
    }
    if (ast.k === "^") {
      if (b.k === "n" && b.v === 0) return nAst(ONE);
      if (b.k === "n" && b.v === 1) return a;
      const exp = ratFromAstNum(b) || (b.k === "neg" && ratFromAstNum(b.a) ? ratFromAstNum(b.a).neg() : null);
      if (exp && ratIsInt(exp) && exp.n < 0n && exp.n >= -12n) {
        return simplifyAst({ k: "/", a: nAst(ONE), b: { k: "^", a, b: nAst(exp.neg()) } }, assumptions);
      }
    }
    return { k: ast.k, a, b };
  }
  if (ast.k === "mat") {
    return { k: "mat", rows: (ast.rows || []).map((row) => row.map((cell) => simplifyAst(cell, assumptions))) };
  }
  if (ast.k === "call") {
    const args = (ast.args || []).map((x) => simplifyAst(x, assumptions));
    if ((ast.f === "det" || ast.f === "inv") && args[0]) {
      const evaluated = evalMatrixCommand(ast.f, args[0]);
      if (!evaluated.ok) throw casError(evaluated.reason || "unsupported");
      return evaluated.ast;
    }
    const trig = exactTrigValue(ast.f, args[0]);
    if (trig) return trig;
    if (ast.f === "ln" && args[0]) {
      const inner = args[0];
      const absInner = inner.k === "call" && inner.f === "abs" && inner.args ? inner.args[0] : inner;
      const r = ratFromAstNum(absInner) || (absInner.k === "neg" && ratFromAstNum(absInner.a) ? ratFromAstNum(absInner.a).neg() : null);
      if (r && ratEq(ratAbs(r), ONE) && (inner.k === "call" && inner.f === "abs" || r.n > 0n)) return nAst(ZERO);
    }
    if (ast.f === "sqrt" && args[0]) {
      const inner = args[0];
      if (inner.k === "^" && inner.b && inner.b.k === "n" && inner.b.v === 2) {
        assumptions.add("real");
        return { k: "call", f: "abs", args: [inner.a] };
      }
      if (inner.k === "*" && inner.a && inner.b && formatAst(inner.a) === formatAst(inner.b)) {
        assumptions.add("real");
        return { k: "call", f: "abs", args: [inner.a] };
      }
      const r = ratFromAstNum(inner);
      if (r) {
        const s = ratSqrtExact(r);
        if (s) return nAst(s);
      }
    }
    if (ast.f === "abs" && args[0]) {
      const r = ratFromAstNum(args[0]) || (args[0].k === "neg" && ratFromAstNum(args[0].a) ? ratFromAstNum(args[0].a).neg() : null);
      if (r) return nAst(ratAbs(r));
    }
    return { k: "call", f: ast.f, args };
  }
  return cloneAst(ast);
}

function cancelRational(ast, v, conds) {
  if (!ast || ast.k !== "/") return ast;
  const num = asPoly(ast.a, v);
  const den = asPoly(ast.b, v);
  if (!num || !den || den.isZero()) return ast;
  const g = polyGcd(num, den);
  if (g.deg() <= 0) return ast;
  const n2 = num.divmod(g).q;
  const d2 = den.divmod(g).q;
  const roots = rationalRoots(g);
  for (const r of roots) conds.push({ kind: "ne", ast: { k: "sym", v }, text: v + " ≠ " + formatRat(r) });
  if (d2.deg() === 0) {
    if (ratIsOne(d2.c[0])) return polyAst(n2, v);
    return polyAst(n2.scale(ONE.div(d2.c[0])), v);
  }
  return { k: "/", a: polyAst(n2, v), b: polyAst(d2, v) };
}

function asIntegerPoly(p) {
  let lcm = 1n;
  for (const c of p.c) lcm = (lcm / gcdBig(lcm, c.d)) * c.d;
  const ints = p.c.map((c) => c.n * (lcm / c.d));
  let g = 0n;
  for (const n of ints) g = gcdBig(g, n);
  if (g === 0n) g = 1n;
  const signed = ints[ints.length - 1] < 0n ? -g : g;
  return { ints: ints.map((n) => n / signed), scale: new Rat(signed, lcm) };
}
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
function divisors(n) {
  n = n < 0n ? -n : n;
  const out = [];
  if (n === 0n) return [1n];
  for (let i = 1n; i * i <= n; i++) {
    if (n % i === 0n) {
      out.push(i);
      if (i * i !== n) out.push(n / i);
    }
    if (out.length > 80) break;
  }
  return out;
}
function rationalRoots(p) {
  p.trim();
  if (p.deg() <= 0) return [];
  const { ints } = asIntegerPoly(p);
  const a0 = ints[0];
  const an = ints[ints.length - 1];
  const roots = [];
  const nums = a0 === 0n ? [0n] : divisors(a0);
  const dens = divisors(an);
  for (const n of nums) {
    for (const d of dens) {
      for (const s of [1n, -1n]) {
        const r = new Rat(s * n, d);
        if (ratIsZero(p.evalAt(r)) && !roots.some((x) => ratEq(x, r))) roots.push(r);
      }
    }
  }
  return roots;
}

function factorPoly(p, v = "x") {
  p.trim();
  if (p.deg() <= 0) return { ok: true, ast: polyAst(p, v), poly: p };
  const { ints, scale } = asIntegerPoly(p);
  let content = scale;
  let work = new Poly(ints.map((n) => new Rat(n)));
  const factors = [];
  if (!ratIsOne(content) && !ratEq(content, NEG1)) {
    /* keep numeric factor in reconstruction */
  }
  if (ratSign(work.lead()) < 0) {
    content = content.neg();
    work = work.neg();
  }
  let guard = 0;
  while (work.deg() > 0 && guard++ < 16) {
    const roots = rationalRoots(work);
    if (!roots.length) break;
    const r = roots[0];
    const lin = new Poly([r.neg(), ONE]);
    const { q, r: rem } = work.divmod(lin);
    if (!rem.isZero()) break;
    factors.push(lin);
    work = q;
  }
  if (work.deg() === 2 && !rationalRoots(work).length) {
    factors.push(work);
    work = polyConst(ONE);
  } else if (work.deg() > 0) {
    factors.push(work);
    work = polyConst(ONE);
  }
  const parts = [];
  if (!ratIsOne(content)) parts.push(nAst(content));
  for (const f of factors) {
    const ast = polyAst(f, v);
    parts.push(f.deg() > 1 || (ast.k === "+" || ast.k === "-") ? ast : ast);
  }
  if (!parts.length) return { ok: true, ast: nAst(ONE) };
  let ast = parts[0];
  for (let i = 1; i < parts.length; i++) {
    const left = ast;
    const right = parts[i];
    const needL = left.k === "+" || left.k === "-";
    const needR = right.k === "+" || right.k === "-";
    ast = { k: "*", a: left, b: right };
    if (needL || needR) {
      /* printer wraps on precedence of * vs + only if we add parens in format; formatAst uses prec so * child + is wrapped? wait, wrap uses parentPrec. * has 2, + has 1 so + child of * is wrapped. Good. */
    }
  }
  return { ok: true, ast, factors };
}

function expandAst(ast, v = "x") {
  const p = asPoly(ast, v);
  if (p) return polyAst(p, v);
  if (ast.k === "+" || ast.k === "-" || ast.k === "*") {
    return { k: ast.k, a: expandAst(ast.a, v), b: expandAst(ast.b, v) };
  }
  if (ast.k === "neg") return { k: "neg", a: expandAst(ast.a, v) };
  if (ast.k === "^" && ast.b && ast.b.k === "n" && Number.isInteger(ast.b.v) && ast.b.v >= 0 && ast.b.v <= 6) {
    const base = expandAst(ast.a, v);
    const bp = asPoly(base, v);
    if (bp) return polyAst(asPoly({ k: "^", a: polyAst(bp, v), b: ast.b }, v), v);
  }
  return simplifyAst(ast, new Set());
}

function diffAst(ast, v = "x") {
  tick();
  if (!ast) throw casError("unsupported");
  if (ast.k === "n") return nAst(ZERO);
  if (ast.k === "sym") return ast.v === v ? nAst(ONE) : nAst(ZERO);
  if (ast.k === "neg") return { k: "neg", a: diffAst(ast.a, v) };
  if (ast.k === "+") return { k: "+", a: diffAst(ast.a, v), b: diffAst(ast.b, v) };
  if (ast.k === "-") return { k: "-", a: diffAst(ast.a, v), b: diffAst(ast.b, v) };
  if (ast.k === "*") {
    return { k: "+", a: { k: "*", a: diffAst(ast.a, v), b: ast.b }, b: { k: "*", a: ast.a, b: diffAst(ast.b, v) } };
  }
  if (ast.k === "/") {
    return {
      k: "/",
      a: { k: "-", a: { k: "*", a: diffAst(ast.a, v), b: ast.b }, b: { k: "*", a: ast.a, b: diffAst(ast.b, v) } },
      b: { k: "^", a: ast.b, b: { k: "n", v: 2, raw: "2" } },
    };
  }
  if (ast.k === "^") {
    const exp = ratFromAstNum(ast.b);
    if (exp && ratIsInt(exp)) {
      const n = exp;
      return {
        k: "*",
        a: nAst(n),
        b: { k: "*", a: { k: "^", a: ast.a, b: nAst(n.sub(ONE)) }, b: diffAst(ast.a, v) },
      };
    }
    throw casError("unsupported");
  }
  if (ast.k === "call" && ast.args && ast.args.length === 1) {
    const u = ast.args[0];
    const du = diffAst(u, v);
    const chain = (inner) => ({ k: "*", a: inner, b: du });
    if (ast.f === "sin") return chain({ k: "call", f: "cos", args: [u] });
    if (ast.f === "cos") return chain({ k: "neg", a: { k: "call", f: "sin", args: [u] } });
    if (ast.f === "exp") return chain({ k: "call", f: "exp", args: [u] });
    if (ast.f === "ln") {
      const inner = u.k === "call" && u.f === "abs" && u.args && u.args[0] ? u.args[0] : u;
      const dinner = diffAst(inner, v);
      return { k: "*", a: { k: "/", a: nAst(ONE), b: inner }, b: dinner };
    }
    if (ast.f === "sqrt") return chain({ k: "/", a: nAst(ONE), b: { k: "*", a: { k: "n", v: 2, raw: "2" }, b: ast } });
    if (ast.f === "tan") {
      return chain({ k: "/", a: nAst(ONE), b: { k: "^", a: { k: "call", f: "cos", args: [u] }, b: { k: "n", v: 2, raw: "2" } } });
    }
    throw casError("unsupported");
  }
  throw casError("unsupported");
}

function integrateAst(ast, v = "x") {
  const packed = integratePacked(ast, v);
  return packed.ast;
}

function integratePacked(ast, v = "x") {
  tick();
  ast = simplifyAst(ast, new Set());
  const conds = [];
  collectDomain(ast, v, conds);
  const cancelled = cancelRational(ast, v, conds);
  if (cancelled) ast = cancelled;
  ast = simplifyAst(ast, new Set());
  const p = asPoly(ast, v);
  if (p) return { ast: polyAst(p.integral(), v), conds: uniqueConds(conds) };

  if (ast.k === "n" || (ast.k === "sym" && ast.v !== v)) {
    return { ast: { k: "*", a: ast, b: { k: "sym", v } }, conds: uniqueConds(conds) };
  }
  if (ast.k === "neg") {
    const inner = integratePacked(ast.a, v);
    return { ast: { k: "neg", a: inner.ast }, conds: uniqueConds(conds.concat(inner.conds)) };
  }
  if (ast.k === "+" || ast.k === "-") {
    const A = integratePacked(ast.a, v);
    const B = integratePacked(ast.b, v);
    return { ast: { k: ast.k, a: A.ast, b: B.ast }, conds: uniqueConds(conds.concat(A.conds, B.conds)) };
  }
  if (ast.k === "*") {
    const ca = isConstantAst(ast.a);
    const cb = isConstantAst(ast.b);
    if (ca && !cb) {
      const inner = integratePacked(ast.b, v);
      return { ast: { k: "*", a: ast.a, b: inner.ast }, conds: uniqueConds(conds.concat(inner.conds)) };
    }
    if (cb && !ca) {
      const inner = integratePacked(ast.a, v);
      return { ast: { k: "*", a: inner.ast, b: ast.b }, conds: uniqueConds(conds.concat(inner.conds)) };
    }
  }

  const recip = reciprocalPowerIntegral(ast, v);
  if (recip) return { ast: recip.ast, conds: uniqueConds(conds.concat(recip.conds)) };

  if (ast.k === "call" && ast.args && ast.args.length === 1) {
    const lin = linearForm1(ast.args[0], v);
    if (lin && !ratIsZero(lin.a)) {
      const u = ast.args[0];
      const scale = nAst(ONE.div(lin.a));
      if (ast.f === "sin") {
        return { ast: { k: "*", a: scale, b: { k: "neg", a: { k: "call", f: "cos", args: [u] } } }, conds: uniqueConds(conds) };
      }
      if (ast.f === "cos") {
        return { ast: { k: "*", a: scale, b: { k: "call", f: "sin", args: [u] } }, conds: uniqueConds(conds) };
      }
      if (ast.f === "exp") {
        return { ast: { k: "*", a: scale, b: ast }, conds: uniqueConds(conds) };
      }
    }
  }
  throw casError("unsupported");
}

function linearForm1(ast, v) {
  const p = asPoly(simplifyAst(ast, new Set()), v);
  if (!p || p.deg() > 1) return null;
  return { a: p.deg() === 1 ? p.c[1] : ZERO, b: p.c[0] || ZERO };
}

function reciprocalPowerIntegral(ast, v) {
  let num = ONE;
  let den = ast;
  let pow = 1;
  if (ast.k === "/" ) {
    const nrat = ratFromAstNum(simplifyAst(ast.a, new Set()));
    if (!nrat) return null;
    num = nrat;
    den = ast.b;
  }
  if (den.k === "^") {
    const exp = ratFromAstNum(den.b);
    if (!exp || !ratIsInt(exp) || exp.n < 1n || exp.n > 6n) return null;
    pow = Number(exp.n);
    den = den.a;
  }
  const lin = linearForm1(den, v);
  if (!lin || ratIsZero(lin.a)) return null;
  const conds = [{ kind: "ne0", ast: cloneAst(den), text: formatAst(den) + " ≠ 0" }];
  if (pow === 1) {
    const coef = num.div(lin.a);
    return {
      ast: { k: "*", a: nAst(coef), b: { k: "call", f: "ln", args: [{ k: "call", f: "abs", args: [den] }] } },
      conds,
    };
  }
  const coef = num.div(lin.a.mul(new Rat(BigInt(1 - pow))));
  return {
    ast: { k: "*", a: nAst(coef), b: { k: "^", a: den, b: { k: "n", v: 1 - pow, raw: String(1 - pow) } } },
    conds,
  };
}

function boundNumber(ast) {
  const simp = simplifyAst(ast, new Set());
  const r = ratFromAstNum(simp) || (simp.k === "neg" && ratFromAstNum(simp.a) ? ratFromAstNum(simp.a).neg() : null);
  if (r) return { rat: r, num: r.toNumber(), ast: simp };
  const n = evalAst(simp, { pi: Math.PI, e: Math.E });
  if (!Number.isFinite(n)) return null;
  return { rat: null, num: n, ast: simp };
}

function inClosedInterval(x, min, max) {
  return Number.isFinite(x) && x >= min - 1e-15 && x <= max + 1e-15;
}

function polyRootInInterval(p, min, max) {
  if (!p) return false;
  const roots = rationalRoots(p);
  for (const r of roots) {
    if (inClosedInterval(r.toNumber(), min, max)) return true;
  }
  if (p.deg() === 1) {
    const A = p.c[1];
    const B = p.c[0];
    if (A && !ratIsZero(A)) {
      const r = B.neg().div(A);
      if (inClosedInterval(r.toNumber(), min, max)) return true;
    }
  }
  return false;
}

function linearHoleNumber(c) {
  const m = String((c && c.text) || "").match(/≠\s*(-?\d+(?:\s*\/\s*\d+)?)/);
  if (!m) return null;
  const raw = m[1].replace(/\s+/g, "");
  if (raw.includes("/")) {
    const parts = raw.split("/");
    const den = Number(parts[1]);
    return den ? Number(parts[0]) / den : null;
  }
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function intervalHasSingularity(ast, v, a, b) {
  const conds = [];
  collectDomain(ast, v, conds);
  const lo = typeof a === "number" ? a : a.toNumber();
  const hi = typeof b === "number" ? b : b.toNumber();
  const min = Math.min(lo, hi);
  const max = Math.max(lo, hi);
  for (const c of conds) {
    if (c.kind === "ne0") {
      const p = asPoly(c.ast, v);
      if (polyRootInInterval(p, min, max)) return true;
      continue;
    }
    if (c.kind === "ne") {
      const x = linearHoleNumber(c);
      if (x != null && inClosedInterval(x, min, max)) return true;
    }
  }
  const denoms = [];
  (function walk(n) {
    if (!n) return;
    if (n.k === "/") denoms.push(n.b);
    walk(n.a);
    walk(n.b);
    if (n.args) n.args.forEach(walk);
  })(ast);
  for (const d of denoms) {
    const p = asPoly(d, v);
    if (polyRootInInterval(p, min, max)) return true;
    for (let i = 0; i <= 64; i++) {
      const x = min + ((max - min) * i) / 64;
      const val = evalAst(d, { [v]: x });
      if (!Number.isFinite(val) || Math.abs(val) < 1e-12) return true;
    }
  }
  return false;
}

function numericEval(ast, env) {
  const v = evalAst(ast, env || {});
  return Number.isFinite(v) ? v : NaN;
}

function verifyRoot(lhs, rhs, v, rootRat, domainAsts) {
  const env = { [v]: rootRat.toNumber() };
  for (const d of domainAsts) {
    const dv = evalAst(d, env);
    if (!Number.isFinite(dv) || Math.abs(dv) < 1e-12) return false;
  }
  const L = evalAst(lhs, env);
  const R = evalAst(rhs, env);
  if (!Number.isFinite(L) || !Number.isFinite(R)) return false;
  return Math.abs(L - R) <= 1e-9 * Math.max(1, Math.abs(L), Math.abs(R));
}

function domainDenoms(ast, out = []) {
  if (!ast) return out;
  if (ast.k === "/") out.push(ast.b);
  domainDenoms(ast.a, out);
  domainDenoms(ast.b, out);
  if (ast.args) for (const a of ast.args) domainDenoms(a, out);
  return out;
}

function solveUnivariate(leftAst, rightAst, v = "x") {
  const fAst = simplifyAst({ k: "-", a: leftAst, b: rightAst }, new Set());
  const conds = [];
  collectDomain(leftAst, v, conds);
  collectDomain(rightAst, v, conds);
  const dens = domainDenoms(leftAst).concat(domainDenoms(rightAst));

  const leftRat = asRatFunc(leftAst, v);
  const rightRat = asRatFunc(rightAst, v);
  const numDen = rationalizeDiff(leftAst, rightAst, v);
  let poly = asPoly(fAst, v);
  if (leftRat && rightRat) poly = leftRat.num.mul(rightRat.den).sub(rightRat.num.mul(leftRat.den));
  else if (numDen) poly = numDen.num;

  if (!poly) {
    return { ok: false, reason: "unsolved", message: "unsolved" };
  }
  poly.trim();
  if (poly.isZero()) {
    return {
      ok: true,
      kind: "identity",
      solutions: [],
      textKind: "identity",
      conditions: uniqueConds(conds),
    };
  }
  if (poly.deg() === 0) {
    return { ok: true, kind: "none", solutions: [], textKind: "none", conditions: uniqueConds(conds) };
  }
  if (poly.deg() > 2) {
    const roots = rationalRoots(poly);
    if (roots.length === 0 && poly.deg() > 2) return { ok: false, reason: "unsupported" };
    const verified = [];
    for (const r of roots) {
      if (verifyRoot(leftAst, rightAst, v, r, dens)) verified.push(r);
    }
    if (!verified.length && roots.length) return { ok: true, kind: "none", solutions: [], textKind: "none", conditions: uniqueConds(conds) };
    if (verified.length !== roots.length && poly.deg() > 2) return { ok: false, reason: "unsolved" };
    return packRoots(verified, conds);
  }
  if (poly.deg() === 1) {
    const a = poly.c[1];
    const b = poly.c[0];
    const r = b.neg().div(a);
    if (!verifyRoot(leftAst, rightAst, v, r, dens)) {
      return { ok: true, kind: "none", solutions: [], textKind: "none", conditions: uniqueConds(conds) };
    }
    return packRoots([r], conds);
  }
  const A = poly.c[2];
  const B = poly.c[1] || ZERO;
  const C = poly.c[0] || ZERO;
  const disc = B.mul(B).sub(new Rat(4n).mul(A).mul(C));
  if (disc.n < 0n) return { ok: true, kind: "none", solutions: [], textKind: "none", conditions: uniqueConds(conds) };
  const sqrt = ratSqrtExact(disc);
  const roots = [];
  if (sqrt) {
    const den = A.mul(new Rat(2n));
    roots.push(B.neg().add(sqrt).div(den));
    if (!ratIsZero(sqrt)) roots.push(B.neg().sub(sqrt).div(den));
  } else {
    const dnum = disc.toNumber();
    if (dnum < 0) return { ok: true, kind: "none", solutions: [], textKind: "none", conditions: uniqueConds(conds) };
    const s = Math.sqrt(dnum);
    const a = A.toNumber();
    const b = B.toNumber();
    const r1 = (-b + s) / (2 * a);
    const r2 = (-b - s) / (2 * a);
    const approxRoots = [r1];
    if (Math.abs(r1 - r2) > 1e-12) approxRoots.push(r2);
    const verifiedA = [];
    for (const x of approxRoots) {
      const env = { [v]: x };
      let good = true;
      for (const d of dens) {
        const dv = evalAst(d, env);
        if (!Number.isFinite(dv) || Math.abs(dv) < 1e-12) good = false;
      }
      const L = evalAst(leftAst, env);
      const R = evalAst(rightAst, env);
      if (good && Number.isFinite(L) && Number.isFinite(R) && Math.abs(L - R) < 1e-8) verifiedA.push(x);
    }
    if (!verifiedA.length) return { ok: true, kind: "none", solutions: [], textKind: "none", conditions: uniqueConds(conds) };
    return {
      ok: true,
      kind: "finite",
      solutions: verifiedA.map((x) => ({ exact: false, value: x, text: String(x) })),
      textKind: "finite",
      conditions: uniqueConds(conds),
      exact: false,
    };
  }
  const verified = roots.filter((r) => verifyRoot(leftAst, rightAst, v, r, dens));
  if (!verified.length) return { ok: true, kind: "none", solutions: [], textKind: "none", conditions: uniqueConds(conds) };
  verified.sort((p, q) => p.toNumber() - q.toNumber());
  return packRoots(verified, conds);
}

function packRoots(roots, conds) {
  return {
    ok: true,
    kind: "finite",
    solutions: roots.map((r) => ({ exact: true, rat: { n: r.n.toString(), d: r.d.toString() }, text: formatRat(r), value: r.toNumber() })),
    textKind: "finite",
    conditions: uniqueConds(conds),
    exact: true,
  };
}

function rationalizeDiff(left, right, v) {
  if (left.k === "/" || right.k === "/" || (left.k === "-" && left.a && left.a.k === "/")) {
    const L = asFrac(left, v);
    const R = asFrac(right, v);
    if (!L || !R) return null;
    const num = L.num.mul(R.den).sub(R.num.mul(L.den));
    const den = L.den.mul(R.den);
    return { num, den };
  }
  return null;
}
function asFrac(ast, v) {
  if (ast.k === "/") {
    const n = asPoly(ast.a, v);
    const d = asPoly(ast.b, v);
    if (n && d) return { num: n, den: d };
    return null;
  }
  const p = asPoly(ast, v);
  return p ? { num: p, den: polyConst(ONE) } : null;
}

function linearForm(ast, vars) {
  const map = { const: ZERO };
  for (const v of vars) map[v] = ZERO;
  function walk(node, scale) {
    tick();
    if (!node) return false;
    if (node.k === "n") {
      const r = ratFromAstNum(node);
      if (!r) return false;
      map.const = map.const.add(r.mul(scale));
      return true;
    }
    if (node.k === "sym") {
      if (!vars.includes(node.v)) return false;
      map[node.v] = map[node.v].add(scale);
      return true;
    }
    if (node.k === "neg") return walk(node.a, scale.neg());
    if (node.k === "+") return walk(node.a, scale) && walk(node.b, scale);
    if (node.k === "-") return walk(node.a, scale) && walk(node.b, scale.neg());
    if (node.k === "*") {
      const ra = asPoly(node.a, vars[0]);
      const rb = asPoly(node.b, vars[0]);
      const ca = node.a.k === "n" ? ratFromAstNum(node.a) : null;
      const cb = node.b.k === "n" ? ratFromAstNum(node.b) : null;
      if (ca) return walk(node.b, scale.mul(ca));
      if (cb) return walk(node.a, scale.mul(cb));
      return false;
    }
    if (node.k === "/") {
      const cb = node.b.k === "n" ? ratFromAstNum(node.b) : null;
      if (!cb || ratIsZero(cb)) return false;
      return walk(node.a, scale.div(cb));
    }
    return false;
  }
  if (!walk(ast, ONE)) return null;
  return map;
}

function solveSystem2(eqs) {
  if (!eqs || eqs.length !== 2) return { ok: false, reason: "unsupported" };
  const parsed = eqs.map((e) => {
    const line = parseNotebookLine(e);
    if (line.kind !== "equation") return null;
    const L = parseSrc(line.left, "da");
    const R = parseSrc(line.right, "da");
    if (!L.ok || !R.ok) return null;
    return { left: L.ast, right: R.ast };
  });
  if (parsed.some((x) => !x)) return { ok: false, reason: "malformed" };
  const vars = ["x", "y"];
  const rows = parsed.map((p) => {
    const diff = { k: "-", a: p.left, b: p.right };
    return linearForm(diff, vars);
  });
  if (rows.some((r) => !r)) return { ok: false, reason: "unsupported" };
  const a11 = rows[0].x, a12 = rows[0].y, b1 = rows[0].const.neg();
  const a21 = rows[1].x, a22 = rows[1].y, b2 = rows[1].const.neg();
  const det = a11.mul(a22).sub(a12.mul(a21));
  if (ratIsZero(det)) {
    const dep = ratIsZero(a11.mul(b2).sub(a21.mul(b1))) && ratIsZero(a12.mul(b2).sub(a22.mul(b1)));
    if (dep && (ratIsZero(a11) && ratIsZero(a12) && ratIsZero(b1) && ratIsZero(a21) && ratIsZero(a22) && ratIsZero(b2))) {
      return { ok: true, kind: "identity", solutions: [], textKind: "identity" };
    }
    if (dep) return { ok: true, kind: "infinite", solutions: [], textKind: "infinite" };
    return { ok: true, kind: "none", solutions: [], textKind: "none" };
  }
  const x = b1.mul(a22).sub(a12.mul(b2)).div(det);
  const y = a11.mul(b2).sub(b1.mul(a21)).div(det);
  for (const p of parsed) {
    const env = { x: x.toNumber(), y: y.toNumber() };
    const L = evalAst(p.left, env);
    const R = evalAst(p.right, env);
    if (!Number.isFinite(L) || !Number.isFinite(R) || Math.abs(L - R) > 1e-9) {
      return { ok: false, reason: "unsolved" };
    }
  }
  return {
    ok: true,
    kind: "system",
    solutions: [
      { name: "x", text: formatRat(x), value: x.toNumber(), rat: { n: x.n.toString(), d: x.d.toString() } },
      { name: "y", text: formatRat(y), value: y.toNumber(), rat: { n: y.n.toString(), d: y.d.toString() } },
    ],
    textKind: "system",
    exact: true,
  };
}

function detectVar(ast, fallback = "x") {
  const syms = freeSymbols(ast).filter((s) => s !== "pi" && s !== "e" && s !== "Ans");
  if (syms.includes("x")) return "x";
  if (syms.length === 1) return syms[0];
  return fallback;
}

function envAstFromDoc(assignments) {
  const env = {};
  for (const [k, src] of Object.entries(assignments || {})) {
    const p = parseSrc(src, "da");
    if (p.ok) env[k] = p.ast;
  }
  return env;
}

export function resolveAssignments(rows) {
  const assigns = [];
  for (const row of rows || []) {
    const line = parseNotebookLine(row.source);
    if (line.kind === "assign") assigns.push({ id: row.id, name: line.name, rhs: line.rhs });
  }
  const byName = new Map();
  for (const a of assigns) byName.set(a.name, a);
  const visiting = new Set();
  const done = new Map();
  const values = {};
  function resolve(name) {
    if (done.has(name)) return done.get(name);
    const a = byName.get(name);
    if (!a) return { ok: false, reason: "unknown" };
    if (visiting.has(name)) return { ok: false, reason: "cycle" };
    visiting.add(name);
    const line = parseNotebookLine(a.rhs);
    if (line.kind === "assign") {
      visiting.delete(name);
      return { ok: false, reason: "malformed" };
    }
    const parsed = parseSrc(a.rhs, "da");
    if (!parsed.ok) {
      visiting.delete(name);
      done.set(name, parsed);
      return parsed;
    }
    const deps = freeSymbols(parsed.ast);
    let ast = parsed.ast;
    for (const d of deps) {
      if (byName.has(d)) {
        const sub = resolve(d);
        if (!sub.ok) {
          visiting.delete(name);
          done.set(name, sub);
          return sub;
        }
        ast = substAst(ast, d, sub.ast);
      }
    }
    visiting.delete(name);
    const out = { ok: true, ast, source: a.rhs };
    done.set(name, out);
    values[name] = formatAst(simplifyAst(ast, new Set()));
    return out;
  }
  const results = {};
  for (const a of assigns) results[a.id] = resolve(a.name);
  return { results, values, byName };
}

/** Successful assignments only. Cyclic rows stay isolated and do not poison later work. */
export function notebookAssignmentContext(rows) {
  const resolved = resolveAssignments(rows);
  const assignments = {};
  const cyclicRowIds = [];
  for (const row of rows || []) {
    const line = parseNotebookLine(row.source);
    if (line.kind !== "assign") continue;
    const r = resolved.results[row.id];
    if (r && r.ok) assignments[line.name] = r.source;
    else if (r && r.reason === "cycle") cyclicRowIds.push(row.id);
  }
  return { resolved, assignments, cyclicRowIds };
}

function assumptionsList(set, extra = []) {
  const out = [];
  if (set.has("real")) out.push("x ∈ ℝ");
  for (const e of extra) if (!out.includes(e)) out.push(e);
  return out;
}

export function runCasCommand(req = {}) {
  ops = 0;
  const cmd = String(req.cmd || "");
  if (!COMMANDS.has(cmd)) return { ok: false, reason: "unsupported-command", cmd };
  const locale = req.locale || "da";
  const t0 = Date.now();
  try {
    const commaSys = String(req.source || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (cmd === "solve" && ((Array.isArray(req.equations) && req.equations.length === 2) || (commaSys.length === 2 && commaSys.every((s) => s.includes("="))))) {
      const sys = solveSystem2(req.equations && req.equations.length === 2 ? req.equations : commaSys);
      if (sys.ok && sys.kind === "system") {
        sys.text = (sys.solutions || []).map((s) => s.name + " = " + s.text).join(", ");
        sys.assumptions = ["x ∈ ℝ", "y ∈ ℝ"];
      } else if (sys.ok && sys.kind === "none") sys.text = "ingen løsning";
      else if (sys.ok && sys.kind === "identity") sys.text = "identitet";
      else if (sys.ok && sys.kind === "infinite") sys.text = "uendeligt mange løsninger";
      return finish(sys, locale, t0, cmd);
    }
    const source = String(req.source || "");
    if (source.length > LIMITS.maxSrc) return { ok: false, reason: "limit", cmd };
    const line = parseNotebookLine(source);
    const envAst = envAstFromDoc(req.assignments || {});

    if (cmd === "assign" || line.kind === "assign") {
      if (line.kind !== "assign") return { ok: false, reason: "malformed", cmd };
      const parsed = parseSrc(line.rhs, locale);
      if (!parsed.ok) return { ...parsed, cmd };
      const ast = applyEnv(parsed.ast, envAst);
      const assumptions = new Set();
      const simp = simplifyAst(ast, assumptions);
      return finish({
        ok: true,
        kind: "assign",
        name: line.name,
        ast: simp,
        exact: true,
        text: line.name + " := " + formatAst(simp, locale),
        assumptions: assumptionsList(assumptions),
      }, locale, t0, "assign");
    }

    if (cmd === "solve" || (cmd === "eval" && line.kind === "equation")) {
      let left;
      let right;
      if (line.kind === "equation") {
        const L = parseSrc(line.left, locale);
        const R = parseSrc(line.right, locale);
        if (!L.ok) return { ...L, cmd };
        if (!R.ok) return { ...R, cmd };
        left = applyEnv(L.ast, envAst);
        right = applyEnv(R.ast, envAst);
      } else {
        const P = parseSrc(source, locale);
        if (!P.ok) return { ...P, cmd };
        left = applyEnv(P.ast, envAst);
        right = nAst(ZERO);
      }
      const v = req.var || detectVar({ k: "-", a: left, b: right }, "x");
      const solved = solveUnivariate(left, right, v);
      if (!solved.ok) return finish(solved, locale, t0, "solve");
      solved.var = v;
      solved.assumptions = ["x ∈ ℝ"];
      if (solved.kind === "identity") solved.text = "identitet";
      else if (solved.kind === "none") solved.text = "ingen løsning";
      else if (solved.kind === "infinite") solved.text = "uendeligt mange løsninger";
      else solved.text = (solved.solutions || []).map((s) => v + " = " + s.text).join(", ");
      solved.ast = { k: "sym", v: solved.text };
      return finish(solved, locale, t0, "solve");
    }

    const parsed = parseSrc(line.kind === "equation" ? line.left : source, locale);
    if (!parsed.ok) return { ...parsed, cmd };
    let ast = applyEnv(parsed.ast, envAst);
    const v = req.var || detectVar(ast, "x");
    const assumptions = new Set(["real"]);
    const conds = [];
    collectDomain(ast, v, conds);
    const matrixLike = ast.k === "mat" || (ast.k === "call" && (ast.f === "det" || ast.f === "inv"))
      || ast.a && (ast.a.k === "mat" || ast.b && ast.b.k === "mat");
    if (matrixLike && cmd !== "eval" && cmd !== "simplify") {
      return finish({ ok: false, reason: "unsupported" }, locale, t0, cmd);
    }

    if (cmd === "eval" || cmd === "simplify") {
      ast = simplifyAst(ast, assumptions);
      ast = cancelRational(ast, v, conds);
      ast = simplifyAst(ast, assumptions);
      const p = asPoly(ast, v);
      if (p && cmd === "simplify") ast = polyAst(p, v);
      return finish({
        ok: true,
        kind: "expr",
        ast,
        exact: true,
        text: formatAst(ast, locale),
        conditions: uniqueConds(conds),
        assumptions: assumptionsList(assumptions, uniqueConds(conds).map((c) => c.text)),
      }, locale, t0, cmd);
    }
    if (cmd === "expand") {
      ast = expandAst(ast, v);
      ast = simplifyAst(ast, assumptions);
      const p = asPoly(ast, v);
      if (p) ast = polyAst(p, v);
      return finish({
        ok: true, kind: "expr", ast, exact: true, text: formatAst(ast, locale),
        conditions: uniqueConds(conds), assumptions: assumptionsList(assumptions),
      }, locale, t0, cmd);
    }
    if (cmd === "factor") {
      const p = asPoly(simplifyAst(ast, assumptions), v);
      if (!p) return finish({ ok: false, reason: "unsupported" }, locale, t0, cmd);
      const f = factorPoly(p, v);
      return finish({
        ok: true, kind: "expr", ast: f.ast, exact: true, text: formatAst(f.ast, locale),
        conditions: uniqueConds(conds), assumptions: assumptionsList(assumptions),
      }, locale, t0, cmd);
    }
    if (cmd === "diff") {
      let d = diffAst(ast, v);
      d = simplifyAst(d, assumptions);
      const p = asPoly(d, v);
      if (p) d = polyAst(p, v);
      return finish({
        ok: true, kind: "expr", ast: d, exact: true, text: formatAst(d, locale),
        conditions: uniqueConds(conds), assumptions: assumptionsList(assumptions),
      }, locale, t0, cmd);
    }
    if (cmd === "integrate") {
      if (req.definite) {
        const A = parseSrc(String(req.a), locale);
        const B = parseSrc(String(req.b), locale);
        if (!A.ok || !B.ok) return { ok: false, reason: "malformed", cmd };
        const Ab = boundNumber(A.ast);
        const Bb = boundNumber(B.ast);
        if (!Ab || !Bb) return { ok: false, reason: "unsupported", cmd };
        if (intervalHasSingularity(ast, v, Ab.num, Bb.num)) {
          return finish({ ok: false, reason: "singularity", kind: "singularity" }, locale, t0, cmd);
        }
        let packed;
        try {
          packed = integratePacked(ast, v);
        } catch (e) {
          return finish({ ok: false, reason: e.reason || "unsupported" }, locale, t0, cmd);
        }
        const Fa = simplifyAst(substAst(packed.ast, v, Ab.ast), assumptions);
        const Fb = simplifyAst(substAst(packed.ast, v, Bb.ast), assumptions);
        const valAst = simplifyAst({ k: "-", a: Fb, b: Fa }, assumptions);
        const valRat = ratFromCell(valAst);
        const num = numericEval(valAst, { pi: Math.PI, e: Math.E });
        return finish({
          ok: true,
          kind: valRat ? "number" : "expr",
          ast: valRat ? nAst(valRat) : valAst,
          exact: true,
          text: valRat ? formatRat(valRat, locale) : formatAst(valAst, locale),
          value: Number.isFinite(num) ? num : (valRat ? valRat.toNumber() : null),
          conditions: packed.conds,
          assumptions: assumptionsList(assumptions, (packed.conds || []).map((c) => c.text)),
        }, locale, t0, cmd);
      }
      const packed = integratePacked(ast, v);
      const integ = simplifyAst(packed.ast, assumptions);
      const withC = formatAst(integ, locale) + " + C";
      return finish({
        ok: true, kind: "expr", ast: integ, exact: true, text: withC, plusC: true,
        conditions: uniqueConds((conds || []).concat(packed.conds || [])),
        assumptions: assumptionsList(assumptions, uniqueConds((conds || []).concat(packed.conds || [])).map((c) => c.text)),
      }, locale, t0, cmd);
    }
    if (cmd === "approx") {
      const simp = simplifyAst(ast, assumptions);
      const num = numericEval(simp, {});
      if (!Number.isFinite(num)) {
        const p = asPoly(simp, v);
        if (!p) return finish({ ok: false, reason: "unsupported" }, locale, t0, cmd);
      }
      const value = Number.isFinite(num) ? num : null;
      return finish({
        ok: true, kind: "approx", ast: simp, exact: false, value,
        text: value == null ? formatAst(simp, locale) : String(value).replace(".", localeSpec(locale).decimal),
        conditions: uniqueConds(conds), assumptions: assumptionsList(assumptions),
      }, locale, t0, cmd);
    }
    if (cmd === "subst") {
      if (ast.k === "mat") return finish({ ok: false, reason: "unsupported" }, locale, t0, cmd);
      const name = req.name || v;
      const val = parseSrc(String(req.value || ""), locale);
      if (!val.ok) return { ...val, cmd };
      const substituted = substAst(ast, name, val.ast);
      const outConds = [];
      collectDomain(substituted, v, outConds);
      const out = simplifyAst(substituted, assumptions);
      return finish({
        ok: true, kind: "expr", ast: out, exact: true, text: formatAst(out, locale),
        conditions: uniqueConds(outConds),
        assumptions: assumptionsList(assumptions, uniqueConds(outConds).map((c) => c.text)),
      }, locale, t0, cmd);
    }
    if (cmd === "plotSample") {
      const pts = [];
      const xmin = Number(req.xmin ?? -5);
      const xmax = Number(req.xmax ?? 5);
      const n = Math.min(240, Math.max(40, Number(req.n) || 160));
      for (let i = 0; i <= n; i++) {
        const x = xmin + ((xmax - xmin) * i) / n;
        const y = evalAst(ast, { x });
        pts.push({ x, y: Number.isFinite(y) ? y : null });
      }
      return finish({ ok: true, kind: "plot", points: pts, ast, text: formatAst(ast, locale) }, locale, t0, cmd);
    }
    return { ok: false, reason: "unsupported-command", cmd };
  } catch (e) {
    return { ok: false, reason: e.reason || "error", message: String(e.message || e), cmd };
  }
}

function finish(result, locale, t0, cmd) {
  const ms = Date.now() - t0;
  const out = { ...result, cmd, ms, locale };
  if (out.ok && out.ast && !out.text) out.text = formatAst(out.ast, locale);
  if (out.conditions && out.conditions.length && out.text && (out.kind === "expr" || out.kind === "approx")) {
    const shown = out.conditions.filter((c) => /[A-Za-z]/.test(c.text));
    if (shown.length) out.text = out.text + "  (" + shown.map((c) => c.text).join(", ") + ")";
  }
  return out;
}

export function emptyCasDoc() {
  return {
    schema: SCHEMA,
    mode: "exact",
    rows: [],
    revision: 0,
    nextSeq: 1,
    plot: false,
    assumptions: ["x ∈ ℝ"],
  };
}

export function cloneCasDoc(doc) {
  return JSON.parse(JSON.stringify(doc || emptyCasDoc()));
}

export function loadCasDoc(raw) {
  const base = emptyCasDoc();
  if (!raw || raw.schema !== SCHEMA) return base;
  const doc = cloneCasDoc(raw);
  doc.rows = Array.isArray(doc.rows) ? doc.rows.slice(0, LIMITS.maxRows) : [];
  doc.mode = doc.mode === "approx" ? "approx" : "exact";
  doc.nextSeq = Number(doc.nextSeq) > 0 ? Number(doc.nextSeq) : doc.rows.length + 1;
  doc.revision = Number(doc.revision) || 0;
  return doc;
}

export function errorText(reason, locale = "da") {
  const da = {
    empty: "Tomt udtryk.",
    malformed: "Udtrykket kunne ikke læses.",
    limit: "Udtrykket er for stort eller for dybt.",
    timeout: "Beregningen blev afbrudt (timeout).",
    crash: "Beregneren stoppede og blev genstartet.",
    unsupported: "ikke understøttet",
    "unsupported-command": "ikke understøttet",
    unsolved: "fandt ikke en løsning",
    none: "ingen løsning",
    identity: "identitet",
    infinite: "uendeligt mange løsninger",
    singularity: "Integralet går over en singularitet og er ikke et almindeligt tal.",
    cycle: "Cyklisk tildeling.",
    div0: "Division med nul.",
    unknown: "Ukendt symbol.",
    stale: "Forældet svar blev ignoreret.",
  };
  const en = {
    empty: "Empty expression.",
    malformed: "The expression could not be read.",
    limit: "The expression is too large or too deep.",
    timeout: "The calculation was cancelled (timeout).",
    crash: "The calculator stopped and was restarted.",
    unsupported: "unsupported",
    "unsupported-command": "unsupported",
    unsolved: "no solution found",
    none: "no solution",
    identity: "identity",
    infinite: "infinitely many solutions",
    singularity: "The integral crosses a singularity and is not an ordinary number.",
    cycle: "Cyclic assignment.",
    div0: "Division by zero.",
    unknown: "Unknown symbol.",
    stale: "A stale reply was ignored.",
  };
  const de = {
    empty: "Leerer Ausdruck.",
    malformed: "Der Ausdruck konnte nicht gelesen werden.",
    limit: "Der Ausdruck ist zu groß oder zu tief.",
    timeout: "Die Berechnung wurde abgebrochen (Timeout).",
    crash: "Der Rechner wurde neu gestartet.",
    unsupported: "nicht unterstützt",
    "unsupported-command": "nicht unterstützt",
    unsolved: "keine Lösung gefunden",
    none: "keine Lösung",
    identity: "Identität",
    infinite: "unendlich viele Lösungen",
    singularity: "Das Integral läuft über eine Singularität und ist keine gewöhnliche Zahl.",
    cycle: "Zyklische Zuweisung.",
    div0: "Division durch null.",
    unknown: "Unbekanntes Symbol.",
    stale: "Veraltete Antwort ignoriert.",
  };
  const table = locale === "en" ? en : locale === "de" ? de : da;
  return table[reason] || table.malformed;
}

export { formatAst, parseSrc };
