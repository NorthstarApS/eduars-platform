import type { Desk, SeatingState } from "./storage";

export type SeatRule = { a: string; b: string; kind: "together" | "apart" };

export function emptySeating(): SeatingState {
  return { cols: 5, rows: 4, desks: [], lockedDeskIds: [], rules: [], layouts: [], activeLayoutId: null };
}

/** CSS pixel size of `.edu-seating-page .edu-desk-top` at the default 16px root. */
export const SEATING_NAME_CSS_PX = 15.62;
/** Classroom names must stay at least this large after any floor scale-to-fit. */
export const SEATING_MIN_VISUAL_NAME_PX = 12;
/** Viewports at or below this width keep the spatial floor and pan to reach every desk. */
export const SEATING_MOBILE_MAX_PX = 900;

/**
 * Wave 1 professional used a 3-column reflow at 390. That hid the saved spatial
 * classroom. Narrow viewports now keep desk coordinates and pan the floor.
 */
export function seatingUsesMobileReflow(_viewportWidth: number) {
  return false;
}

export function seatingUsesNarrowPan(viewportWidth: number) {
  return viewportWidth > 0 && viewportWidth <= SEATING_MOBILE_MAX_PX;
}

/** Column count that keeps desk names readable on a narrow classroom phone. */
export function seatingMobileColumns(availW: number) {
  if (availW < 340) return 2;
  if (availW < 560) return 3;
  return 4;
}

export function seatingFloorSize(desks: Array<{ x: number; y: number }>): { width: number; height: number } {
  return {
    width: Math.max(360, ...desks.map((desk) => desk.x + 140), 420),
    height: Math.max(320, ...desks.map((desk) => desk.y + 130), 380),
  };
}

/**
 * Scale-to-fit used on commit 3c0fe88. At 390 px this shrinks a 28-desk floor
 * until names are about 6 px. Kept so the regression test can prove the old failure.
 */
export function seatingFloorFitLegacy(availW: number, availH: number, floorW: number, floorH: number): number {
  return Math.min(1, availW / Math.max(1, floorW), availH / Math.max(1, floorH));
}

/** Fit the floor into the viewport without shrinking names below the readable minimum. */
export function seatingFloorFit(input: {
  availW: number;
  availH: number;
  floorW: number;
  floorH: number;
  nameCssPx?: number;
  minVisualPx?: number;
}): number {
  const raw = seatingFloorFitLegacy(input.availW, input.availH, input.floorW, input.floorH);
  const nameCssPx = input.nameCssPx && input.nameCssPx > 0 ? input.nameCssPx : SEATING_NAME_CSS_PX;
  const minVisualPx = input.minVisualPx && input.minVisualPx > 0 ? input.minVisualPx : SEATING_MIN_VISUAL_NAME_PX;
  const minFit = Math.min(1, minVisualPx / nameCssPx);
  if (!Number.isFinite(raw) || raw <= 0) return minFit;
  return Math.max(raw, minFit);
}

export function seatingVisualNamePx(fit: number, nameCssPx = SEATING_NAME_CSS_PX): number {
  return fit * nameCssPx;
}

/** Fit a classroom grid to the student count, with at least 28 seats for a full class. */
export function gridSizeForCount(count: number): { cols: number; rows: number } {
  const n = Math.max(1, Math.round(count) || 1);
  const cols = Math.min(8, Math.max(4, Math.ceil(Math.sqrt(n * 1.35))));
  const rows = Math.max(1, Math.ceil(n / cols));
  return { cols, rows };
}

export function normalizeSeating(input: SeatingState | undefined): SeatingState {
  return {
    cols: input?.cols ?? 5,
    rows: input?.rows ?? 4,
    desks: input?.desks ?? [],
    lockedDeskIds: input?.lockedDeskIds ?? [],
    rules: input?.rules ?? [],
    layouts: input?.layouts ?? [],
    activeLayoutId: input?.activeLayoutId ?? null,
  };
}

export function toggleDeskLock(state: SeatingState, deskId: string): SeatingState {
  const locked = new Set(state.lockedDeskIds ?? []);
  if (locked.has(deskId)) locked.delete(deskId);
  else locked.add(deskId);
  return { ...state, lockedDeskIds: [...locked] };
}

