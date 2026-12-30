import { NUMIO_APP_PATH } from "../site";

export const NUMIO_INSTANCE_RE = /^[A-Za-z0-9:_-]{1,120}$/;

export type NumioMathDoc = {
  schemaVersion: number;
  id: string;
  objects: unknown[];
  revision: number;
  instanceId?: string;
};

export type ParsedNumioDoc = {
  json: string;
  revision: number;
  instanceId: string | null;
  objectCount: number;
  mathCount: number;
  empty: boolean;
};

export type NumioStoredRecord = {
  json?: string;
  revision?: number;
  updatedAt?: number;
  numioDoc?: string;
  numioRev?: number;
  numioConflictDoc?: string;
  numioConflictRev?: number;
};

export type SaveDecision =
  | { action: "save"; doc: ParsedNumioDoc }
  | { action: "skip" }
  | { action: "conflict"; stored: ParsedNumioDoc; live: ParsedNumioDoc };

export type OpenDecision =
  | { action: "open"; doc: ParsedNumioDoc }
  | { action: "keep-live" }
  | { action: "empty" }
  | { action: "conflict"; stored: ParsedNumioDoc; live: ParsedNumioDoc };

export function sanitizeInstanceId(id: string | null | undefined): string | null {
  if (!id || !NUMIO_INSTANCE_RE.test(id)) return null;
  return id;
}

export function overlayInstanceId(boardId: string, pageId: string): string {
  return `overlay:${boardId}:${pageId}`;
}

export function widgetInstanceId(widgetId: string): string {
  return `widget:${widgetId}`;
}

export function numioEmbedSrc(instanceId: string): string {
  const id = sanitizeInstanceId(instanceId);
  if (!id) return NUMIO_APP_PATH;
  const encoded = encodeURIComponent(id);
  return `${NUMIO_APP_PATH}?mtInstance=${encoded}&eduarsInstance=${encoded}`;
}

