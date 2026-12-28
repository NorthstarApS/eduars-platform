import type { BoardWidget } from "./storage";

export function widgetsOverlap(a: Pick<BoardWidget, "x" | "y" | "w" | "h">, b: Pick<BoardWidget, "x" | "y" | "w" | "h">, gap = 16) {
  return !(a.x + a.w + gap <= b.x || b.x + b.w + gap <= a.x || a.y + a.h + gap <= b.y || b.y + b.h + gap <= a.y);
}

export function canvasFor(
  existing: Array<Pick<BoardWidget, "x" | "y" | "w" | "h">>,
  size?: { w: number; h: number },
  viewport?: { w: number; h: number },
) {
  const width = Math.max(
    1280,
    viewport?.w ?? 0,
    size?.w ? size.w + 48 : 0,
    ...existing.map((widget) => widget.x + widget.w + 24),
  );
  const height = Math.max(
    720,
    viewport?.h ?? 0,
    size?.h ? size.h + 48 : 0,
    ...existing.map((widget) => widget.y + widget.h + 24),
  );
  return { w: width, h: height };
}

export function placeWidget(
  existing: Array<Pick<BoardWidget, "x" | "y" | "w" | "h">>,
  size: { w: number; h: number },
  canvas = canvasFor(existing, size),
) {
  const gap = 16;
  const searchH = Math.max(canvas.h, 2400);
  const maxX = Math.max(24, canvas.w - size.w - 8);
  for (let y = 24; y <= searchH - size.h; y += 16) {
    for (let x = 24; x <= maxX; x += 16) {
      const candidate = { x, y, w: size.w, h: size.h };
      if (!existing.some((widget) => widgetsOverlap(candidate, widget, gap))) return { x, y };
    }
  }
  const floor = existing.reduce((max, widget) => Math.max(max, widget.y + widget.h), 24);
  return { x: 24, y: floor + gap };
}

export function clampWidget(
  widget: Pick<BoardWidget, "x" | "y" | "w" | "h">,
  canvas: { w: number; h: number },
) {
  const w = Math.min(Math.max(120, widget.w), Math.max(120, canvas.w));
  const h = Math.min(Math.max(80, widget.h), Math.max(80, canvas.h));
  const x = Math.min(Math.max(0, widget.x), Math.max(0, canvas.w - w));
  const y = Math.min(Math.max(0, widget.y), Math.max(0, canvas.h - h));
  return { x, y, w, h };
}

export function reflowWidgets(widgets: BoardWidget[]): BoardWidget[] {
  const placed: BoardWidget[] = [];
  for (const widget of widgets) {
    if (!placed.some((other) => widgetsOverlap(widget, other))) {
      placed.push(widget);
      continue;
    }
    const next = placeWidget(placed, { w: widget.w, h: widget.h });
    placed.push({ ...widget, ...next });
  }
  return placed;
}
