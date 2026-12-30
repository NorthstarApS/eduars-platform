/** Safe tokenizer, parser and AST evaluator. Never uses eval or Function.
 * Canonical AST is locale-independent. Shareable with later calculators.
 */

export const FN_ARITY = {
  sqrt: [1, 1],
  abs: [1, 1],
  sin: [1, 1],
  cos: [1, 1],
  tan: [1, 1],
  asin: [1, 1],
  acos: [1, 1],
  atan: [1, 1],
  exp: [1, 1],
  ln: [1, 1],
  log: [1, 2],
  log10: [1, 1],
  fact: [1, 1],
  ncr: [2, 2],
  npr: [2, 2],
  min: [1, 32],
  max: [1, 32],
  mean: [1, 32],
  median: [1, 32],
  stdev: [2, 32],
  stdevp: [1, 32],
  mix: [3, 3],
  if: [3, 3],
  piecewise: [3, 21],
};

export const CONSTANTS = { pi: Math.PI, e: Math.E };
export const RESERVED_NAMES = new Set(["x", "y", "pi", "e", "ans", ...Object.keys(FN_ARITY)]);
export const FACT_MAX = 170;
export const COMB_N_MAX = 1000;
export const COMB_BITS_MAX = 4096;

export function localeSpec(locale) {
  const loc = String(locale || "da").slice(0, 2).toLowerCase();
  if (loc === "en") return { id: "en", decimal: ".", argSep: "," };
  return { id: loc === "de" ? "de" : "da", decimal: ",", argSep: ";" };
}

function isDigit(ch) {
  return ch >= "0" && ch <= "9";
}
function isIdentStart(ch) {
  return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z");
}
function isIdent(ch) {
  return isIdentStart(ch) || isDigit(ch) || ch === "_";
}

export function tokenize(src, locale = "da") {
  const spec = localeSpec(locale);
  const s = String(src == null ? "" : src)
    .replace(/−/g, "-")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3");
  const tokens = [];
  let i = 0;
  const peek = () => s[i] || "";
  while (i < s.length) {
    const ch = s[i];
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
      i += 1;
      continue;
    }
    if (isDigit(ch) || (ch === "." && isDigit(s[i + 1] || "")) || (ch === spec.decimal && isDigit(s[i + 1] || "") && spec.decimal !== ".")) {
      let raw = "";
      let seenDec = false;
      while (i < s.length) {
        const c = s[i];
        if (isDigit(c)) {
          raw += c;
          i += 1;
          continue;
        }
        if (!seenDec && (c === "." || c === spec.decimal) && isDigit(s[i + 1] || "")) {
          seenDec = true;
          raw += ".";
          i += 1;
          continue;
        }
        break;
      }
      if (raw === "." || raw.split(".").length > 2) return { ok: false, reason: "bad-number", index: i };
      const v = Number(raw);
      if (!Number.isFinite(v)) return { ok: false, reason: "bad-number", index: i };
      tokens.push({ t: "num", v, raw });
      continue;
    }
    if (ch === "!") {
      tokens.push({ t: "!" });
      i += 1;
      continue;
    }
    if (ch === "%") {
      tokens.push({ t: "%" });
      i += 1;
      continue;
    }
    if (isIdentStart(ch)) {
      let name = "";
      while (i < s.length && isIdent(s[i])) {
        name += s[i];
        i += 1;
      }
      tokens.push({ t: "ident", v: name });
      continue;
    }
    if (ch === "<" || ch === ">" || ch === "≤" || ch === "≥") {
      const next = s[i + 1] || "";
      if ((ch === "<" || ch === ">") && next === "=") {
        tokens.push({ t: ch + "=" });
        i += 2;
        continue;
      }
      tokens.push({ t: ch === "≤" ? "<=" : ch === "≥" ? ">=" : ch });
      i += 1;
      continue;
    }
    if ("+-*/^()=".includes(ch)) {
      tokens.push({ t: ch });
      i += 1;
      continue;
    }
    if (ch === spec.argSep || ch === ";" || (ch === "," && spec.decimal !== ",")) {
      tokens.push({ t: "sep" });
      i += 1;
      continue;
    }
    if (ch === "," && spec.decimal === ",") {
      return { ok: false, reason: "unexpected-comma", index: i };
    }
    return { ok: false, reason: "unexpected-char", index: i, char: ch };
  }
  tokens.push({ t: "eof" });
  return { ok: true, tokens, locale: spec.id };
}

