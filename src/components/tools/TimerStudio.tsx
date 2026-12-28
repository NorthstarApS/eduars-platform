import { useEffect, useRef, useState } from "react";
import { uid } from "../../lib/classroom/id";
import {
  formatMs,
  intervalSnapshot,
  randomDuration,
  remainingFromEnd,
  scheduleSnapshot,
  stationSnapshot,
  type ScheduleBlock,
  type TimerKind,
} from "../../lib/classroom/timer";
import { I18N_LANGS, messages } from "../../lib/classroom/i18n";
import { fingerprintGroups, groupsForStations, namedTeams, planHasNames, stationPlanFromGroups } from "../../lib/classroom/stations";
import type { StationPlan } from "../../lib/classroom/storage";
import { setMode, useClassroom } from "../classroom/state";
import { ToolSplit } from "../classroom/ToolSplit";

function defaultStationNames(timer: Record<string, string>) {
  return [timer.stationReading, timer.stationWriting, timer.stationMath, timer.stationPlay];
}

function isDefaultStationNames(names: string[]) {
  return I18N_LANGS.some((lang) => defaultStationNames(messages(lang).timer).every((name, i) => names[i] === name) && names.length === 4);
}

function defaultScheduleBlocks(timer: Record<string, string>): ScheduleBlock[] {
  return [
    { id: uid("b"), title: timer.blockGather, durationMs: 10 * 60_000 },
    { id: uid("b"), title: timer.blockWork, durationMs: 20 * 60_000 },
  ];
}

function isDefaultScheduleTitles(blocks: ScheduleBlock[]) {
  return (
    blocks.length === 2 &&
    I18N_LANGS.some((lang) => {
      const pack = messages(lang).timer;
      return blocks[0]?.title === pack.blockGather && blocks[1]?.title === pack.blockWork;
    })
  );
}

function speak(text: string, lang: string, on: boolean) {
  if (!on || typeof speechSynthesis === "undefined") return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === "da" ? "da-DK" : lang === "de" ? "de-DE" : lang === "sv" ? "sv-SE" : lang === "nb" ? "nb-NO" : "en-GB";
  speechSynthesis.speak(u);
}

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

export function TimerStudio() {
  const { t, state, present } = useClassroom();
  const [kind, setKind] = useState<TimerKind>("countdown");
  const tabs: TimerKind[] = ["countdown", "stations", "schedule", "stopwatch", "random", "interval"];
  return (
    <div className="edu-main edu-timer-page">
      <div className="edu-tabs">
        {tabs.map((k) => (
          <button
            key={k}
            className="edu-pill"
            type="button"
            aria-pressed={kind === k}
            aria-label={t.timer[k]}
            onClick={() => setKind(k)}
          >
            {t.timer[k]}
          </button>
        ))}
      </div>
      {kind === "countdown" ? <Countdown speakLang={state.uiLang} /> : null}
      {kind === "stations" ? <Stations names={present.map((s) => s.name)} /> : null}
      {kind === "schedule" ? <Schedule /> : null}
      {kind === "stopwatch" ? <MultiWatch /> : null}
      {kind === "random" ? <RandomTimer /> : null}
      {kind === "interval" ? <IntervalTimer /> : null}
    </div>
  );
}

function Clock({ ms, label, running, totalMs }: { ms: number; label: string; running: boolean; totalMs?: number }) {
  const progress = totalMs && totalMs > 0 ? Math.max(0, Math.min(1, ms / totalMs)) : 1;
  return (
    <div className="edu-clock-face" aria-live="polite" style={{ ["--edu-timer-progress" as string]: String(progress) }}>
      <div>
        <time className="edu-big-time">{formatMs(ms)}</time>
        <div className="edu-status">{label}</div>
      </div>
      <span className="sr-only">{running ? "running" : "idle"}</span>
    </div>
  );
}

