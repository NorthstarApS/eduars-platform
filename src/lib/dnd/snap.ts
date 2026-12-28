import type { Point, Rect, ResizeEdge, Size, SnapGuide, SnapMoveResult, SnapOptions, SnapResizeResult } from "./types";

const DEFAULT_GRID = 16;
const DEFAULT_THRESHOLD = 8;

export function snapToGrid(value: number, grid = DEFAULT_GRID): number {
  if (grid <= 1) return Math.round(value);
  return Math.round(value / grid) * grid;
}

export function scaleDelta(dx: number, dy: number, scale: number): Point {
  const safeScale = scale > 0.05 ? scale : 1;
  return { x: dx / safeScale, y: dy / safeScale };
}

export function screenToCanvasPoint(
  clientX: number,
  clientY: number,
  canvasRect: { left: number; top: number; width: number },
  logicalWidth: number,
  explicitScale?: number,
): Point {
  const scale = explicitScale && explicitScale > 0.05
    ? explicitScale
    : logicalWidth > 0 && canvasRect.width > 0
      ? canvasRect.width / logicalWidth
      : 1;
  return {
    x: (clientX - canvasRect.left) / scale,
    y: (clientY - canvasRect.top) / scale,
  };
}

export function computeMoveSnap(
  moving: Rect,
  peers: readonly Rect[],
  bounds: Size,
  options: SnapOptions = {},
): SnapMoveResult {
  const grid = options.grid ?? DEFAULT_GRID;
  const threshold = options.threshold ?? DEFAULT_THRESHOLD;
  const useGrid = options.snapToGrid ?? true;
  const usePeers = options.snapToPeers ?? true;
  const useCenter = options.snapToBoundsCenter ?? true;
  const pad = options.padding ?? 0;

  const maxX = Math.max(pad, bounds.w - moving.w - pad);
  const maxY = Math.max(pad, bounds.h - moving.h - pad);

  let x = Math.min(Math.max(pad, moving.x), maxX);
  let y = Math.min(Math.max(pad, moving.y), maxY);
  const guides: SnapGuide[] = [];

  if (usePeers) {
    let bestDx = threshold + 1;
    let bestX = x;
    let bestXGuide: SnapGuide | null = null;

    const candidateXTargets: Array<{ target: number; start: number; end: number; kind: "edge" | "center" }> = [];
    for (const peer of peers) {
      if (moving.id && peer.id === moving.id) continue;
      const minSpan = Math.min(y, peer.y);
      const maxSpan = Math.max(y + moving.h, peer.y + peer.h);
      candidateXTargets.push({ target: peer.x, start: minSpan, end: maxSpan, kind: "edge" });
      candidateXTargets.push({ target: peer.x + peer.w, start: minSpan, end: maxSpan, kind: "edge" });
      candidateXTargets.push({ target: peer.x + peer.w / 2, start: minSpan, end: maxSpan, kind: "center" });
    }
    if (useCenter && bounds.w > 0) {
      candidateXTargets.push({ target: bounds.w / 2, start: 0, end: bounds.h, kind: "center" });
    }

    const movingXAnchors = [
      { offset: 0, kind: "edge" as const },
      { offset: moving.w / 2, kind: "center" as const },
      { offset: moving.w, kind: "edge" as const },
    ];

    for (const cand of candidateXTargets) {
      for (const anchor of movingXAnchors) {
        const dist = Math.abs(x + anchor.offset - cand.target);
        if (dist <= threshold && dist < bestDx) {
          const snapped = cand.target - anchor.offset;
          if (snapped >= pad && snapped <= maxX) {
            bestDx = dist;
            bestX = snapped;
            bestXGuide = {
              axis: "x",
              position: Math.round(cand.target),
              start: Math.round(cand.start),
              end: Math.round(cand.end),
              kind: anchor.kind === "center" && cand.kind === "center" ? "center" : "edge",
            };
          }
        }
      }
    }

    if (bestXGuide) {
      x = Math.round(bestX);
      guides.push(bestXGuide);
    } else if (useGrid) {
      x = Math.min(Math.max(pad, snapToGrid(x, grid)), maxX);
    }

    let bestDy = threshold + 1;
    let bestY = y;
    let bestYGuide: SnapGuide | null = null;

    const candidateYTargets: Array<{ target: number; start: number; end: number; kind: "edge" | "center" }> = [];
    for (const peer of peers) {
      if (moving.id && peer.id === moving.id) continue;
      const minSpan = Math.min(x, peer.x);
      const maxSpan = Math.max(x + moving.w, peer.x + peer.w);
      candidateYTargets.push({ target: peer.y, start: minSpan, end: maxSpan, kind: "edge" });
      candidateYTargets.push({ target: peer.y + peer.h, start: minSpan, end: maxSpan, kind: "edge" });
      candidateYTargets.push({ target: peer.y + peer.h / 2, start: minSpan, end: maxSpan, kind: "center" });
    }
    if (useCenter && bounds.h > 0) {
      candidateYTargets.push({ target: bounds.h / 2, start: 0, end: bounds.w, kind: "center" });
    }

    const movingYAnchors = [
      { offset: 0, kind: "edge" as const },
      { offset: moving.h / 2, kind: "center" as const },
      { offset: moving.h, kind: "edge" as const },
    ];

    for (const cand of candidateYTargets) {
      for (const anchor of movingYAnchors) {
        const dist = Math.abs(y + anchor.offset - cand.target);
        if (dist <= threshold && dist < bestDy) {
          const snapped = cand.target - anchor.offset;
          if (snapped >= pad && snapped <= maxY) {
            bestDy = dist;
            bestY = snapped;
            bestYGuide = {
              axis: "y",
              position: Math.round(cand.target),
              start: Math.round(cand.start),
              end: Math.round(cand.end),
              kind: anchor.kind === "center" && cand.kind === "center" ? "center" : "edge",
            };
          }
        }
      }
    }

    if (bestYGuide) {
      y = Math.round(bestY);
      guides.push(bestYGuide);
    } else if (useGrid) {
      y = Math.min(Math.max(pad, snapToGrid(y, grid)), maxY);
    }
  } else if (useGrid) {
    x = Math.min(Math.max(pad, snapToGrid(x, grid)), maxX);
    y = Math.min(Math.max(pad, snapToGrid(y, grid)), maxY);
  }

  return { x: Math.round(x), y: Math.round(y), guides };
}