export function placeOrSwapStudent(
  state: SeatingState,
  studentId: string,
  targetDeskId: string,
): { ok: true; seating: SeatingState; kind: "placed" | "swapped" | "noop" } | { ok: false; reason: "locked" | "missing" } {
  const locked = new Set(state.lockedDeskIds ?? []);
  const targetDesk = state.desks.find((d) => d.id === targetDeskId);
  if (!targetDesk) return { ok: false, reason: "missing" };
  if (locked.has(targetDesk.id)) return { ok: false, reason: "locked" };

  const sourceDesk = state.desks.find((d) => d.studentId === studentId) ?? null;
  if (sourceDesk && sourceDesk.id === targetDesk.id) {
    return { ok: true, seating: state, kind: "noop" };
  }
  if (sourceDesk && locked.has(sourceDesk.id)) {
    return { ok: false, reason: "locked" };
  }

  const displacedStudentId = targetDesk.studentId ?? null;
  const isSwap = Boolean(sourceDesk && displacedStudentId);

  const nextDesks = state.desks.map((d) => {
    if (d.id === targetDesk.id) return { ...d, studentId };
    if (sourceDesk && d.id === sourceDesk.id) return { ...d, studentId: displacedStudentId };
    return d;
  });

  return {
    ok: true,
    seating: { ...state, desks: nextDesks },
    kind: isSwap ? "swapped" : "placed",
  };
}

export function unseatStudent(
  state: SeatingState,
  studentId: string,
): { ok: true; seating: SeatingState } | { ok: false; reason: "locked" | "not_seated" } {
  const locked = new Set(state.lockedDeskIds ?? []);
  const sourceDesk = state.desks.find((d) => d.studentId === studentId);
  if (!sourceDesk) return { ok: false, reason: "not_seated" };
  if (locked.has(sourceDesk.id)) return { ok: false, reason: "locked" };
  return {
    ok: true,
    seating: {
      ...state,
      desks: state.desks.map((d) => (d.id === sourceDesk.id ? { ...d, studentId: null } : d)),
    },
  };
}

function neighbors(desks: Desk[], desk: Desk) {
  return desks.filter((other) => other.id !== desk.id && Math.hypot(other.x - desk.x, other.y - desk.y) < 130);
}

export function evaluateSeating(state: SeatingState): { ok: true } | { ok: false; message: string } {
  const byStudent = new Map(state.desks.filter((d) => d.studentId).map((d) => [d.studentId as string, d]));
  for (const rule of state.rules ?? []) {
    const a = byStudent.get(rule.a);
    const b = byStudent.get(rule.b);
    if (!a || !b) continue;
    const close = neighbors(state.desks, a).some((d) => d.id === b.id);
    if (rule.kind === "together" && !close) {
      return { ok: false, message: "Reglen kræver, at de to elever sidder ved naboborde." };
    }
    if (rule.kind === "apart" && close) {
      return { ok: false, message: "Reglen kræver, at de to elever ikke sidder ved naboborde." };
    }
  }
  return { ok: true };
}

export function assignWithRules(state: SeatingState, studentIds: string[]): { ok: true; desks: Desk[] } | { ok: false; message: string } {
  const locked = new Set(state.lockedDeskIds ?? []);
  const desks = state.desks.map((desk) => (locked.has(desk.id) ? desk : { ...desk, studentId: null }));
  const taken = new Set(desks.map((d) => d.studentId).filter(Boolean) as string[]);
  const remaining = studentIds.filter((id) => !taken.has(id));
  const free = desks.filter((d) => !d.studentId && !locked.has(d.id));
  if (remaining.length > free.length) {
    return { ok: false, message: "Der er ikke borde nok til alle elever." };
  }
  const rules = state.rules ?? [];
  for (let attempt = 0; attempt < 80; attempt++) {
    const order = remaining.slice();
    if (attempt > 0) {
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
    }
    const trial = desks.map((desk) => ({ ...desk }));
    const open = trial.filter((d) => !d.studentId && !locked.has(d.id));
    order.forEach((id, i) => {
      open[i].studentId = id;
    });
    const next = { ...state, desks: trial };
    if (evaluateSeating(next).ok) return { ok: true, desks: trial };
    if (!rules.length) return { ok: true, desks: trial };
  }
  const apart = rules.filter((r) => r.kind === "apart");
  const together = rules.filter((r) => r.kind === "together");
  if (together.length && apart.length && free.length < 2) {
    return { ok: false, message: "Reglerne kan ikke opfyldes med de ledige borde." };
  }
  return { ok: false, message: "Reglerne kan ikke opfyldes med de ledige borde." };
}