function Countdown({ speakLang }: { speakLang: string }) {
  const { t, state, setState } = useClassroom();
  const saved = state.teaching?.timer?.kind === "countdown" ? state.teaching.timer : undefined;
  const [min, setMin] = useState(5);
  const [sec, setSec] = useState(0);
  const [endsAt, setEndsAt] = useState<number | null>(saved?.running && saved.endsAt ? saved.endsAt : null);
  const [remainHeld, setRemainHeld] = useState(saved && !saved.running ? saved.remainMs : 5 * 60 * 1000);
  const restored = Boolean(saved?.endsAt || (saved && saved.remainMs !== 5 * 60 * 1000));
  const [voice, setVoice] = useState(true);
  const running = endsAt != null;
  const now = useNow(running);
  const remain = running ? remainingFromEnd(endsAt, now) : remainHeld;
  const done = running && remain === 0;
  const spoke = useRef(false);
  useEffect(() => {
    if (done && !spoke.current) {
      spoke.current = true;
      speak(t.timer.done, speakLang, voice);
    }
    if (!done) spoke.current = false;
  }, [done, speakLang, t.timer.done, voice]);

  return (
    <ToolSplit>
      <aside className="edu-panel">
        <label className="edu-field">
          {t.timer.minutes}
          <input
            type="number"
            min={0}
            max={180}
            value={min}
            onChange={(e) => {
              const next = Number(e.target.value);
              setMin(next);
              if (!running) setRemainHeld(Math.max(0, (next * 60 + sec) * 1000));
            }}
          />
        </label>
        <label className="edu-field">
          {t.timer.seconds}
          <input
            type="number"
            min={0}
            max={59}
            value={sec}
            onChange={(e) => {
              const next = Number(e.target.value);
              setSec(next);
              if (!running) setRemainHeld(Math.max(0, (min * 60 + next) * 1000));
            }}
          />
        </label>
        <label className="edu-row">
          <input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} />
          {t.timer.speakShift}
        </label>
      </aside>
      <section className="edu-stage edu-clay-stage edu-countdown-stage">
        <img className="edu-timer-hero" src="/illustrations/timer.jpg" alt="" width={88} height={88} />
        {restored ? <p className="edu-muted">{t.timer.restored}</p> : null}
        <Clock
          ms={remain}
          label={done ? t.timer.done : running ? t.timer.countdown : t.timer.ready}
          running={running}
          totalMs={Math.max(remainHeld, (min * 60 + sec) * 1000, 1)}
        />
        <div className="edu-actions">
          <button
            className="edu-btn edu-btn-primary"
            type="button"
            onClick={() => {
              if (running) {
                setRemainHeld(remain);
                setEndsAt(null);
                setState((s) => ({
                  ...s,
                  teaching: {
                    status: s.teaching?.status ?? "paused",
                    lessonId: s.teaching?.lessonId ?? null,
                    classId: s.teaching?.classId ?? s.activeClassId,
                    stepIndex: s.teaching?.stepIndex ?? 0,
                    timer: { kind: "countdown", endsAt: null, remainMs: remain, running: false, pausedAt: Date.now() },
                  },
                }));
              } else {
                const base = remainHeld || (min * 60 + sec) * 1000;
                const nextEnd = Date.now() + Math.max(0, base);
                setEndsAt(nextEnd);
                setState((s) => ({
                  ...s,
                  teaching: {
                    status: s.teaching?.status ?? "live",
                    lessonId: s.teaching?.lessonId ?? null,
                    classId: s.teaching?.classId ?? s.activeClassId,
                    stepIndex: s.teaching?.stepIndex ?? 0,
                    timer: { kind: "countdown", endsAt: nextEnd, remainMs: base, running: true, pausedAt: null },
                  },
                }));
              }
            }}
          >
            {running ? t.pause : t.start}
          </button>
          <button
            className="edu-btn"
            type="button"
            onClick={() => {
              const extra = 60_000;
              if (running && endsAt) setEndsAt(endsAt + extra);
              else setRemainHeld(remainHeld + extra);
            }}
          >
            {t.timer.plusMin}
          </button>
          <button
            className="edu-btn"
            type="button"
            onClick={() => {
              setEndsAt(null);
              setRemainHeld((min * 60 + sec) * 1000);
            }}
          >
            {t.reset}
          </button>
          <button className="edu-btn" type="button" onClick={() => {
              window.dispatchEvent(new Event("eduars-classroom-fullscreen"));
              void document.documentElement.requestFullscreen?.();
            }}>
            {t.fullscreen}
          </button>
        </div>
      </section>
    </ToolSplit>
  );
}

