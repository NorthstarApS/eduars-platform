/** Spreadsheet v1: A1 refs, $ absolute, SUM/MEAN, DAG cycles, CSV. Not Excel. */

import { localeSpec } from "./expr.js";

export const SHEET_COLS = 8;
export const SHEET_ROWS = 12;

const COLS = "ABCDEFGH";

function finite(n) {
  return Number.isFinite(n);
}

export function colIndex(letter) {
  return COLS.indexOf(String(letter || "").toUpperCase());
}

export function addrOf(col, row) {
  if (col < 0 || col >= SHEET_COLS || row < 1 || row > SHEET_ROWS) return null;
  return COLS[col] + String(row);
}

export function parseAddr(addr) {
  const m = String(addr || "")
    .trim()
    .toUpperCase()
    .match(/^\$?([A-H])\$?([1-9][0-9]?)$/);
  if (!m) return null;
  const col = colIndex(m[1]);
  const row = Number(m[2]);
  if (col < 0 || row < 1 || row > SHEET_ROWS) return null;
  return { addr: m[1] + row, col, row };
}

export function parseRefToken(tok) {
  const m = String(tok || "").match(/^(\$)?([A-Ha-h])(\$)?([1-9][0-9]?)$/);
  if (!m) return null;
  const col = colIndex(m[2]);
  const row = Number(m[4]);
  if (col < 0 || row < 1 || row > SHEET_ROWS) return null;
  return { col, row, absCol: !!m[1], absRow: !!m[3], addr: COLS[col] + row };
}

function tokenizeFormula(src, locale = "da") {
  const spec = localeSpec(locale);
  const s = String(src || "").trim();
  const tokens = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === " " || ch === "\t") {
      i += 1;
      continue;
    }
    if ((ch >= "0" && ch <= "9") || (ch === spec.decimal && s[i + 1] >= "0" && s[i + 1] <= "9") || (ch === "." && s[i + 1] >= "0" && s[i + 1] <= "9")) {
      let raw = "";
      let seen = false;
      while (i < s.length) {
        const c = s[i];
        if (c >= "0" && c <= "9") {
          raw += c;
          i += 1;
          continue;
        }
        if (!seen && (c === "." || c === spec.decimal) && s[i + 1] >= "0" && s[i + 1] <= "9") {
          seen = true;
          raw += ".";
          i += 1;
          continue;
        }
        break;
      }
      tokens.push({ t: "num", v: Number(raw) });
      continue;
    }
    if (ch === "$" || (ch >= "A" && ch <= "Z") || (ch >= "a" && ch <= "z")) {
      let name = "";
      while (i < s.length && /[A-Za-z0-9$]/.test(s[i])) {
        name += s[i];
        i += 1;
      }
      const upper = name.toUpperCase();
      if (upper === "SUM" || upper === "MEAN") {
        tokens.push({ t: "fn", v: upper });
        continue;
      }
      const ref = parseRefToken(name);
      if (!ref) return { ok: false, reason: "bad-ref", token: name };
      tokens.push({ t: "ref", v: ref });
      continue;
    }
    if ("+-*/^():".includes(ch)) {
      tokens.push({ t: ch });
      i += 1;
      continue;
    }
    if (ch === spec.argSep || ch === ";" || (ch === "," && spec.decimal !== ",")) {
      tokens.push({ t: "sep" });
      i += 1;
      continue;
    }
    return { ok: false, reason: "unexpected-char", char: ch };
  }
  tokens.push({ t: "eof" });
  return { ok: true, tokens };
}