function cloneAst(ast) {
  return ast ? JSON.parse(JSON.stringify(ast)) : null;
}

export function parseExpression(src, locale = "da") {
  const tok = tokenize(src, locale);
  if (!tok.ok) return tok;
  const tokens = tok.tokens;
  let p = 0;
  const cur = () => tokens[p] || { t: "eof" };
  const eat = (t) => {
    if (cur().t === t) {
      p += 1;
      return true;
    }
    return false;
  };

  function parseAdd() {
    let left = parseMul();
    if (!left.ok) return left;
    while (cur().t === "+" || cur().t === "-") {
      const op = cur().t;
      p += 1;
      const right = parseMul();
      if (!right.ok) return right;
      left = { ok: true, ast: { k: op, a: left.ast, b: right.ast } };
    }
    return left;
  }

  function parseCompare() {
    const left = parseAdd();
    if (!left.ok) return left;
    const t = cur().t;
    if (t === "<" || t === ">" || t === "<=" || t === ">=") {
      p += 1;
      const right = parseAdd();
      if (!right.ok) return right;
      return { ok: true, ast: { k: t, a: left.ast, b: right.ast } };
    }
    return left;
  }

  function startsAtom() {
    const t = cur().t;
    return t === "num" || t === "ident" || t === "(";
  }

  function parseMul() {
    let left = parseUnary();
    if (!left.ok) return left;
    for (;;) {
      if (cur().t === "*" || cur().t === "/") {
        const op = cur().t;
        p += 1;
        const right = parseUnary();
        if (!right.ok) return right;
        left = { ok: true, ast: { k: op, a: left.ast, b: right.ast } };
        continue;
      }
      if (startsAtom()) {
        const right = parseUnary();
        if (!right.ok) return right;
        left = { ok: true, ast: { k: "*", a: left.ast, b: right.ast, implicit: true } };
        continue;
      }
      break;
    }
    return left;
  }

  function parsePostfix() {
    const left = parsePrimary();
    if (!left.ok) return left;
    let ast = left.ast;
    while (cur().t === "!" || cur().t === "%") {
      const op = cur().t;
      p += 1;
      ast = { k: op === "!" ? "fact" : "pct", a: ast };
    }
    return { ok: true, ast };
  }

  function parsePow() {
    const left = parsePostfix();
    if (!left.ok) return left;
    if (cur().t === "^") {
      p += 1;
      const right = parseUnary();
      if (!right.ok) return right;
      return { ok: true, ast: { k: "^", a: left.ast, b: right.ast } };
    }
    return left;
  }

  function parseUnary() {
    if (cur().t === "+") {
      p += 1;
      return parseUnary();
    }
    if (cur().t === "-") {
      p += 1;
      const inner = parseUnary();
      if (!inner.ok) return inner;
      return { ok: true, ast: { k: "neg", a: inner.ast } };
    }
    return parsePow();
  }

  function parsePrimary() {
    const tok0 = cur();
    if (tok0.t === "num") {
      p += 1;
      return { ok: true, ast: { k: "n", v: tok0.v, raw: tok0.raw } };
    }
    if (tok0.t === "(") {
      p += 1;
      const inner = parseCompare();
      if (!inner.ok) return inner;
      if (!eat(")")) return { ok: false, reason: "missing-paren" };
      return inner;
    }
    if (tok0.t === "ident") {
      const name = tok0.v;
      p += 1;
      const lower = name.toLowerCase();
      if (cur().t === "(") {
        if (!FN_ARITY[lower]) return { ok: false, reason: "unknown-function", name };
        p += 1;
        const args = [];
        if (cur().t !== ")") {
          for (;;) {
            const arg = parseCompare();
            if (!arg.ok) return arg;
            args.push(arg.ast);
            if (cur().t === "sep") {
              p += 1;
              continue;
            }
            break;
          }
        }
        if (!eat(")")) return { ok: false, reason: "missing-paren" };
        const [minA, maxA] = FN_ARITY[lower];
        if (args.length < minA || args.length > maxA) return { ok: false, reason: "arity", name: lower };
        if (lower === "piecewise" && args.length % 2 === 0) return { ok: false, reason: "arity", name: lower };
        return { ok: true, ast: { k: "call", f: lower, args } };
      }
      if (CONSTANTS[lower] != null && name === lower) {
        return { ok: true, ast: { k: "n", v: CONSTANTS[lower], c: lower } };
      }
      if (lower === "ans") return { ok: true, ast: { k: "sym", v: "Ans" } };
      if (lower === "x" || lower === "y") return { ok: true, ast: { k: "sym", v: lower } };
      if (FN_ARITY[lower]) return { ok: false, reason: "function-needs-args", name: lower };
      if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) return { ok: false, reason: "bad-ident", name };
      return { ok: true, ast: { k: "sym", v: name } };
    }
    return { ok: false, reason: "expected-primary" };
  }

  const parsed = parseCompare();
  if (!parsed.ok) return parsed;
  if (cur().t !== "eof") return { ok: false, reason: "trailing", token: cur().t };
  return { ok: true, ast: parsed.ast, locale: tok.locale };
}