function Stations({ names }: { names: string[] }) {
  const { t, cls, state, setState, ready } = useClassroom();
  const resolved = cls ? groupsForStations(state, cls.id) : { groups: [] as string[][], source: "groups" as const, savedId: null };
  const classGroups = resolved.groups;
  const savedPlan = cls ? state.stationPlans?.[cls.id] : undefined;
  const groupKey = fingerprintGroups(classGroups);
  const [count, setCount] = useState(4);
  const [stMin, setStMin] = useState(0);
  const [stSec, setStSec] = useState(10);
  const [trMin, setTrMin] = useState(0);
  const [trSec, setTrSec] = useState(5);
  const [stationNames, setStationNames] = useState(() => defaultStationNames(t.timer));
  useEffect(() => {
    setStationNames((cur) => (isDefaultStationNames(cur) ? defaultStationNames(t.timer) : cur));
  }, [t.timer.stationReading, t.timer.stationWriting, t.timer.stationMath, t.timer.stationPlay]);
  const [teams, setTeams] = useState(() => Array.from({ length: 4 }, () => [] as string[]));
  const [teamDrafts, setTeamDrafts] = useState(() => Array.from({ length: 4 }, () => ""));
  const applying = useRef(false);

  function applyTeams(nextCount: number, nextTeams: string[][], nextStationNames?: string[]) {
    applying.current = true;
    setCount(nextCount);
    setTeams(nextTeams);
    setTeamDrafts(nextTeams.map((team) => team.join(", ")));
    if (nextStationNames?.length) setStationNames(nextStationNames);
    queueMicrotask(() => {
      applying.current = false;
    });
  }

  function persistPlan(plan: StationPlan) {
    if (!cls) return;
    setState((s) => {
      const prev = s.stationPlans?.[cls.id];
      if (prev && JSON.stringify(prev) === JSON.stringify(plan)) return s;
      return { ...s, stationPlans: { ...(s.stationPlans ?? {}), [cls.id]: plan } };
    });
  }

  function applySavedGroups() {
    if (!cls || !classGroups.length) return;
    const plan = stationPlanFromGroups(cls, classGroups, resolved.source, resolved.savedId, stationNames);
    applyTeams(plan.count, plan.teamNames, plan.stationNames.length ? plan.stationNames : undefined);
    persistPlan(plan);
  }

  useEffect(() => {
    if (!ready || !cls) return;
    const plan = savedPlan;
    const groupsChanged = Boolean(classGroups.length) && plan?.fingerprint !== groupKey;
    if (planHasNames(plan) && !groupsChanged) {
      const restoredNames = plan!.teamIds.some((team) => team.length)
        ? namedTeams(cls, plan!.teamIds)
        : plan!.teamNames;
      applyTeams(plan!.count, restoredNames, plan!.stationNames.length ? plan!.stationNames : undefined);
      return;
    }
    if (classGroups.length) {
      applySavedGroups();
    }
  }, [ready, cls?.id, groupKey, savedPlan?.fingerprint, savedPlan?.source]);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [pausedMs, setPausedMs] = useState(0);
  const [pauseMark, setPauseMark] = useState<number | null>(null);
  const [extra, setExtra] = useState(0);
  const [voice, setVoice] = useState(true);
  const running = startedAt != null && pauseMark == null;
  const now = useNow(running);
  const snap = stationSnapshot(
    {
      stationCount: count,
      stationMs: (stMin * 60 + stSec) * 1000,
      transitionMs: (trMin * 60 + trSec) * 1000,
      stationNames: stationNames.slice(0, count),
      teams: teams.slice(0, count),
    },
    startedAt,
    pauseMark ?? now,
    extra,
    pausedMs,
  );
  const lastShift = useRef(false);
  useEffect(() => {
    if (snap.inTransition && !lastShift.current) speak(t.timer.shift, "da", voice);
    lastShift.current = snap.inTransition;
  }, [snap.inTransition, t.timer.shift, voice]);

  return (
    <ToolSplit className="edu-timer-studio">
      <aside className="edu-panel">
        <h2>{t.timer.stations}</h2>
        <label className="edu-field">
          {t.timer.stationCount}
          <div className="edu-stepper">
            <button type="button" className="edu-iconbtn" onClick={() => setCount((n) => Math.max(1, n - 1))}>
              −
            </button>
            <strong>{count}</strong>
            <button type="button" className="edu-iconbtn" onClick={() => setCount((n) => Math.min(8, n + 1))}>
              +
            </button>
          </div>
        </label>
        <label className="edu-field">
          {t.timer.timePer}
          <div className="edu-row">
            <input type="number" value={stMin} onChange={(e) => setStMin(+e.target.value)} /> {t.timer.minutes}
            <input type="number" value={stSec} onChange={(e) => setStSec(+e.target.value)} /> {t.timer.seconds}
          </div>
        </label>
        <label className="edu-field">
          {t.timer.timeShift}
          <div className="edu-row">
            <input type="number" value={trMin} onChange={(e) => setTrMin(+e.target.value)} /> {t.timer.minutes}
            <input type="number" value={trSec} onChange={(e) => setTrSec(+e.target.value)} /> {t.timer.seconds}
          </div>
        </label>
        <label className="edu-field">
          {t.timer.stationNames}
          {Array.from({ length: count }, (_, i) => (
            <input
              key={i}
              value={stationNames[i] ?? ""}
              onChange={(e) => {
                const value = e.target.value;
                setStationNames((n) => {
                  const next = n.map((x, j) => (j === i ? value : x)).concat(n.length <= i ? [value] : []);
                  if (cls) {
                    persistPlan({
                      count,
                      teamIds: savedPlan?.teamIds ?? classGroups,
                      teamNames: teams,
                      stationNames: next,
                      source: savedPlan?.source ?? (classGroups.length ? resolved.source : "manual"),
                      savedId: savedPlan?.savedId ?? resolved.savedId,
                      fingerprint: savedPlan?.fingerprint ?? groupKey,
                    });
                  }
                  return next;
                });
              }}
            />
          ))}
        </label>
        <label className="edu-field">
          {t.timer.teamNames}
          {Array.from({ length: count }, (_, i) => (
            <input
              key={i}
              value={teamDrafts[i] ?? ""}
              onChange={(e) => {
                const value = e.target.value;
                setTeamDrafts((xs) => {
                  const next = xs.slice();
                  next[i] = value;
                  return next;
                });
                setTeams((xs) => {
                  const next = xs.slice();
                  next[i] = value
                    .split(",")
                    .map((part) => part.trim())
                    .filter(Boolean);
                  if (cls && !applying.current) {
                    persistPlan({
                      count,
                      teamIds: next.map((team) =>
                        team
                          .map((name) => cls.students.find((student) => student.name === name)?.id ?? "")
                          .filter(Boolean),
                      ),
                      teamNames: next,
                      stationNames,
                      source: "manual",
                      savedId: savedPlan?.savedId ?? resolved.savedId,
                      fingerprint: groupKey,
                    });
                  }
                  return next;
                });
              }}
            />
          ))}
        </label>
        <p className="edu-muted">{t.timer.oneTeam}</p>
        {classGroups.length ? (
          <button
            className="edu-btn"
            type="button"
            onClick={() => {
              applySavedGroups();
            }}
          >
            {t.timer.useGroups}
          </button>
        ) : null}
        {teams.slice(0, count).every((team) => team.length === 0) ? <p className="edu-muted">{t.timer.needTeams}</p> : null}
        <label className="edu-row">
          <input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} />
          {t.timer.speakShift}
        </label>
      </aside>
      <section className="edu-stage edu-clay-stage edu-station-stage">
        <h2 className="edu-station-round">
          {t.timer.round} {snap.round} {t.timer.of} {snap.rounds}
        </h2>
        <div className="edu-station-layout">
          <Clock
            ms={snap.displayMs}
            label={snap.done ? t.timer.done : snap.inTransition ? t.timer.shift : t.timer.ready}
            running={running}
            totalMs={Math.max(1, snap.inTransition ? (trMin * 60 + trSec) * 1000 : (stMin * 60 + stSec) * 1000)}
          />
          <div className="edu-station-grid">
            {snap.assignments.map((a, i) => {
              const nextRound = snap.done ? snap.round : Math.min(snap.rounds, snap.round + 1);
              const nextTeam = stationTeamAt(teams, count, nextRound, i);
              const currentNames = (a.team || "")
                .split(",")
                .map((name) => name.trim())
                .filter(Boolean);
              return (
              <article
                key={a.station}
                className="edu-station-card"
                data-shift={snap.inTransition ? "true" : "false"}
                style={{ ["--card-tint" as string]: ["#dcd4fa", "#cdefe2", "#ffdcd0", "#d4e9fa", "#fff1c7", "#f4d9eb"][i % 6] }}
              >
                <span className="edu-station-index">{i + 1}</span>
                <strong>{a.station}</strong>
                <p className="edu-kicker">{t.timer.currentTeam}</p>
                <p className="edu-station-team">
                  {currentNames.length
                    ? currentNames.map((name) => (
                      <span key={name} className="edu-chip">
                        {name}
                      </span>
                    ))
                    : "—"}
                </p>
                <p className="edu-kicker">{snap.done ? t.timer.done : t.timer.nextTeam}</p>
                <p className="edu-station-team edu-station-next">
                  {snap.done
                    ? "—"
                    : nextTeam.length
                      ? nextTeam.map((name) => (
                        <span key={name} className="edu-chip">
                          {name}
                        </span>
                      ))
                      : "—"}
                </p>
              </article>
              );
            })}
          </div>
        </div>
        {names.filter((name) => !teams.slice(0, count).flat().includes(name)).length ? (
          <div className="edu-station-unplaced">
            <p className="edu-kicker">{t.groups.unplaced}</p>
            <p className="edu-station-team">
              {names
                .filter((name) => !teams.slice(0, count).flat().includes(name))
                .map((name) => (
                  <span key={name} className="edu-chip">
                    {name}
                  </span>
                ))}
            </p>
          </div>
        ) : null}
        <div className="edu-actions">
          <button
            className="edu-btn edu-btn-primary"
            type="button"
            onClick={() => {
              if (startedAt == null) {
                setStartedAt(Date.now());
                setPausedMs(0);
                setPauseMark(null);
              } else if (pauseMark == null) setPauseMark(Date.now());
              else {
                setPausedMs((p) => p + (Date.now() - pauseMark));
                setPauseMark(null);
              }
            }}
          >
            {running ? t.pause : t.start}
          </button>
          <button className="edu-btn" type="button" onClick={() => setExtra((e) => e + 60_000)}>
            {t.timer.plusMin}
          </button>
          <button
            className="edu-btn"
            type="button"
            onClick={() => {
              setStartedAt(null);
              setPausedMs(0);
              setPauseMark(null);
              setExtra(0);
            }}
          >
            {t.reset}
          </button>
          <button className="edu-btn" type="button" onClick={() => {
              window.dispatchEvent(new Event("eduars-classroom-fullscreen"));
              void document.documentElement.requestFullscreen?.();
            }}>
            {t.fullscreen}
          </button>
        </div>
      </section>
    </ToolSplit>
  );
}

