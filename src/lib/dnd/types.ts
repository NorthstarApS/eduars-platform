export type Point = { x: number; y: number };
export type Size = { w: number; h: number };
export type Rect = { id?: string; x: number; y: number; w: number; h: number };
export type ResizeEdge = "se" | "e" | "s" | "sw" | "ne" | "nw" | "w" | "n";
export type SnapGuide = {
  axis: "x" | "y";
  position: number;
  start: number;
  end: number;
  kind: "edge" | "center" | "grid";
};
export type SnapOptions = {
  grid?: number;
  threshold?: number;
  snapToGrid?: boolean;
  snapToPeers?: boolean;
  snapToBoundsCenter?: boolean;
  padding?: number;
};
export type SnapMoveResult = { x: number; y: number; guides: SnapGuide[] };
export type SnapResizeResult = { x: number; y: number; w: number; h: number; guides: SnapGuide[] };
export type DragPayload<T = unknown> = {
  id: string;
  type: string;
  sourceContainerId?: string;
  label?: string;
  data: T;
};
export type DropTargetMeta<T = unknown> = {
  id: string;
  containerId: string;
  accepts: readonly string[];
  disabled?: boolean;
  data?: T;
};
export type DropEvent<TDrag = unknown, TDrop = unknown> = {
  item: DragPayload<TDrag>;
  target: DropTargetMeta<TDrop> | null;
  clientPoint: Point;
  source: "pointer" | "keyboard";
};
export type HistoryState<T> = {
  past: T[];
  present: T;
  future: T[];
  maxDepth: number;
};