export function computeResizeSnap(
  rect: Rect,
  edge: ResizeEdge,
  peers: readonly Rect[],
  bounds: Size,
  minSize: Size = { w: 140, h: 90 },
  options: SnapOptions = {},
): SnapResizeResult {
  const grid = options.grid ?? DEFAULT_GRID;
  const threshold = options.threshold ?? DEFAULT_THRESHOLD;
  const useGrid = options.snapToGrid ?? true;
  const usePeers = options.snapToPeers ?? true;

  let { x, y, w, h } = rect;
  const guides: SnapGuide[] = [];

  const resizesEast = edge === "e" || edge === "se" || edge === "ne";
  const resizesSouth = edge === "s" || edge === "se" || edge === "sw";
  const resizesWest = edge === "w" || edge === "sw" || edge === "nw";
  const resizesNorth = edge === "n" || edge === "ne" || edge === "nw";

  if (resizesEast) {
    let right = Math.min(bounds.w, Math.max(x + minSize.w, x + w));
    let matched: SnapGuide | null = null;
    if (usePeers) {
      let best = threshold + 1;
      for (const peer of peers) {
        if (rect.id && peer.id === rect.id) continue;
        for (const target of [peer.x, peer.x + peer.w]) {
          const dist = Math.abs(right - target);
          if (dist <= threshold && dist < best && target - x >= minSize.w && target <= bounds.w) {
            best = dist;
            right = target;
            matched = {
              axis: "x",
              position: Math.round(target),
              start: Math.round(Math.min(y, peer.y)),
              end: Math.round(Math.max(y + h, peer.y + peer.h)),
              kind: "edge",
            };
          }
        }
      }
    }
    if (matched) guides.push(matched);
    else if (useGrid) right = Math.min(bounds.w, Math.max(x + minSize.w, snapToGrid(right, grid)));
    w = right - x;
  }

  if (resizesSouth) {
    let bottom = Math.min(bounds.h, Math.max(y + minSize.h, y + h));
    let matched: SnapGuide | null = null;
    if (usePeers) {
      let best = threshold + 1;
      for (const peer of peers) {
        if (rect.id && peer.id === rect.id) continue;
        for (const target of [peer.y, peer.y + peer.h]) {
          const dist = Math.abs(bottom - target);
          if (dist <= threshold && dist < best && target - y >= minSize.h && target <= bounds.h) {
            best = dist;
            bottom = target;
            matched = {
              axis: "y",
              position: Math.round(target),
              start: Math.round(Math.min(x, peer.x)),
              end: Math.round(Math.max(x + w, peer.x + peer.w)),
              kind: "edge",
            };
          }
        }
      }
    }
    if (matched) guides.push(matched);
    else if (useGrid) bottom = Math.min(bounds.h, Math.max(y + minSize.h, snapToGrid(bottom, grid)));
    h = bottom - y;
  }

  if (resizesWest) {
    const right = x + w;
    let left = Math.max(0, Math.min(right - minSize.w, x));
    if (useGrid) left = Math.max(0, Math.min(right - minSize.w, snapToGrid(left, grid)));
    x = left;
    w = right - left;
  }

  if (resizesNorth) {
    const bottom = y + h;
    let top = Math.max(0, Math.min(bottom - minSize.h, y));
    if (useGrid) top = Math.max(0, Math.min(bottom - minSize.h, snapToGrid(top, grid)));
    y = top;
    h = bottom - top;
  }

  return {
    x: Math.round(x),
    y: Math.round(y),
    w: Math.max(minSize.w, Math.round(w)),
    h: Math.max(minSize.h, Math.round(h)),
    guides,
  };
}
