import { seededRandom, shuffle } from "./id";

export type RuleKind = "together" | "apart";
export type GroupRule = { id: string; a: string; b: string; kind: RuleKind };
export type GroupLock = { studentId: string; groupIndex: number };

export type GroupInput = {
  studentIds: string[];
  mode: "size" | "count";
  size: number;
  count: number;
  rules: GroupRule[];
  locks: GroupLock[];
  seed?: number;
  previousPairs?: string[];
  avoidRepeats?: boolean;
};

export type GroupOk = { ok: true; groups: string[][] };
export type GroupFail = { ok: false; code: string; messageDa: string; messageEn: string };
export type GroupResult = GroupOk | GroupFail;

function sizesFor(n: number, mode: "size" | "count", size: number, count: number): number[] | GroupFail {
  if (n === 0) {
    return { ok: false, code: "empty", messageDa: "Der er ingen elever at dele.", messageEn: "There are no students to group." };
  }
  let groups: number;
  if (mode === "count") {
    groups = Math.max(1, Math.min(count, n));
  } else {
    const s = Math.max(1, size);
    groups = Math.max(1, Math.ceil(n / s));
  }
  const base = Math.floor(n / groups);
  const extra = n % groups;
  const sizes = Array.from({ length: groups }, (_, i) => base + (i < extra ? 1 : 0));
  if (mode === "size" && size > 0 && sizes.some((x) => x > size + (n % size === 0 ? 0 : 1) && x > size)) {
    // still valid: last groups may be smaller, none should exceed size by more than 0 if we ceil
  }
  if (mode === "size") {
    const max = Math.max(...sizes);
    if (max > Math.max(1, size)) {
      // ceil(n/size) groups should keep max <= size
      const regroup = Math.ceil(n / Math.max(1, size));
      const b = Math.floor(n / regroup);
      const e = n % regroup;
      return Array.from({ length: regroup }, (_, i) => b + (i < e ? 1 : 0));
    }
  }
  return sizes;
}

function findSet(parent: Map<string, string>, x: string): string {
  let cur = x;
  while (parent.get(cur) !== cur) cur = parent.get(cur)!;
  return cur;
}