function stationTeamAt(teams: string[][], count: number, round: number, stationIndex: number) {
  const n = Math.max(1, count);
  if (!teams.length) return [] as string[];
  return teams[(stationIndex - ((round - 1) % n) + n * 4) % teams.length] ?? [];
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out.length ? out : [[]];
}

function Schedule() {
  const { t } = useClassroom();
  const [blocks, setBlocks] = useState<ScheduleBlock[]>(() => defaultScheduleBlocks(t.timer));
  useEffect(() => {
    setBlocks((cur) => (isDefaultScheduleTitles(cur) ? defaultScheduleBlocks(t.timer) : cur));
  }, [t.timer.blockGather, t.timer.blockWork]);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [pausedMs, setPausedMs] = useState(0);
  const [pauseMark, setPauseMark] = useState<number | null>(null);
  const running = startedAt != null && pauseMark == null;
  const now = useNow(running);
  const snap = scheduleSnapshot(blocks, startedAt, pauseMark ?? now, pausedMs);
  return (
    <ToolSplit className="edu-timer-studio">
      <aside className="edu-panel">
        {blocks.map((b, i) => (
          <div key={b.id} className="edu-field">
            <input value={b.title} onChange={(e) => setBlocks((xs) => xs.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
            <input
              type="number"
              value={Math.round(b.durationMs / 60000)}
              onChange={(e) => setBlocks((xs) => xs.map((x, j) => (j === i ? { ...x, durationMs: Number(e.target.value) * 60000 } : x)))}
            />
          </div>
        ))}
        <button className="edu-btn" type="button" onClick={() => setBlocks((xs) => [...xs, { id: uid("b"), title: t.timer.addBlock, durationMs: 5 * 60000 }])}>
          {t.timer.addBlock}
        </button>
      </aside>
      <section className="edu-stage edu-clay-stage edu-schedule-stage">
        <h2 className="edu-schedule-now">{snap.block?.title}</h2>
        <div className="edu-schedule-layout">
          <Clock ms={snap.remainingMs} label={snap.done ? t.timer.done : t.timer.schedule} running={running} totalMs={Math.max(1, snap.block?.durationMs ?? 1)} />
          <ol className="edu-schedule-track">
            {blocks.map((block, i) => (
              <li key={block.id} data-state={snap.done ? "done" : i === snap.index ? "now" : i < snap.index ? "done" : "next"}>
                <strong>{block.title}</strong>
                <span>
                  {Math.round(block.durationMs / 60000)} {t.timer.minutes}
                </span>
              </li>
            ))}
          </ol>
        </div>
        <div className="edu-actions">
          <button
            className="edu-btn edu-btn-primary"
            type="button"
            onClick={() => {
              if (startedAt == null) setStartedAt(Date.now());
              else if (pauseMark == null) setPauseMark(Date.now());
              else {
                setPausedMs((p) => p + Date.now() - pauseMark);
                setPauseMark(null);
              }
            }}
          >
            {running ? t.pause : t.start}
          </button>
          <button className="edu-btn" type="button" onClick={() => { setStartedAt(null); setPausedMs(0); setPauseMark(null); }}>
            {t.reset}
          </button>
          <button className="edu-btn" type="button" onClick={() => {
              window.dispatchEvent(new Event("eduars-classroom-fullscreen"));
              void document.documentElement.requestFullscreen?.();
            }}>
            {t.fullscreen}
          </button>
        </div>
      </section>
    </ToolSplit>
  );
}

function MultiWatch() {
  const { t } = useClassroom();
  const [watches, setWatches] = useState(() => [{ id: uid("w"), name: "1", startedAt: null as number | null, pausedMs: 0, pauseMark: null as number | null }]);
  const running = watches.some((w) => w.startedAt && !w.pauseMark);
  const now = useNow(running);
  return (
    <section className="edu-stage">
      {watches.map((w) => {
        const elapsed = w.startedAt == null ? 0 : (w.pauseMark ?? now) - w.startedAt - w.pausedMs;
        return (
          <div key={w.id} className="edu-row" style={{ marginBottom: 12 }}>
            <input value={w.name} onChange={(e) => setWatches((xs) => xs.map((x) => (x.id === w.id ? { ...x, name: e.target.value } : x)))} />
            <time className="edu-big-time" style={{ fontSize: "2rem" }}>
              {formatMs(elapsed, true)}
            </time>
            <button
              className="edu-btn edu-btn-primary"
              type="button"
              onClick={() =>
                setWatches((xs) =>
                  xs.map((x) => {
                    if (x.id !== w.id) return x;
                    if (x.startedAt == null) return { ...x, startedAt: Date.now() };
                    if (x.pauseMark == null) return { ...x, pauseMark: Date.now() };
                    return { ...x, pausedMs: x.pausedMs + Date.now() - x.pauseMark, pauseMark: null };
                  }),
                )
              }
            >
              {w.startedAt && !w.pauseMark ? t.pause : t.start}
            </button>
            <button
              className="edu-btn"
              type="button"
              onClick={() => setWatches((xs) => xs.map((x) => (x.id === w.id ? { ...x, startedAt: null, pausedMs: 0, pauseMark: null } : x)))}
            >
              {t.reset}
            </button>
          </div>
        );
      })}
      <button className="edu-btn" type="button" onClick={() => setWatches((xs) => [...xs, { id: uid("w"), name: String(xs.length + 1), startedAt: null, pausedMs: 0, pauseMark: null }])}>
        {t.timer.addWatch}
      </button>
      <button className="edu-btn" type="button" onClick={() => {
              window.dispatchEvent(new Event("eduars-classroom-fullscreen"));
              void document.documentElement.requestFullscreen?.();
            }}>
        {t.fullscreen}
      </button>
    </section>
  );
}

function RandomTimer() {
  const { t } = useClassroom();
  const [min, setMin] = useState(30);
  const [max, setMax] = useState(90);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [held, setHeld] = useState(0);
  const running = endsAt != null;
  const now = useNow(running);
  const remain = running ? remainingFromEnd(endsAt, now) : held;
  return (
    <section className="edu-stage">
      <div className="edu-row">
        <label>
          {t.timer.minTime}{" "}
          <input type="number" value={min} onChange={(e) => setMin(+e.target.value)} /> {t.timer.seconds}
        </label>
        <label>
          {t.timer.maxTime}{" "}
          <input type="number" value={max} onChange={(e) => setMax(+e.target.value)} /> {t.timer.seconds}
        </label>
      </div>
      <Clock ms={remain} label={remain === 0 && endsAt ? t.timer.done : t.timer.random} running={running} />
      <div className="edu-actions">
        <button
          className="edu-btn edu-btn-primary"
          type="button"
          onClick={() => {
            if (running) {
              setHeld(remain);
              setEndsAt(null);
            } else {
              const dur = held || randomDuration(min * 1000, max * 1000);
              setEndsAt(Date.now() + dur);
              setHeld(0);
            }
          }}
        >
          {running ? t.pause : t.start}
        </button>
        <button className="edu-btn" type="button" onClick={() => { setEndsAt(null); setHeld(0); }}>
          {t.reset}
        </button>
        <button className="edu-btn" type="button" onClick={() => {
              window.dispatchEvent(new Event("eduars-classroom-fullscreen"));
              void document.documentElement.requestFullscreen?.();
            }}>
          {t.fullscreen}
        </button>
      </div>
    </section>
  );
}

function IntervalTimer() {
  const { t } = useClassroom();
  const [work, setWork] = useState(25);
  const [rest, setRest] = useState(5);
  const [rounds, setRounds] = useState(4);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [pausedMs, setPausedMs] = useState(0);
  const [pauseMark, setPauseMark] = useState<number | null>(null);
  const running = startedAt != null && pauseMark == null;
  const now = useNow(running);
  const snap = intervalSnapshot({ workMs: work * 60000, restMs: rest * 60000, rounds }, startedAt, pauseMark ?? now, pausedMs);
  return (
    <section className="edu-stage">
      <div className="edu-row">
        <label>
          {t.timer.work} <input type="number" value={work} onChange={(e) => setWork(+e.target.value)} />
        </label>
        <label>
          {t.timer.rest} <input type="number" value={rest} onChange={(e) => setRest(+e.target.value)} />
        </label>
        <label>
          {t.timer.round} <input type="number" value={rounds} onChange={(e) => setRounds(+e.target.value)} />
        </label>
      </div>
      <h2>
        {t.timer.round} {snap.round} · {snap.phase === "work" ? t.timer.work : t.timer.rest}
      </h2>
      <Clock ms={snap.remainingMs} label={snap.done ? t.timer.done : snap.phase} running={running} />
      <div className="edu-actions">
        <button
          className="edu-btn edu-btn-primary"
          type="button"
          onClick={() => {
            if (startedAt == null) setStartedAt(Date.now());
            else if (pauseMark == null) setPauseMark(Date.now());
            else {
              setPausedMs((p) => p + Date.now() - pauseMark);
              setPauseMark(null);
            }
          }}
        >
          {running ? t.pause : t.start}
        </button>
        <button className="edu-btn" type="button" onClick={() => { setStartedAt(null); setPausedMs(0); setPauseMark(null); }}>
          {t.reset}
        </button>
        <button className="edu-btn" type="button" onClick={() => {
              window.dispatchEvent(new Event("eduars-classroom-fullscreen"));
              void document.documentElement.requestFullscreen?.();
            }}>
          {t.fullscreen}
        </button>
      </div>
    </section>
  );
}