function splitTopLevel(raw, ops) {
  const s = String(raw || "");
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "(") depth += 1;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (depth !== 0) continue;
    for (const op of ops) {
      if (s.startsWith(op, i)) {
        return { lhs: s.slice(0, i).trim(), op, rhs: s.slice(i + op.length).trim() };
      }
    }
  }
  return null;
}

export function parseRow(src, locale = "da") {
  const raw = String(src == null ? "" : src).trim();
  if (!raw) return { ok: false, reason: "empty" };
  const fn = raw.match(/^([A-Za-z][A-Za-z0-9_]*)\s*\(\s*x\s*\)\s*=\s*(.+)$/i);
  if (fn) {
    const parsed = parseExpression(fn[2], locale);
    if (!parsed.ok) return parsed;
    return { ok: true, kind: "function", name: fn[1], ast: parsed.ast, source: raw, rhs: fn[2].trim() };
  }
  const yeq = raw.match(/^y\s*=\s*(.+)$/i);
  if (yeq && !/[<>≤≥]/.test(raw)) {
    const parsed = parseExpression(yeq[1], locale);
    if (!parsed.ok) return parsed;
    return { ok: true, kind: "function", name: null, ast: parsed.ast, source: raw, rhs: yeq[1].trim() };
  }
  const ineq = splitTopLevel(raw.replace(/≤/g, "<=").replace(/≥/g, ">="), ["<=", ">=", "<", ">"]);
  if (ineq && ineq.lhs && ineq.rhs) {
    const left = parseExpression(ineq.lhs, locale);
    if (!left.ok) return left;
    const right = parseExpression(ineq.rhs, locale);
    if (!right.ok) return right;
    return {
      ok: true,
      kind: "inequality",
      rel: ineq.op,
      leftAst: left.ast,
      rightAst: right.ast,
      ast: { k: "-", a: left.ast, b: right.ast },
      source: raw,
      strict: ineq.op === "<" || ineq.op === ">",
    };
  }
  const assign = raw.match(/^([A-Za-z][A-Za-z0-9_]*)\s*=\s*(.+)$/);
  if (assign && assign[1].toLowerCase() !== "y" && assign[1].toLowerCase() !== "x") {
    const parsed = parseExpression(assign[2], locale);
    if (!parsed.ok) return parsed;
    const name = assign[1];
    if (RESERVED_NAMES.has(name.toLowerCase()) && name.toLowerCase() !== name) {
      /* keep original case for user labels */
    }
    if (["x", "y"].includes(name.toLowerCase())) return { ok: false, reason: "reserved-name", name };
    const numeric = parsed.ast.k === "n" || (parsed.ast.k === "neg" && parsed.ast.a && parsed.ast.a.k === "n");
    return {
      ok: true,
      kind: numeric && freeSymbols(parsed.ast).length === 0 ? "slider" : "scalar",
      name,
      ast: parsed.ast,
      source: raw,
      rhs: assign[2].trim(),
    };
  }
  const eq = splitTopLevel(raw, ["="]);
  if (eq && eq.lhs && eq.rhs) {
    const left = parseExpression(eq.lhs, locale);
    if (!left.ok) return left;
    const right = parseExpression(eq.rhs, locale);
    if (!right.ok) return right;
    return {
      ok: true,
      kind: "implicit",
      leftAst: left.ast,
      rightAst: right.ast,
      ast: { k: "-", a: left.ast, b: right.ast },
      source: raw,
    };
  }
  const parsed = parseExpression(raw, locale);
  if (!parsed.ok) return parsed;
  return { ok: true, kind: "function", name: null, ast: parsed.ast, source: raw, rhs: raw };
}