export function isSameOriginWindow(win: Window | null | undefined, expectedOrigin = window.location.origin): boolean {
  if (!win) return false;
  try {
    return win.location.origin === expectedOrigin;
  } catch {
    return false;
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function parseMathDoc(value: unknown): NumioMathDoc | null {
  const raw = asRecord(value);
  if (!raw) return null;
  if (raw.schemaVersion !== 1) return null;
  if (typeof raw.id !== "string" || !raw.id) return null;
  if (!Array.isArray(raw.objects)) return null;
  if (typeof raw.revision !== "number" || !Number.isFinite(raw.revision) || raw.revision < 0) return null;
  if (raw.instanceId != null && typeof raw.instanceId !== "string") return null;
  return {
    schemaVersion: 1,
    id: raw.id,
    objects: raw.objects,
    revision: raw.revision,
    instanceId: typeof raw.instanceId === "string" ? raw.instanceId : undefined,
  };
}

export function parseNumioDoc(json: string, expectedInstance?: string | null): ParsedNumioDoc | null {
  if (typeof json !== "string" || !json || json.length > 12_000_000) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  const doc = asRecord(raw);
  if (!doc || !Array.isArray(doc.objs)) return null;
  const math = doc.mathDoc == null ? null : parseMathDoc(doc.mathDoc);
  if (doc.mathDoc != null && !math) return null;
  const instanceId = math?.instanceId ?? null;
  const expected = sanitizeInstanceId(expectedInstance ?? null);
  if (expected && instanceId && instanceId !== expected) return null;
  const mathCount = math?.objects.length ?? 0;
  const objectCount = doc.objs.length;
  return {
    json,
    revision: math?.revision ?? 0,
    instanceId,
    objectCount,
    mathCount,
    empty: objectCount === 0 && mathCount === 0,
  };
}

export function parseTafelJson(json: string): { objs: unknown[] } | null {
  try {
    const parsed = JSON.parse(json) as { objs?: unknown };
    if (!parsed || !Array.isArray(parsed.objs)) return null;
    return { objs: parsed.objs };
  } catch {
    return null;
  }
}

export function storedRevision(record: NumioStoredRecord | null | undefined): number {
  if (!record) return 0;
  if (typeof record.numioRev === "number" && Number.isFinite(record.numioRev)) return record.numioRev;
  if (typeof record.revision === "number" && Number.isFinite(record.revision)) return record.revision;
  const json = record.numioDoc ?? record.json;
  if (typeof json === "string") return parseNumioDoc(json)?.revision ?? 0;
  return 0;
}

export function decideSave(
  stored: NumioStoredRecord | null | undefined,
  live: ParsedNumioDoc,
): SaveDecision {
  const storedJson = stored?.numioDoc ?? stored?.json;
  const storedDoc = storedJson ? parseNumioDoc(storedJson) : null;
  if (!storedDoc) return { action: "save", doc: live };
  const storedRev = storedRevision(stored);
  if (live.revision < storedRev) return { action: "conflict", stored: storedDoc, live };
  if (live.revision === storedRev && live.json === storedDoc.json) return { action: "skip" };
  return { action: "save", doc: live };
}

export function decideOpen(stored: NumioStoredRecord | null | undefined, live: ParsedNumioDoc | null): OpenDecision {
  const storedJson = stored?.numioDoc ?? stored?.json;
  const storedDoc = storedJson ? parseNumioDoc(storedJson) : null;
  if (!storedDoc && (!live || live.empty)) return { action: "empty" };
  if (!storedDoc) return { action: "keep-live" };
  if (!live || live.empty) return { action: "open", doc: storedDoc };
  const storedRev = storedRevision(stored);
  if (live.revision > storedRev) return { action: "keep-live" };
  if (storedRev > live.revision) return { action: "open", doc: storedDoc };
  return { action: "keep-live" };
}

function asStored(raw: Record<string, unknown> | null): NumioStoredRecord {
  if (!raw) return {};
  const json = typeof raw.numioDoc === "string" ? raw.numioDoc : typeof raw.json === "string" ? raw.json : undefined;
  const revision =
    typeof raw.numioRev === "number" && Number.isFinite(raw.numioRev)
      ? raw.numioRev
      : typeof raw.revision === "number" && Number.isFinite(raw.revision)
        ? raw.revision
        : undefined;
  return {
    json,
    revision,
    updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : undefined,
    numioDoc: json,
    numioRev: revision,
    numioConflictDoc: typeof raw.numioConflictDoc === "string" ? raw.numioConflictDoc : undefined,
    numioConflictRev: typeof raw.numioConflictRev === "number" ? raw.numioConflictRev : undefined,
  };
}

export function readNumioRecord(store: Record<string, unknown> | undefined, instanceId: string): NumioStoredRecord {
  return asStored(asRecord(store?.[instanceId]));
}

export function writeNumioRecord(
  store: Record<string, unknown> | undefined,
  instanceId: string,
  next: NumioStoredRecord,
): Record<string, unknown> {
  const json = next.numioDoc ?? next.json ?? "";
  const revision = next.numioRev ?? next.revision ?? 0;
  return {
    ...(store ?? {}),
    [instanceId]: {
      json,
      revision,
      updatedAt: next.updatedAt ?? Date.now(),
      numioDoc: json,
      numioRev: revision,
      ...(next.numioConflictDoc ? { numioConflictDoc: next.numioConflictDoc, numioConflictRev: next.numioConflictRev ?? 0 } : {}),
    },
  };
}

export function readOverlayRecord(numio: Record<string, unknown> | undefined, instanceId: string): NumioStoredRecord {
  const direct = readNumioRecord(numio, instanceId);
  if (direct.numioDoc || direct.json) return direct;
  const docs = asRecord(numio?.overlayDocs);
  return asStored(docs ? asRecord(docs[instanceId]) : null);
}

export function writeOverlayRecord(
  numio: Record<string, unknown> | undefined,
  instanceId: string,
  next: NumioStoredRecord,
): Record<string, unknown> {
  return writeNumioRecord(numio, instanceId, next);
}

type NumioApi = {
  getState?: () => string;
  open?: (json: string) => boolean;
  isEmpty?: () => boolean;
};

export function readNumioApi(win: Window | null | undefined): NumioApi | null {
  if (!isSameOriginWindow(win)) return null;
  const api = (win as Window & { MT?: NumioApi }).MT;
  if (!api || typeof api.getState !== "function" || typeof api.open !== "function") return null;
  return api;
}
