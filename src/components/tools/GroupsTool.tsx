import { useEffect, useMemo, useState } from "react";
import { compositionPairs, formGroups, swapStudents, type GroupRule } from "../../lib/classroom/groups";

function moveStudent(groups: string[][], studentId: string, toIndex: number) {
  if (toIndex < 0 || toIndex >= groups.length) return groups;
  const from = groups.findIndex((group) => group.includes(studentId));
  if (from === toIndex) return groups;
  const next = groups.map((group) => group.filter((id) => id !== studentId));
  if (next[toIndex].includes(studentId)) return groups;
  next[toIndex] = [...next[toIndex], studentId];
  return next;
}

function uniqueGroups(groups: string[][]) {
  const seen = new Set<string>();
  return groups.map((group) =>
    group.filter((id) => {
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    }),
  );
}
import { uid } from "../../lib/classroom/id";
import { emptyGroupSettings, normalizeGroupSettings, type GroupClassSettings } from "../../lib/classroom/storage";
import { stationPlanFromGroups } from "../../lib/classroom/stations";
import { useClassroom } from "../classroom/state";
import { ToolSplit } from "../classroom/ToolSplit";

export function GroupsTool({ presentation = false }: { presentation?: boolean }) {
  const { t, present, cls, state, setState } = useClassroom();
  const settings = cls ? normalizeGroupSettings(state.groupSettings?.[cls.id]) : emptyGroupSettings();
  const [pick, setPick] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saveName, setSaveName] = useState("");
  const ids = present.map((s) => s.id);
  const rules = cls ? state.groupRules?.[cls.id] ?? [] : [];
  const groups = uniqueGroups(cls ? state.groups[cls.id] ?? [] : []);
  const locks = settings.locks ?? {};
  const placed = new Set(groups.flat());
  const unplaced = present.filter((s) => !placed.has(s.id));
  const groupTitle = (index: number) => settings.names?.[index]?.trim() || `${t.groups.group} ${index + 1}`;

  function patchSettings(next: Partial<GroupClassSettings>) {
    if (!cls) return;
    setState((s) => ({
      ...s,
      groupSettings: {
        ...(s.groupSettings ?? {}),
        [cls.id]: { ...normalizeGroupSettings(s.groupSettings?.[cls.id]), ...next },
      },
    }));
  }

  function persistRules(next: GroupRule[]) {
    if (!cls) return;
    setState((s) => ({ ...s, groupRules: { ...(s.groupRules ?? {}), [cls.id]: next } }));
  }

  function persistGroups(next: string[][], previous = groups) {
    if (!cls) return;
    const pairs = compositionPairs(next);
    setState((s) => {
      const current = normalizeGroupSettings(s.groupSettings?.[cls.id]);
      return {
        ...s,
        groups: { ...s.groups, [cls.id]: next },
        groupSettings: {
          ...(s.groupSettings ?? {}),
          [cls.id]: {
            ...current,
            history: previous.length ? [previous, ...current.history].slice(0, 20) : current.history,
            previousPairs: Array.from(new Set([...(current.previousPairs ?? []), ...pairs])).slice(-400),
          },
        },
        stationPlans: {
          ...(s.stationPlans ?? {}),
          [cls.id]: { ...stationPlanFromGroups(cls, next, "groups", null, s.stationPlans?.[cls.id]?.stationNames ?? []), timing: s.stationPlans?.[cls.id]?.timing },
        },
      };
    });
  }

  const nameOf = (id: string) => present.find((s) => s.id === id)?.name ?? cls?.students.find((s) => s.id === id)?.name ?? id;
  const colors = ["#dcd4fa", "#cdefe2", "#ffdcd0", "#d4e9fa", "#fff1c7", "#f4d9eb"];
  const repeatCount = useMemo(() => {
    if (!settings.avoidRepeats || !groups.length) return 0;
    const prev = new Set(settings.previousPairs ?? []);
    return compositionPairs(groups).filter((pair) => prev.has(pair)).length;
  }, [groups, settings.avoidRepeats, settings.previousPairs]);

  function mix() {
    const result = formGroups({
      studentIds: ids,
      mode: settings.mode,
      size: settings.size,
      count: settings.count,
      rules,
      locks: Object.entries(locks).map(([studentId, groupIndex]) => ({ studentId, groupIndex })),
      seed: Date.now() % 1_000_000,
      avoidRepeats: settings.avoidRepeats,
      previousPairs: settings.previousPairs,
    });
    if (!result.ok) {
      setError(groupFailText(result.code, t.groups, nameOf, result.messageDa));
      return;
    }
    setError(null);
    persistGroups(result.groups);
  }

  if (!cls) {
    return (
      <div className="edu-main">
        <section className="edu-panel edu-empty-clay" style={{ ["--card-tint" as string]: "#cdefe2" }}>
          <img src="/illustrations/groups.jpg" alt="" width={140} height={140} />
          <h1>{t.tools.grupper.name}</h1>
          <p>{t.dash.emptyGroups}</p>
        </section>
      </div>
    );
  }

  if (presentation || state.mode === "classroom") {
    return (
      <div className="edu-main edu-stage edu-groups-page" data-present="1">
        <h1>
          {cls.name} · {groups.length} {t.groups.groups.toLowerCase()}
        </h1>
        {groups.length === 0 ? <p>{t.groups.emptyHint}</p> : null}
        {unplaced.length ? (
          <p className="edu-muted">
            {t.groups.unplaced}: {unplaced.map((s) => s.name).join(", ")}
          </p>
        ) : null}
        <div className="edu-groups">
          {groups.map((g, i) => (
            <div key={i} className="edu-group" style={{ background: colors[i % colors.length] }}>
              <strong>
                {groupTitle(i)}
              </strong>
              {g.map((id) => (
                <span key={id} className="edu-chip">
                  {nameOf(id)}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  const absent = new Set(state.absent[cls.id] ?? []);

  return (
    <ToolSplit className="edu-main edu-groups-page">
      <aside className="edu-panel">
        <h2>{t.groups.split}</h2>
        <div className="edu-row">
          <button className="edu-pill" aria-pressed={settings.mode === "size"} type="button" onClick={() => patchSettings({ mode: "size" })}>
            {t.groups.size}
          </button>
          <button className="edu-pill" aria-pressed={settings.mode === "count"} type="button" onClick={() => patchSettings({ mode: "count" })}>
            {t.groups.count}
          </button>
        </div>
        <label className="edu-field">
          {t.groups.groups}
          <div className="edu-stepper">
            <button
              type="button"
              className="edu-iconbtn"
              onClick={() =>
                settings.mode === "count"
                  ? patchSettings({ count: Math.max(1, settings.count - 1) })
                  : patchSettings({ size: Math.max(1, settings.size - 1) })
              }
            >
              −
            </button>
            <strong>{settings.mode === "count" ? settings.count : settings.size}</strong>
            <button
              type="button"
              className="edu-iconbtn"
              onClick={() =>
                settings.mode === "count" ? patchSettings({ count: settings.count + 1 }) : patchSettings({ size: settings.size + 1 })
              }
            >
              +
            </button>
          </div>
        </label>
        <label className="edu-row">
          <input type="checkbox" checked={settings.avoidRepeats} onChange={(e) => patchSettings({ avoidRepeats: e.target.checked })} />
          {t.groups.avoidRepeats}
        </label>
        <div className="edu-row">
          <button className="edu-btn edu-btn-primary" type="button" onClick={mix}>
            {t.groups.shuffle}
          </button>
          <button
            className="edu-btn"
            type="button"
            onClick={() => {
              const prev = settings.history[0];
              if (!prev || !cls) return;
              setState((s) => {
                const current = normalizeGroupSettings(s.groupSettings?.[cls.id]);
                return {
                  ...s,
                  groups: { ...s.groups, [cls.id]: prev },
                  groupSettings: { ...(s.groupSettings ?? {}), [cls.id]: { ...current, history: current.history.slice(1) } },
                  stationPlans: {
                    ...(s.stationPlans ?? {}),
                    [cls.id]: { ...stationPlanFromGroups(cls, prev, "groups", null, s.stationPlans?.[cls.id]?.stationNames ?? []), timing: s.stationPlans?.[cls.id]?.timing },
                  },
                };
              });
            }}
          >
            {t.groups.undo}
          </button>
        </div>
        <h3>{t.presentToday}</h3>
        <p>
          {present.length} / {cls.students.length}
        </p>
        {cls.students.map((s) => (
          <label key={s.id} className="edu-row">
            <input
              type="checkbox"
              checked={!absent.has(s.id)}
              onChange={() =>
                setState((st) => {
                  const cur = new Set(st.absent[cls.id] ?? []);
                  if (cur.has(s.id)) cur.delete(s.id);
                  else cur.add(s.id);
                  return { ...st, absent: { ...st.absent, [cls.id]: Array.from(cur) } };
                })
              }
            />
            {s.name}
          </label>
        ))}
        <h3>
          {t.groups.rules} {rules.length}
        </h3>
        {rules.map((r) => (
          <div key={r.id} className="edu-chip">
            {nameOf(r.a)} · {nameOf(r.b)} · {r.kind === "together" ? t.groups.together : t.groups.apart}
            <button type="button" className="edu-iconbtn" onClick={() => persistRules(rules.filter((x) => x.id !== r.id))}>
              ×
            </button>
          </div>
        ))}
        <RuleForm ids={ids} nameOf={nameOf} onAdd={(rule) => persistRules([...rules, rule])} tTogether={t.groups.together} tApart={t.groups.apart} tAdd={t.groups.addRule} />
        {error ? <p role="alert">{error}</p> : null}
        {repeatCount > 0 ? <p className="edu-muted">{t.groups.repeatNote.replace("{n}", String(repeatCount))}</p> : null}
        <h3>{t.groups.saved}</h3>
        <label className="edu-field">
          {t.groups.saveName}
          <input value={saveName} onChange={(e) => setSaveName(e.target.value)} />
        </label>
        <button
          className="edu-btn"
          type="button"
          onClick={() => {
            if (!groups.length) return;
            const savedId = uid("gs");
            const savedName = saveName.trim() || `${t.groups.saved} ${settings.saved.length + 1}`;
            setState((s) => {
              const current = normalizeGroupSettings(s.groupSettings?.[cls.id]);
              return {
                ...s,
                groups: { ...s.groups, [cls.id]: groups },
                groupSettings: {
                  ...(s.groupSettings ?? {}),
                  [cls.id]: {
                    ...current,
                    saved: [{ id: savedId, name: savedName, createdAt: Date.now(), groups }, ...current.saved].slice(0, 20),
                  },
                },
                stationPlans: {
                  ...(s.stationPlans ?? {}),
                  [cls.id]: { ...stationPlanFromGroups(cls, groups, "saved", savedId, s.stationPlans?.[cls.id]?.stationNames ?? []), timing: s.stationPlans?.[cls.id]?.timing },
                },
              };
            });
            setSaveName("");
          }}
        >
          {t.groups.saveComposition}
        </button>
        {settings.saved.map((item) => (
          <div key={item.id} className="edu-row">
            <button className="edu-btn" type="button" onClick={() => persistGroups(item.groups, groups)}>
              {t.groups.reuse}: {item.name}
            </button>
            <button
              className="edu-iconbtn"
              type="button"
              onClick={() => patchSettings({ saved: settings.saved.filter((saved) => saved.id !== item.id) })}
            >
              ×
            </button>
          </div>
        ))}
      </aside>
      <section className="edu-stage">
        <h1 className="edu-print-title">
          {cls.name} · {groups.length} {t.groups.groups.toLowerCase()}
        </h1>
        <div className="edu-row" style={{ justifyContent: "space-between" }}>
          <h2>
            {cls.name} · {present.length} · {groups.length} {t.groups.groups.toLowerCase()}
          </h2>
          <button className="edu-btn" type="button" onClick={() => window.print()}>
            {t.print}
          </button>
          <a className="edu-btn" href={typeof window === "undefined" ? "#" : `${window.location.pathname.replace(/grupper\/?$/, "vis/")}?grupper=1`}>
            {t.groups.showBoard}
          </a>
        </div>
        <p className="edu-muted">{t.groups.moveHint || t.groups.lockHint}</p>
        {unplaced.length ? (
          <div className="edu-unplaced">
            <strong>{t.groups.unplaced}</strong>
            <p className="edu-muted">{t.groups.unplacedHint}</p>
            <div className="edu-row">
              {unplaced.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="edu-chip"
                  draggable
                  data-selected={pick.includes(s.id)}
                  onDragStart={(event) => {
                    event.dataTransfer.setData("text/plain", s.id);
                    setPick([s.id]);
                  }}
                  onClick={() => setPick([s.id])}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {groups.length === 0 ? (
          <div className="edu-empty-clay">
            <img src="/illustrations/groups.jpg" alt="" width={140} height={140} />
            <p>{t.groups.emptyHint}</p>
          </div>
        ) : null}
        <div className="edu-groups">
          {groups.map((g, i) => (
            <div
              key={i}
              className="edu-group"
              data-drop={pick.length === 1 && !g.includes(pick[0]) ? "ready" : undefined}
              style={{ background: colors[i % colors.length] }}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                const id = event.dataTransfer.getData("text/plain");
                if (!id) return;
                persistGroups(uniqueGroups(moveStudent(groups, id, i)), groups);
                setPick([]);
              }}
              onClick={() => {
                if (pick.length === 1 && !g.includes(pick[0])) {
                  persistGroups(uniqueGroups(moveStudent(groups, pick[0], i)), groups);
                  setPick([]);
                }
              }}
            >
              <div className="edu-row">
                <label className="edu-group-name">
                  <span className="sr-only">{t.groups.rename}</span>
                  <input
                    value={settings.names?.[i] ?? ""}
                    placeholder={groupTitle(i)}
                    aria-label={t.groups.rename}
                    onClick={(event) => event.stopPropagation()}
                    onChange={(event) => {
                      const names = Array.from({ length: groups.length }, (_, index) => settings.names?.[index] ?? "");
                      names[i] = event.target.value;
                      patchSettings({ names });
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="edu-iconbtn"
                  aria-pressed={Object.values(locks).includes(i) && g.every((id) => locks[id] === i)}
                  onClick={(event) => {
                    event.stopPropagation();
                    const next = { ...locks };
                    const locked = g.every((id) => next[id] === i);
                    if (locked) g.forEach((id) => delete next[id]);
                    else g.forEach((id) => (next[id] = i));
                    patchSettings({ locks: next });
                  }}
                >
                  {g.every((id) => locks[id] === i) ? t.groups.locked : t.groups.lock}
                </button>
              </div>
              <div className="edu-group-well">
                {g.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className="edu-chip"
                    draggable
                    data-selected={pick.includes(id)}
                    onDragStart={(event) => {
                      event.dataTransfer.setData("text/plain", id);
                      event.dataTransfer.effectAllowed = "move";
                      setPick([id]);
                    }}
                    onClick={(event) => {
                      event.stopPropagation();
                      setPick((p) => {
                        if (p.includes(id)) return p.filter((x) => x !== id);
                        if (p.length === 1) {
                          persistGroups(swapStudents(groups, p[0], id), groups);
                          return [];
                        }
                        return [id];
                      });
                    }}
                  >
                    {nameOf(id)}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </ToolSplit>
  );
}

function groupFailText(
  code: string,
  groups: Record<string, string>,
  nameOf: (id: string) => string,
  fallback: string,
) {
  if (code === "empty") return groups.failEmpty;
  if (code === "lock-range") return groups.failLockRange;
  if (code === "double-lock") return groups.failDoubleLock;
  if (code === "lock-together") return groups.failLockTogether;
  if (code === "unsatisfiable") return groups.failUnsatisfiable;
  if (code === "together-apart") {
    const ids = fallback.match(/\S+/g) ?? [];
    return groups.failTogetherApart.replace("{a}", nameOf(ids[0] ?? "")).replace("{b}", nameOf(ids[2] ?? ids[1] ?? ""));
  }
  if (code === "cluster-too-big") {
    const nums = fallback.match(/\d+/g) ?? [];
    return groups.failCluster.replace("{n}", nums[0] ?? "").replace("{max}", nums[1] ?? "");
  }
  if (code === "lock-overflow") {
    const nums = fallback.match(/\d+/g) ?? [];
    return groups.failLockOverflow.replace("{n}", nums[0] ?? "");
  }
  return fallback;
}

function RuleForm({
  ids,
  nameOf,
  onAdd,
  tTogether,
  tApart,
  tAdd,
}: {
  ids: string[];
  nameOf: (id: string) => string;
  onAdd: (r: GroupRule) => void;
  tTogether: string;
  tApart: string;
  tAdd: string;
}) {
  const [a, setA] = useState(ids[0] ?? "");
  const [b, setB] = useState(ids[1] ?? "");
  const [kind, setKind] = useState<"together" | "apart">("together");
  useEffect(() => {
    if (!ids.includes(a)) setA(ids[0] ?? "");
    if (!ids.includes(b)) setB(ids[1] ?? "");
  }, [ids, a, b]);
  return (
    <div>
      <select value={a} onChange={(e) => setA(e.target.value)}>
        {ids.map((id) => (
          <option key={id} value={id}>
            {nameOf(id)}
          </option>
        ))}
      </select>
      <select value={b} onChange={(e) => setB(e.target.value)}>
        {ids.map((id) => (
          <option key={id} value={id}>
            {nameOf(id)}
          </option>
        ))}
      </select>
      <select value={kind} onChange={(e) => setKind(e.target.value as "together" | "apart")}>
        <option value="together">{tTogether}</option>
        <option value="apart">{tApart}</option>
      </select>
      <button
        className="edu-btn"
        type="button"
        onClick={() => {
          if (a && b && a !== b) onAdd({ id: uid("rule"), a, b, kind });
        }}
      >
        {tAdd}
      </button>
    </div>
  );
}