export function parseFormula(src, locale = "da") {
  const tok = tokenizeFormula(src, locale);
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
  function parseMul() {
    let left = parseUnary();
    if (!left.ok) return left;
    while (cur().t === "*" || cur().t === "/") {
      const op = cur().t;
      p += 1;
      const right = parseUnary();
      if (!right.ok) return right;
      left = { ok: true, ast: { k: op, a: left.ast, b: right.ast } };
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
  function parsePow() {
    const left = parsePrimary();
    if (!left.ok) return left;
    if (cur().t === "^") {
      p += 1;
      const right = parseUnary();
      if (!right.ok) return right;
      return { ok: true, ast: { k: "^", a: left.ast, b: right.ast } };
    }
    return left;
  }
  function parsePrimary() {
    if (cur().t === "num") {
      const v = cur().v;
      p += 1;
      return { ok: true, ast: { k: "n", v } };
    }
    if (cur().t === "ref") {
      const v = cur().v;
      p += 1;
      return { ok: true, ast: { k: "ref", ...v } };
    }
    if (cur().t === "fn") {
      const name = cur().v;
      p += 1;
      if (!eat("(")) return { ok: false, reason: "missing-paren" };
      if (cur().t !== "ref") return { ok: false, reason: "expected-range" };
      const from = cur().v;
      p += 1;
      if (!eat(":")) return { ok: false, reason: "expected-range" };
      if (cur().t !== "ref") return { ok: false, reason: "expected-range" };
      const to = cur().v;
      p += 1;
      if (!eat(")")) return { ok: false, reason: "missing-paren" };
      return { ok: true, ast: { k: "range", f: name, from, to } };
    }
    if (cur().t === "(") {
      p += 1;
      const inner = parseAdd();
      if (!inner.ok) return inner;
      if (!eat(")")) return { ok: false, reason: "missing-paren" };
      return inner;
    }
    return { ok: false, reason: "expected-primary" };
  }

  const parsed = parseAdd();
  if (!parsed.ok) return parsed;
  if (cur().t !== "eof") return { ok: false, reason: "trailing" };
  return { ok: true, ast: parsed.ast };
}

export function formulaRefs(ast, out = []) {
  if (!ast) return out;
  if (ast.k === "ref") out.push(ast);
  if (ast.k === "range") {
    const c0 = Math.min(ast.from.col, ast.to.col);
    const c1 = Math.max(ast.from.col, ast.to.col);
    const r0 = Math.min(ast.from.row, ast.to.row);
    const r1 = Math.max(ast.from.row, ast.to.row);
    for (let c = c0; c <= c1; c++) {
      for (let r = r0; r <= r1; r++) out.push({ col: c, row: r, addr: addrOf(c, r), absCol: ast.from.absCol, absRow: ast.from.absRow });
    }
  }
  if (ast.a) formulaRefs(ast.a, out);
  if (ast.b) formulaRefs(ast.b, out);
  return out;
}

function looksLikeFormula(raw) {
  const s = String(raw || "").trim();
  if (!s) return false;
  if (s.startsWith("=")) return true;
  return /[A-Ha-h]\$?[1-9]/.test(s) || /^(SUM|MEAN)\s*\(/i.test(s);
}

export function classifyCellRaw(raw, locale = "da") {
  const s = String(raw == null ? "" : raw).trim();
  if (!s) return { ok: true, kind: "empty", value: null };
  if (looksLikeFormula(s)) {
    const body = s.startsWith("=") ? s.slice(1) : s;
    const parsed = parseFormula(body, locale);
    if (!parsed.ok) return parsed;
    return { ok: true, kind: "formula", ast: parsed.ast, refs: formulaRefs(parsed.ast), source: s.startsWith("=") ? s : "=" + s };
  }
  const spec = localeSpec(locale);
  const norm = spec.decimal === "," ? s.replace(",", ".") : s;
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(norm)) {
    const v = Number(norm);
    if (!finite(v)) return { ok: false, reason: "invalid-cell" };
    return { ok: true, kind: "number", value: v };
  }
  return { ok: true, kind: "text", value: s };
}

export function evalFormula(ast, getValue) {
  if (!ast) return NaN;
  switch (ast.k) {
    case "n":
      return ast.v;
    case "ref": {
      const v = getValue(ast.addr);
      return finite(v) ? v : 0;
    }
    case "neg":
      return -evalFormula(ast.a, getValue);
    case "+":
      return evalFormula(ast.a, getValue) + evalFormula(ast.b, getValue);
    case "-":
      return evalFormula(ast.a, getValue) - evalFormula(ast.b, getValue);
    case "*":
      return evalFormula(ast.a, getValue) * evalFormula(ast.b, getValue);
    case "/": {
      const d = evalFormula(ast.b, getValue);
      if (d === 0) return NaN;
      return evalFormula(ast.a, getValue) / d;
    }
    case "^": {
      const v = evalFormula(ast.a, getValue) ** evalFormula(ast.b, getValue);
      return finite(v) ? v : NaN;
    }
    case "range": {
      const refs = formulaRefs(ast);
      const nums = refs.map((r) => getValue(r.addr)).filter(finite);
      if (!nums.length) return ast.f === "SUM" ? 0 : NaN;
      const sum = nums.reduce((a, b) => a + b, 0);
      return ast.f === "SUM" ? sum : sum / nums.length;
    }
    default:
      return NaN;
  }
}

export function shiftFormula(raw, dCol, dRow, locale = "da") {
  const s = String(raw || "");
  const prefix = s.trim().startsWith("=") || looksLikeFormula(s) ? (s.trim().startsWith("=") ? "" : "=") : null;
  if (prefix == null && !looksLikeFormula(s)) return s;
  const body = s.trim().startsWith("=") ? s.trim().slice(1) : s.trim();
  const replaced = body.replace(/\$?[A-Ha-h]\$?[1-9][0-9]?/g, (tok) => {
    const ref = parseRefToken(tok);
    if (!ref) return tok;
    const col = ref.absCol ? ref.col : ref.col + dCol;
    const row = ref.absRow ? ref.row : ref.row + dRow;
    const addr = addrOf(col, row);
    if (!addr) return tok;
    return (ref.absCol ? "$" : "") + COLS[col] + (ref.absRow ? "$" : "") + String(row);
  });
  return "=" + replaced;
}

export function emptySheet() {
  return { cols: SHEET_COLS, rows: SHEET_ROWS, cells: {} };
}

export function sheetDeps(cells, locale = "da") {
  const deps = new Map();
  for (const [addr, cell] of Object.entries(cells || {})) {
    const classified = classifyCellRaw(cell && cell.raw, locale);
    const refs = classified.ok && classified.kind === "formula" ? classified.refs.map((r) => r.addr) : [];
    deps.set(addr, refs);
  }
  return deps;
}

export function sheetHasCycle(cells, locale = "da") {
  const deps = sheetDeps(cells, locale);
  const seen = new Set();
  const stack = new Set();
  const visit = (id) => {
    if (stack.has(id)) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    stack.add(id);
    for (const d of deps.get(id) || []) {
      if (visit(d)) return true;
    }
    stack.delete(id);
    return false;
  };
  for (const id of deps.keys()) if (visit(id)) return true;
  return false;
}

export function evalSheet(cells, locale = "da") {
  if (sheetHasCycle(cells, locale)) return { ok: false, reason: "cycle" };
  const values = {};
  const kinds = {};
  const visiting = new Set();
  const getValue = (addr) => {
    if (Object.prototype.hasOwnProperty.call(values, addr)) return values[addr];
    return compute(addr);
  };
  function compute(addr) {
    if (visiting.has(addr)) return NaN;
    visiting.add(addr);
    const raw = cells[addr] && cells[addr].raw;
    const classified = classifyCellRaw(raw, locale);
    let value = null;
    if (!classified.ok) value = NaN;
    else if (classified.kind === "empty" || classified.kind === "text") value = classified.kind === "text" ? classified.value : null;
    else if (classified.kind === "number") value = classified.value;
    else value = evalFormula(classified.ast, getValue);
    values[addr] = value;
    kinds[addr] = classified.ok ? classified.kind : "error";
    visiting.delete(addr);
    return typeof value === "number" ? value : NaN;
  }
  for (const addr of Object.keys(cells || {})) compute(addr);
  return { ok: true, values, kinds };
}

export function rangeValues(cells, fromAddr, toAddr, locale = "da") {
  const a = parseAddr(fromAddr);
  const b = parseAddr(toAddr);
  if (!a || !b) return { ok: false, reason: "bad-ref" };
  const evaluated = evalSheet(cells, locale);
  if (!evaluated.ok) return evaluated;
  const c0 = Math.min(a.col, b.col);
  const c1 = Math.max(a.col, b.col);
  const r0 = Math.min(a.row, b.row);
  const r1 = Math.max(a.row, b.row);
  const grid = [];
  for (let r = r0; r <= r1; r++) {
    const row = [];
    for (let c = c0; c <= c1; c++) {
      const addr = addrOf(c, r);
      row.push({ addr, value: evaluated.values[addr] });
    }
    grid.push(row);
  }
  return { ok: true, grid, values: evaluated.values };
}

export function sheetToCsv(cells, locale = "da") {
  const spec = localeSpec(locale);
  const sep = spec.id === "en" ? "," : ";";
  const evaluated = evalSheet(cells, locale);
  const lines = [];
  for (let r = 1; r <= SHEET_ROWS; r++) {
    const row = [];
    for (let c = 0; c < SHEET_COLS; c++) {
      const addr = addrOf(c, r);
      const raw = cells[addr] && cells[addr].raw;
      if (raw != null && String(raw).trim() !== "") row.push(String(raw));
      else row.push("");
    }
    lines.push(row.join(sep));
  }
  return { ok: evaluated.ok, csv: lines.join("\n"), reason: evaluated.reason };
}

export function parseSheetCsv(text, locale = "da") {
  const spec = localeSpec(locale);
  const sep = spec.id === "en" ? "," : ";";
  const lines = String(text || "")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/);
  if (!lines.length || (lines.length === 1 && !lines[0].trim())) return { ok: false, reason: "empty" };
  const cells = {};
  for (let r = 0; r < Math.min(lines.length, SHEET_ROWS); r++) {
    if (!lines[r].trim() && r === lines.length - 1) continue;
    const parts = lines[r].split(sep);
    if (parts.length > SHEET_COLS) return { ok: false, reason: "csv-columns", line: r + 1 };
    for (let c = 0; c < parts.length; c++) {
      const raw = parts[c].trim();
      if (!raw) continue;
      const classified = classifyCellRaw(raw, locale);
      if (!classified.ok) return { ok: false, reason: classified.reason || "invalid-cell", line: r + 1, cell: raw };
      cells[addrOf(c, r + 1)] = { raw: classified.kind === "formula" ? classified.source : raw };
    }
  }
  if (sheetHasCycle(cells, locale)) return { ok: false, reason: "cycle" };
  return { ok: true, cells };
}

export function copyRange(cells, fromAddr, toAddr, destAddr, locale = "da") {
  const from = parseAddr(fromAddr);
  const to = parseAddr(toAddr);
  const dest = parseAddr(destAddr);
  if (!from || !to || !dest) return { ok: false, reason: "bad-ref" };
  const c0 = Math.min(from.col, to.col);
  const r0 = Math.min(from.row, to.row);
  const width = Math.abs(to.col - from.col);
  const height = Math.abs(to.row - from.row);
  const next = { ...cells };
  for (let dc = 0; dc <= width; dc++) {
    for (let dr = 0; dr <= height; dr++) {
      const src = addrOf(c0 + dc, r0 + dr);
      const dstCol = dest.col + dc;
      const dstRow = dest.row + dr;
      const dst = addrOf(dstCol, dstRow);
      if (!dst) return { ok: false, reason: "out-of-range" };
      const raw = cells[src] && cells[src].raw;
      if (raw == null || raw === "") {
        delete next[dst];
        continue;
      }
      const classified = classifyCellRaw(raw, locale);
      if (classified.ok && classified.kind === "formula") {
        next[dst] = { raw: shiftFormula(classified.source, dstCol - (c0 + dc), dstRow - (r0 + dr), locale) };
      } else next[dst] = { raw };
    }
  }
  if (sheetHasCycle(next, locale)) return { ok: false, reason: "cycle" };
  return { ok: true, cells: next };
}
