import { NUMIO_APP_PATH } from "../site";

export const NUMIO_INSTANCE_RE = /^[A-Za-z0-9:_-]{1,120}$/;

export type NumioStoredRecord = {
  json?: string;
  revision?: number;
  updatedAt?: number;
};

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
  return `${NUMIO_APP_PATH}?eduarsInstance=${encodeURIComponent(id)}`;
}

export function isSameOriginWindow(win: Window | null | undefined, expectedOrigin = window.location.origin): boolean {
  if (!win) return false;
  try {
    return win.location.origin === expectedOrigin;
  } catch {
    return false;
  }
}

export function readNumioRecord(store: Record<string, unknown> | undefined, instanceId: string): NumioStoredRecord {
  const raw = store?.[instanceId];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const rec = raw as Record<string, unknown>;
  return {
    json: typeof rec.json === "string" ? rec.json : undefined,
    revision: typeof rec.revision === "number" && Number.isFinite(rec.revision) ? rec.revision : 0,
    updatedAt: typeof rec.updatedAt === "number" ? rec.updatedAt : undefined,
  };
}

export function writeNumioRecord(
  store: Record<string, unknown> | undefined,
  instanceId: string,
  next: NumioStoredRecord,
): Record<string, unknown> {
  return {
    ...(store ?? {}),
    [instanceId]: {
      json: next.json ?? "",
      revision: next.revision ?? 0,
      updatedAt: next.updatedAt ?? Date.now(),
    },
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