export function freeSymbols(ast, out = new Set()) {
  if (!ast) return [];
  if (ast.k === "sym") out.add(ast.v);
  if (ast.a) freeSymbols(ast.a, out);
  if (ast.b) freeSymbols(ast.b, out);
  if (ast.args) for (const a of ast.args) freeSymbols(a, out);
  return [...out];
}

function isNonNegInt(n) {
  return Number.isInteger(n) && n >= 0;
}

export function factorialNumber(n) {
  if (!isNonNegInt(n) || n > FACT_MAX) return NaN;
  let v = 1;
  for (let i = 2; i <= n; i++) v *= i;
  return v;
}

function combCount(n, k, perm) {
  if (!isNonNegInt(n) || !isNonNegInt(k) || n > COMB_N_MAX) return NaN;
  if (!perm && k > n) return NaN;
  if (perm && k > n) return NaN;
  if (k === 0) return 1;
  let v = 1;
  const last = perm ? k : Math.min(k, n - k);
  for (let i = 1; i <= last; i++) {
    v = perm ? v * (n - k + i) : (v * (n - last + i)) / i;
    if (!Number.isFinite(v)) return NaN;
  }
  return v;
}

function statsList(args) {
  if (!args.length || args.some((v) => !Number.isFinite(v))) return null;
  return args;
}

