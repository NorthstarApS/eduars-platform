const LETTER = /\p{L}/u;

export type NormalPageRuleId = "da-2400-chars" | "legacy-1300-letters" | "custom";
export type NormalPageUnit = "chars-with-spaces" | "chars-without-spaces" | "letters";

export type NormalPageDoc = {
  id: string;
  title: string;
  text: string;
  createdAt: number;
  updatedAt: number;
  classId: string | null;
};

export type NormalPagesBook = {
  docs: NormalPageDoc[];
  activeId: string | null;
  ruleId: NormalPageRuleId;
  customLength: number;
  customUnit: NormalPageUnit;
  trash: NormalPageDoc[];
};

export type NormalCount = {
  letters: number;
  words: number;
  pages: number;
  pagesRounded: string;
  charsWithSpaces: number;
  charsWithoutSpaces: number;
  unitCount: number;
  unitLength: number;
  ruleId: NormalPageRuleId;
};

export type NormalRule = {
  id: NormalPageRuleId;
  unit: NormalPageUnit;
  length: number;
};

export function resolveRule(ruleId: NormalPageRuleId, customLength = 2400, customUnit: NormalPageUnit = "chars-with-spaces"): NormalRule {
  if (ruleId === "legacy-1300-letters") return { id: ruleId, unit: "letters", length: 1300 };
  if (ruleId === "custom") return { id: ruleId, unit: customUnit, length: Math.max(1, Math.round(customLength) || 2400) };
  return { id: "da-2400-chars", unit: "chars-with-spaces", length: 2400 };
}

function charsOf(text: string) {
  return Array.from(text);
}

function countLetters(text: string) {
  let letters = 0;
  for (const ch of text) {
    if (LETTER.test(ch)) letters += 1;
  }
  return letters;
}

function countWords(text: string) {
  const words = text
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
  return text.trim() ? words : 0;
}

function unitCountFor(text: string, unit: NormalPageUnit) {
  if (unit === "letters") return countLetters(text);
  if (unit === "chars-without-spaces") return charsOf(text).filter((ch) => !/\s/u.test(ch)).length;
  return charsOf(text).length;
}

function roundedPages(unitCount: number, length: number) {
  if (unitCount === 0) return { pages: 0, pagesRounded: "0" };
  const pages = unitCount / length;
  return { pages, pagesRounded: (Math.round(pages * 1000) / 1000).toFixed(3) };
}

/** Counts text with an explicit rule. Default Danish classroom rule is 2400 characters including spaces. */
export function countWithRule(text: string, rule: NormalRule): NormalCount {
  const letters = countLetters(text);
  const charsWithSpaces = charsOf(text).length;
  const charsWithoutSpaces = charsOf(text).filter((ch) => !/\s/u.test(ch)).length;
  const unitCount = unitCountFor(text, rule.unit);
  const { pages, pagesRounded } = roundedPages(unitCount, rule.length);
  return {
    letters,
    words: countWords(text),
    pages,
    pagesRounded,
    charsWithSpaces,
    charsWithoutSpaces,
    unitCount,
    unitLength: rule.length,
    ruleId: rule.id,
  };
}

/** Legacy helper: 1 normalside = 1300 letters. Digits, punctuation, spaces and emoji do not count. */
export function countNormalPages(text: string): NormalCount {
  return countWithRule(text, resolveRule("legacy-1300-letters"));
}

export function mergeCounts(parts: NormalCount[], rule: NormalRule = resolveRule("legacy-1300-letters")): NormalCount {
  const letters = parts.reduce((s, p) => s + p.letters, 0);
  const words = parts.reduce((s, p) => s + p.words, 0);
  const charsWithSpaces = parts.reduce((s, p) => s + (p.charsWithSpaces ?? 0), 0);
  const charsWithoutSpaces = parts.reduce((s, p) => s + (p.charsWithoutSpaces ?? 0), 0);
  const unitCount = parts.reduce((s, p) => s + (p.unitCount ?? p.letters), 0);
  const { pages, pagesRounded } = roundedPages(unitCount, rule.length);
  return {
    letters,
    words,
    pages,
    pagesRounded,
    charsWithSpaces,
    charsWithoutSpaces,
    unitCount,
    unitLength: rule.length,
    ruleId: rule.id,
  };
}

