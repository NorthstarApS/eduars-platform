import type { DayPlan, DayPlanBlock, DayPlanRun } from "./storage";

export function dayPlanStorageKey(classId: string | null | undefined): string {
  return classId && classId.trim() ? classId : "none";
}

export function emptyDayPlanRun(): DayPlanRun {
  return { startedAt: null, pausedMs: 0, pauseMark: null };
}

export function normalizeDayPlanBlocks(blocks: unknown): DayPlanBlock[] {
  if (!Array.isArray(blocks)) return [];
  return blocks
    .map((block, index) => {
      const raw = block as Partial<DayPlanBlock> | null;
      const title = typeof raw?.title === "string" ? raw.title : "";
      const durationMs = Number(raw?.durationMs);
      const id = typeof raw?.id === "string" && raw.id.trim() ? raw.id : `b${index + 1}`;
      if (!Number.isFinite(durationMs) || durationMs <= 0) return null;
      return { id, title, durationMs: Math.round(durationMs) };
    })
    .filter((block): block is DayPlanBlock => Boolean(block));
}

export function normalizeDayPlan(raw: unknown): DayPlan | null {
  if (!raw || typeof raw !== "object") return null;
  const plan = raw as Partial<DayPlan>;
  const blocks = normalizeDayPlanBlocks(plan.blocks);
  if (!blocks.length) return null;
  const runRaw = plan.run;
  const run =
    runRaw && typeof runRaw === "object"
      ? {
          startedAt: typeof runRaw.startedAt === "number" ? runRaw.startedAt : null,
          pausedMs: Number.isFinite(runRaw.pausedMs) ? Math.max(0, Number(runRaw.pausedMs)) : 0,
          pauseMark: typeof runRaw.pauseMark === "number" ? runRaw.pauseMark : null,
        }
      : null;
  return {
    title: typeof plan.title === "string" ? plan.title : "",
    blocks,
    updatedAt: typeof plan.updatedAt === "number" ? plan.updatedAt : 0,
    run,
  };
}

export function dayPlanToRestore(raw: unknown): DayPlan | null {
  return normalizeDayPlan(raw);
}