function meanOf(xs) {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function medianOf(xs) {
  const s = xs.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function stdevOf(xs, sample) {
  if (sample && xs.length < 2) return NaN;
  if (!sample && xs.length < 1) return NaN;
  const mu = meanOf(xs);
  const den = sample ? xs.length - 1 : xs.length;
  const v = xs.reduce((a, b) => a + (b - mu) * (b - mu), 0) / den;
  return v < 0 ? NaN : Math.sqrt(v);
}

export function evalAst(ast, env = {}) {
  if (!ast) return NaN;
  const get = (name) => {
    if (Object.prototype.hasOwnProperty.call(env, name)) return env[name];
    const lower = name.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(env, lower)) return env[lower];
    if (lower === "ans" && Object.prototype.hasOwnProperty.call(env, "Ans")) return env.Ans;
    return NaN;
  };
  switch (ast.k) {
    case "n":
      return ast.v;
    case "sym":
      return get(ast.v);
    case "neg":
      return -evalAst(ast.a, env);
    case "fact":
      return factorialNumber(evalAst(ast.a, env));
    case "pct": {
      const a = evalAst(ast.a, env);
      return Number.isFinite(a) ? a / 100 : NaN;
    }
    case "+":
      return evalAst(ast.a, env) + evalAst(ast.b, env);
    case "-":
      return evalAst(ast.a, env) - evalAst(ast.b, env);
    case "*":
      return evalAst(ast.a, env) * evalAst(ast.b, env);
    case "/": {
      const d = evalAst(ast.b, env);
      if (d === 0) return NaN;
      return evalAst(ast.a, env) / d;
    }
    case "^": {
      const a = evalAst(ast.a, env);
      const b = evalAst(ast.b, env);
      if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
      if (a < 0 && !Number.isInteger(b)) return NaN;
      const v = a ** b;
      return Number.isFinite(v) ? v : NaN;
    }
    case "<":
    case ">":
    case "<=":
    case ">=": {
      const a = evalAst(ast.a, env);
      const b = evalAst(ast.b, env);
      if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
      if (ast.k === "<") return a < b ? 1 : 0;
      if (ast.k === ">") return a > b ? 1 : 0;
      if (ast.k === "<=") return a <= b ? 1 : 0;
      return a >= b ? 1 : 0;
    }
    case "call": {
      if (ast.f === "if") {
        const c = evalAst(ast.args[0], env);
        if (!Number.isFinite(c)) return NaN;
        return evalAst(c !== 0 ? ast.args[1] : ast.args[2], env);
      }
      if (ast.f === "piecewise") {
        const args = ast.args || [];
        for (let i = 0; i + 1 < args.length; i += 2) {
          const c = evalAst(args[i], env);
          if (!Number.isFinite(c)) return NaN;
          if (c !== 0) return evalAst(args[i + 1], env);
        }
        return evalAst(args[args.length - 1], env);
      }
      const args = (ast.args || []).map((n) => evalAst(n, env));
      if (args.some((v) => !Number.isFinite(v))) return NaN;
      const x = args[0];
      if (ast.f === "sqrt") return x < 0 ? NaN : Math.sqrt(x);
      if (ast.f === "abs") return Math.abs(x);
      if (ast.f === "sin") return Math.sin(x);
      if (ast.f === "cos") return Math.cos(x);
      if (ast.f === "tan") {
        const c = Math.cos(x);
        if (Math.abs(c) < 1e-12) return NaN;
        return Math.tan(x);
      }
      if (ast.f === "asin") return x < -1 || x > 1 ? NaN : Math.asin(x);
      if (ast.f === "acos") return x < -1 || x > 1 ? NaN : Math.acos(x);
      if (ast.f === "atan") return Math.atan(x);
      if (ast.f === "exp") {
        const v = Math.exp(x);
        return Number.isFinite(v) ? v : NaN;
      }
      if (ast.f === "ln") return x <= 0 ? NaN : Math.log(x);
      if (ast.f === "log10") return x <= 0 ? NaN : Math.log10(x);
      if (ast.f === "log") {
        if (x <= 0) return NaN;
        if (args.length === 1) return Math.log10(x);
        const b = args[1];
        if (!(b > 0) || b === 1) return NaN;
        return Math.log(x) / Math.log(b);
      }
      if (ast.f === "fact") return factorialNumber(x);
      if (ast.f === "ncr") return combCount(args[0], args[1], false);
      if (ast.f === "npr") return combCount(args[0], args[1], true);
      if (ast.f === "mix") {
        const den = args[2];
        if (den === 0) return NaN;
        return args[0] + args[1] / den;
      }
      if (ast.f === "min") {
        const xs = statsList(args);
        return xs ? Math.min(...xs) : NaN;
      }
      if (ast.f === "max") {
        const xs = statsList(args);
        return xs ? Math.max(...xs) : NaN;
      }
      if (ast.f === "mean") {
        const xs = statsList(args);
        return xs ? meanOf(xs) : NaN;
      }
      if (ast.f === "median") {
        const xs = statsList(args);
        return xs ? medianOf(xs) : NaN;
      }
      if (ast.f === "stdev") {
        const xs = statsList(args);
        return xs ? stdevOf(xs, true) : NaN;
      }
      if (ast.f === "stdevp") {
        const xs = statsList(args);
        return xs ? stdevOf(xs, false) : NaN;
      }
      return NaN;
    }
    default:
      return NaN;
  }
}

export function astEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function formatNumber(n, locale = "da", digits = 6) {
  if (!Number.isFinite(n)) return "–";
  const spec = localeSpec(locale);
  let s = String(Number(n.toPrecision(digits)));
  if (spec.decimal === ",") s = s.replace(".", ",");
  return s;
}

export function canonicalAst(ast) {
  return cloneAst(ast);
}

export function compileAst(src, locale = "da") {
  const parsed = parseExpression(src, locale);
  if (!parsed.ok) return parsed;
  return {
    ok: true,
    ast: parsed.ast,
    symbols: freeSymbols(parsed.ast),
    evaluate(env) {
      return evalAst(parsed.ast, env);
    },
  };
}