export function formGroups(input: GroupInput): GroupResult {
  const ids = Array.from(new Set(input.studentIds));
  const mode = input.mode === "size" ? "size" : "count";
  const size = Number.isFinite(input.size) && input.size >= 1 ? input.size : 4;
  const count = Number.isFinite(input.count) && input.count >= 1 ? input.count : 4;
  const sizePlan = sizesFor(ids.length, mode, size, count);
  if (!Array.isArray(sizePlan)) return sizePlan;
  const groupCount = sizePlan.length;
  const maxSize = Math.max(...sizePlan);

  const idSet = new Set(ids);
  for (const lock of input.locks) {
    if (!idSet.has(lock.studentId)) continue;
    if (lock.groupIndex < 0 || lock.groupIndex >= groupCount) {
      return {
        ok: false,
        code: "lock-range",
        messageDa: "En lås peger på en gruppe, der ikke findes med den valgte inddeling.",
        messageEn: "A lock points at a group that does not exist with the current split.",
      };
    }
  }

  const parent = new Map(ids.map((id) => [id, id]));
  const unite = (a: string, b: string) => {
    const pa = findSet(parent, a);
    const pb = findSet(parent, b);
    if (pa !== pb) parent.set(pa, pb);
  };

  for (const rule of input.rules) {
    if (!idSet.has(rule.a) || !idSet.has(rule.b)) continue;
    if (rule.a === rule.b) continue;
    if (rule.kind === "together") unite(rule.a, rule.b);
  }

  for (const rule of input.rules) {
    if (rule.kind !== "apart") continue;
    if (!idSet.has(rule.a) || !idSet.has(rule.b)) continue;
    if (findSet(parent, rule.a) === findSet(parent, rule.b)) {
      return {
        ok: false,
        code: "together-apart",
        messageDa: `${label(rule.a)} og ${label(rule.b)} skal både være sammen og hver for sig.`,
        messageEn: `${label(rule.a)} and ${label(rule.b)} are marked both together and apart.`,
      };
    }
  }

  const clusters = new Map<string, string[]>();
  for (const id of ids) {
    const root = findSet(parent, id);
    const list = clusters.get(root) ?? [];
    list.push(id);
    clusters.set(root, list);
  }

  for (const members of clusters.values()) {
    if (members.length > maxSize) {
      return {
        ok: false,
        code: "cluster-too-big",
        messageDa: `Reglen “sammen” samler ${members.length} elever, men den største gruppe må kun have ${maxSize}.`,
        messageEn: `A together-rule gathers ${members.length} students, but the largest group may only hold ${maxSize}.`,
      };
    }
  }

  const lockByStudent = new Map<string, number>();
  for (const lock of input.locks) {
    if (!idSet.has(lock.studentId)) continue;
    const prev = lockByStudent.get(lock.studentId);
    if (prev !== undefined && prev !== lock.groupIndex) {
      return {
        ok: false,
        code: "double-lock",
        messageDa: "En elev er låst til to forskellige grupper.",
        messageEn: "A student is locked to two different groups.",
      };
    }
    lockByStudent.set(lock.studentId, lock.groupIndex);
  }

  for (const members of clusters.values()) {
    const lockIdx = members.map((id) => lockByStudent.get(id)).filter((v): v is number => v !== undefined);
    const unique = Array.from(new Set(lockIdx));
    if (unique.length > 1) {
      return {
        ok: false,
        code: "lock-together",
        messageDa: "Elever, der skal være sammen, er låst til forskellige grupper.",
        messageEn: "Students who must stay together are locked to different groups.",
      };
    }
  }

  const lockCount = Array.from({ length: groupCount }, () => 0);
  for (const [, idx] of lockByStudent) lockCount[idx] += 1;
  for (let i = 0; i < groupCount; i++) {
    if (lockCount[i] > sizePlan[i]) {
      return {
        ok: false,
        code: "lock-overflow",
        messageDa: `Gruppe ${i + 1} har flere låste elever, end der er pladser.`,
        messageEn: `Group ${i + 1} has more locked students than seats.`,
      };
    }
  }

  const rand = seededRandom(input.seed ?? Date.now() % 1_000_000);
  const units = Array.from(clusters.values());
  const attempts = input.avoidRepeats ? 140 : 80;
  let best: string[][] | null = null;
  let bestRepeats = Number.POSITIVE_INFINITY;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const groups: string[][] = Array.from({ length: groupCount }, () => []);
    const remaining = sizePlan.slice();
    let failed = false;
    const lockedUnits: string[][] = [];
    const freeUnits: string[][] = [];
    for (const unit of units) {
      const locked = unit.find((id) => lockByStudent.has(id));
      if (locked) lockedUnits.push(unit);
      else freeUnits.push(unit);
    }
    for (const unit of lockedUnits) {
      const idx = lockByStudent.get(unit.find((id) => lockByStudent.has(id))!)!;
      if (unit.length > remaining[idx]) {
        failed = true;
        break;
      }
      groups[idx].push(...unit);
      remaining[idx] -= unit.length;
    }
    if (failed) continue;
    const shuffled = shuffle(freeUnits, rand);
    for (const unit of shuffled) {
      const options = remaining
        .map((left, idx) => ({ left, idx }))
        .filter((o) => o.left >= unit.length);
      if (!options.length) {
        failed = true;
        break;
      }
      const pick = options[Math.floor(rand() * options.length)];
      groups[pick.idx].push(...unit);
      remaining[pick.idx] -= unit.length;
    }
    if (failed) continue;
    if (!respectsApart(groups, input.rules)) continue;
    if (!input.avoidRepeats || !input.previousPairs?.length) return { ok: true, groups };
    const repeats = countRepeatedPairs(groups, input.previousPairs);
    if (repeats < bestRepeats) {
      best = groups;
      bestRepeats = repeats;
    }
    if (repeats === 0) return { ok: true, groups };
  }

  if (best) return { ok: true, groups: best };

  return {
    ok: false,
    code: "unsatisfiable",
    messageDa: "Reglerne kan ikke opfyldes med den valgte inddeling. Prøv færre “hver for sig”, større grupper, eller fjern en lås.",
    messageEn: "The rules cannot be met with this split. Try fewer apart-rules, larger groups, or remove a lock.",
  };
}

export function pairKey(a: string, b: string) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function compositionPairs(groups: string[][]): string[] {
  const pairs: string[] = [];
  for (const group of groups) {
    const ids = group.slice().sort();
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) pairs.push(pairKey(ids[i], ids[j]));
    }
  }
  return pairs;
}

export function countRepeatedPairs(groups: string[][], previousPairs: string[]): number {
  const prev = new Set(previousPairs);
  return compositionPairs(groups).filter((pair) => prev.has(pair)).length;
}

function respectsApart(groups: string[][], rules: GroupRule[]): boolean {
  const where = new Map<string, number>();
  groups.forEach((g, i) => g.forEach((id) => where.set(id, i)));
  for (const rule of rules) {
    if (rule.kind !== "apart") continue;
    const a = where.get(rule.a);
    const b = where.get(rule.b);
    if (a === undefined || b === undefined) continue;
    if (a === b) return false;
  }
  return true;
}

function label(id: string) {
  return id;
}

export function swapStudents(groups: string[][], a: string, b: string): string[][] {
  const next = groups.map((g) => g.slice());
  let ia = -1, ja = -1, ib = -1, jb = -1;
  next.forEach((g, i) => {
    const xa = g.indexOf(a);
    const xb = g.indexOf(b);
    if (xa >= 0) {
      ia = i;
      ja = xa;
    }
    if (xb >= 0) {
      ib = i;
      jb = xb;
    }
  });
  if (ia < 0 || ib < 0) return groups;
  next[ia][ja] = b;
  next[ib][jb] = a;
  return next;
}
