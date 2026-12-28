function findBuffer(view: Uint8Array, start: number, sig: number[]): number {
  outer: for (let i = start; i < view.length - sig.length; i++) {
    for (let j = 0; j < sig.length; j++) if (view[i + j] !== sig[j]) continue outer;
    return i;
  }
  return -1;
}

function u16(view: Uint8Array, offset: number) {
  return view[offset] | (view[offset + 1] << 8);
}
function u32(view: Uint8Array, offset: number) {
  return view[offset] | (view[offset + 1] << 8) | (view[offset + 2] << 16) | (view[offset + 3] << 24);
}

/** Minimal ZIP reader for word/document.xml. No external unzip dependency. */
export async function unzipDocx(buffer: ArrayBuffer): Promise<string> {
  const view = new Uint8Array(buffer);
  const eocd = findBuffer(view, Math.max(0, view.length - 65557), [0x50, 0x4b, 0x05, 0x06]);
  if (eocd < 0) throw new Error("docx-not-zip");
  const entries = u16(view, eocd + 10);
  const cdOffset = u32(view, eocd + 16);
  let p = cdOffset;
  let xml = "";
  for (let i = 0; i < entries; i++) {
    if (u32(view, p) !== 0x02014b50) throw new Error("docx-cd");
    const method = u16(view, p + 10);
    const compSize = u32(view, p + 20);
    const nameLen = u16(view, p + 28);
    const extraLen = u16(view, p + 30);
    const commentLen = u16(view, p + 32);
    const localOff = u32(view, p + 42);
    const name = new TextDecoder().decode(view.slice(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (name !== "word/document.xml") continue;
    const local = localOff;
    if (u32(view, local) !== 0x04034b50) throw new Error("docx-local");
    const locName = u16(view, local + 26);
    const locExtra = u16(view, local + 28);
    const dataStart = local + 30 + locName + locExtra;
    const data = view.slice(dataStart, dataStart + compSize);
    let bytes: Uint8Array;
    if (method === 0) bytes = data;
    else if (method === 8) bytes = await inflate(data);
    else throw new Error("docx-method");
    xml = new TextDecoder("utf-8").decode(bytes);
    break;
  }
  if (!xml) throw new Error("docx-missing-document");
  return xmlToText(xml);
}

function xmlToText(xml: string): string {
  const texts: string[] = [];
  const re = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    texts.push(decodeXml(m[1]));
  }
  return texts.join("");
}

function decodeXml(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const { inflateRaw } = await import("./inflate");
  return inflateRaw(data);
}