export function activeNormalDoc(book: NormalPagesBook): NormalPageDoc | null {
  return book.docs.find((doc) => doc.id === book.activeId) ?? book.docs[0] ?? null;
}

export async function extractDocxText(buffer: ArrayBuffer): Promise<string> {
  const { unzipDocx } = await import("./docx");
  return unzipDocx(buffer);
}

export async function extractPdfText(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  const latin = new TextDecoder("latin1").decode(bytes);
  const chunks: string[] = [];
  chunks.push(...extractFromPdfSource(latin));
  const { inflateZlib } = await import("./inflate");
  const needle = "stream";
  let search = 0;
  while (search < bytes.length) {
    const idx = indexOfBytes(bytes, needle, search);
    if (idx < 0) break;
    if (idx >= 3 && bytes[idx - 3] === 101 && bytes[idx - 2] === 110 && bytes[idx - 1] === 100) {
      search = idx + needle.length;
      continue;
    }
    let dataStart = idx + needle.length;
    if (bytes[dataStart] === 13) dataStart++;
    if (bytes[dataStart] === 10) dataStart++;
    const header = new TextDecoder("latin1").decode(bytes.subarray(Math.max(0, idx - 512), idx));
    const lengthMatch = header.match(/\/Length\s+(\d+)/);
    const declared = lengthMatch ? Number(lengthMatch[1]) : 0;
    const end = indexOfBytes(bytes, "endstream", dataStart);
    if (end < 0) break;
    let payload = bytes.subarray(dataStart, declared > 0 ? Math.min(dataStart + declared, end) : end);
    if (payload.length && payload[payload.length - 1] === 10 && declared === 0) {
      payload = payload.subarray(0, payload.length - (payload.length > 1 && payload[payload.length - 2] === 13 ? 2 : 1));
    }
    let inner = payload;
    if (/\/FlateDecode/.test(header)) {
      try {
        inner = await inflateZlib(payload);
      } catch {
        search = end + 9;
        continue;
      }
    }
    chunks.push(...extractFromPdfSource(new TextDecoder("latin1").decode(inner)));
    search = end + 9;
  }
  const text = chunks.join(" ").replace(/\s+/g, " ").trim();
  if (!text) throw new Error("pdf-no-text");
  return text;
}

function indexOfBytes(hay: Uint8Array, needle: string, from: number) {
  const n = new TextEncoder().encode(needle);
  outer: for (let i = from; i <= hay.length - n.length; i++) {
    for (let j = 0; j < n.length; j++) if (hay[i + j] !== n[j]) continue outer;
    return i;
  }
  return -1;
}

function extractFromPdfSource(raw: string): string[] {
  const chunks: string[] = [];
  const tj = /\((?:\\.|[^\\)])*\)\s*Tj/g;
  const tjArr = /\[(.*?)\]\s*TJ/gs;
  let m: RegExpExecArray | null;
  while ((m = tj.exec(raw))) chunks.push(pdfStringLiteral(m[0]));
  while ((m = tjArr.exec(raw))) {
    const inner = m[1];
    const parts = inner.match(/\((?:\\.|[^\\)])*\)/g) ?? [];
    for (const p of parts) chunks.push(pdfStringLiteral(p + " Tj"));
    const hex = inner.match(/<([0-9A-Fa-f]+)>/g) ?? [];
    for (const h of hex) chunks.push(pdfHex(h.slice(1, -1)));
  }
  const hexTj = /<([0-9A-Fa-f]+)>\s*Tj/g;
  while ((m = hexTj.exec(raw))) chunks.push(pdfHex(m[1]));
  return chunks.filter(Boolean);
}

function pdfHex(hex: string): string {
  const clean = hex.replace(/\s+/g, "");
  let out = "";
  for (let i = 0; i < clean.length; i += 2) {
    out += String.fromCharCode(parseInt(clean.slice(i, i + 2).padEnd(2, "0"), 16));
  }
  return out;
}

function pdfStringLiteral(token: string): string {
  const inner = token.slice(token.indexOf("(") + 1, token.lastIndexOf(")"));
  return inner
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\")
    .replace(/\\(\d{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}
