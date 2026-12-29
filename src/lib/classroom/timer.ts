export type TimerKind = "countdown" | "stopwatch" | "multi" | "random" | "interval" | "stations" | "schedule";

export function pad2(n: number) {
  return String(n).padStart(2, "0");
}

export function formatMs(ms: number, withHours = false): string {
  const safe = Math.max(0, Math.floor(ms));
  const total = Math.floor(safe / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (withHours || h > 0) return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
  return `${pad2(m)}:${pad2(s)}`;
}

export function remainingFromEnd(endsAt: number, now: number): number {
  return Math.max(0, endsAt - now);
}

export function catchUpCountdown(endsAt: number | null, remainHeld: number, now: number) {
  if (endsAt == null) {
    return { remainMs: Math.max(0, remainHeld), done: false, running: false };
  }
  const remainMs = remainingFromEnd(endsAt, now);
  return { remainMs, done: remainMs === 0, running: remainMs > 0 };
}

export function catchUpSchedule(
  blocks: ScheduleBlock[],
  startedAt: number | null,
  now: number,
  pausedMs = 0,
  pauseMark: number | null = null,
) {
  return scheduleSnapshot(blocks, startedAt, pauseMark ?? now, pausedMs);
}

export function elapsedFromStart(startedAt: number, now: number, pausedMs = 0): number {
  return Math.max(0, now - startedAt - pausedMs);
}

export type StationConfig = {
  stationCount: number;
  stationMs: number;
  transitionMs: number;
  stationNames: string[];
  teams: string[][];
};

export type StationSnapshot = {
  round: number;
  rounds: number;
  inTransition: boolean;
  remainingMs: number;
  displayMs: number;
  assignments: { station: string; team: string }[];
  done: boolean;
};

export function stationSnapshot(cfg: StationConfig, startedAt: number | null, now: number, extraMs = 0, pausedMs = 0): StationSnapshot {
  const n = Math.max(1, cfg.stationCount);
  const rounds = n;
  const cycle = Math.max(1, cfg.stationMs + extraMs) + Math.max(0, cfg.transitionMs);
  const assignments = (round: number) =>
    Array.from({ length: n }, (_, i) => ({
      station: cfg.stationNames[i] || `S${i + 1}`,
      team: (cfg.teams[(i - ((round - 1) % n) + n * 4) % cfg.teams.length] ?? []).join(", "),
    }));

  if (startedAt == null) {
    return {
      round: 1,
      rounds,
      inTransition: false,
      remainingMs: cfg.stationMs,
      displayMs: cfg.stationMs,
      assignments: assignments(1),
      done: false,
    };
  }
  const elapsed = Math.max(0, now - startedAt - pausedMs);
  const total = cycle * rounds;
  if (elapsed >= total) {
    return {
      round: rounds,
      rounds,
      inTransition: false,
      remainingMs: 0,
      displayMs: 0,
      assignments: assignments(rounds),
      done: true,
    };
  }
  const round = Math.floor(elapsed / cycle) + 1;
  const into = elapsed % cycle;
  const work = Math.max(1, cfg.stationMs + extraMs);
  const inTransition = into >= work;
  const remainingMs = inTransition ? Math.max(0, cycle - into) : Math.max(0, work - into);
  return {
    round,
    rounds,
    inTransition,
    remainingMs,
    displayMs: remainingMs,
    assignments: assignments(round),
    done: false,
  };
}

export type ScheduleBlock = { id: string; title: string; durationMs: number };

export function scheduleSnapshot(blocks: ScheduleBlock[], startedAt: number | null, now: number, pausedMs = 0) {
  const total = blocks.reduce((s, b) => s + b.durationMs, 0);
  if (!blocks.length) return { index: 0, remainingMs: 0, block: null as ScheduleBlock | null, done: true, total };
  if (startedAt == null) return { index: 0, remainingMs: blocks[0].durationMs, block: blocks[0], done: false, total };
  let t = Math.max(0, now - startedAt - pausedMs);
  for (let i = 0; i < blocks.length; i++) {
    if (t < blocks[i].durationMs) {
      return { index: i, remainingMs: blocks[i].durationMs - t, block: blocks[i], done: false, total };
    }
    t -= blocks[i].durationMs;
  }
  return { index: blocks.length - 1, remainingMs: 0, block: blocks[blocks.length - 1], done: true, total };
}

export function randomDuration(minMs: number, maxMs: number, rand = Math.random): number {
  const a = Math.max(0, Math.min(minMs, maxMs));
  const b = Math.max(minMs, maxMs);
  return Math.round(a + rand() * (b - a));
}

export type IntervalCfg = { workMs: number; restMs: number; rounds: number };

export function intervalSnapshot(cfg: IntervalCfg, startedAt: number | null, now: number, pausedMs = 0) {
  const cycle = cfg.workMs + cfg.restMs;
  const total = cycle * Math.max(1, cfg.rounds);
  if (startedAt == null) {
    return { round: 1, phase: "work" as const, remainingMs: cfg.workMs, done: false };
  }
  const elapsed = Math.max(0, now - startedAt - pausedMs);
  if (elapsed >= total) return { round: cfg.rounds, phase: "rest" as const, remainingMs: 0, done: true };
  const round = Math.floor(elapsed / cycle) + 1;
  const into = elapsed % cycle;
  if (into < cfg.workMs) return { round, phase: "work" as const, remainingMs: cfg.workMs - into, done: false };
  return { round, phase: "rest" as const, remainingMs: cycle - into, done: false };
}
