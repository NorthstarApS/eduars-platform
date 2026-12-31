import { useEffect, useRef, useState } from "react";
import { dayPlanStorageKey, dayPlanToRestore, emptyDayPlanRun } from "../../lib/classroom/dayplan";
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
import { fireTimerAlert, playTimerCue, subscribeTimerSound, unlockTimerAudio, type TimerSoundRecord } from "../../lib/classroom/timer-alert";
import { I18N_LANGS, messages } from "../../lib/classroom/i18n";
import { fingerprintGroups, groupsForStations, namedTeams, savedStationPlanToRestore, stationPlanFromGroups, stationTimingToRestore } from "../../lib/classroom/stations";
import type { DayPlan, StationPlan, StationTiming } from "../../lib/classroom/storage";
import { setMode, useClassroom } from "../classroom/state";
import { ToolSplit } from "../classroom/ToolSplit";

function draftFromRemain(ms: number) {
  const total = Math.max(0, Math.round(ms / 1000));
  return { min: Math.floor(total / 60), sec: total % 60 };
}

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
  fireTimerAlert(text, lang, on);
}

function useTimerSound() {
  const [sound, setSound] = useState<TimerSoundRecord | null>(null);
  useEffect(() => subscribeTimerSound(setSound), []);
  return sound;
}

function useCatchUpMark(active: boolean) {
  const [caughtUpAt, setCaughtUpAt] = useState<number | null>(null);
  useEffect(() => {
    if (!active) return;
    const mark = () => {
      if (document.visibilityState === "visible") setCaughtUpAt(Date.now());
    };
    document.addEventListener("visibilitychange", mark);
    window.addEventListener("pageshow", mark);
    document.addEventListener("resume", mark);
    return () => {
      document.removeEventListener("visibilitychange", mark);
      window.removeEventListener("pageshow", mark);
      document.removeEventListener("resume", mark);
    };
  }, [active]);
  return caughtUpAt;
}

function SoundProbe({ sound }: { sound: TimerSoundRecord | null }) {
  // Measured values for tests. They mean nothing to a teacher, so they are not shown.
  return (
    <p
      hidden
      data-timer-sound={sound?.kind ?? ""}
      data-timer-sound-at={sound?.at ?? ""}
      data-timer-sound-peak={sound ? sound.peak.toFixed(4) : ""}
      data-timer-sound-beep={sound ? (sound.beep ? "true" : "false") : ""}
    />
  );
}

function kindFromHash(): TimerKind {
  if (typeof window === "undefined") return "countdown";
  const hash = window.location.hash.replace(/^#/, "").toLowerCase();
  if (hash === "dagsplan" || hash === "schedule" || hash === "dayplan") return "schedule";
  if (hash === "stationer" || hash === "stations") return "stations";
  if (hash === "stopur" || hash === "stopwatch") return "stopwatch";
  if (hash === "random" || hash === "tilfaeldig") return "random";
  if (hash === "interval") return "interval";
  return "countdown";
}

function hashForKind(kind: TimerKind) {
  if (kind === "schedule") return "dagsplan";
  if (kind === "stations") return "stationer";
  if (kind === "countdown") return "";
  return kind;
}

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, 200);
    let worker: Worker | null = null;
    let workerUrl: string | null = null;
    try {
      workerUrl = URL.createObjectURL(
        new Blob(["setInterval(function(){ postMessage(Date.now()); }, 200);"], { type: "text/javascript" }),
      );
      worker = new Worker(workerUrl);
      worker.onmessage = () => tick();
    } catch {
      worker = null;
    }
    const onVis = () => tick();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onVis);
    window.addEventListener("pageshow", onVis);
    document.addEventListener("resume", onVis);
    return () => {
      window.clearInterval(id);
      worker?.terminate();
      if (workerUrl) URL.revokeObjectURL(workerUrl);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onVis);
      window.removeEventListener("pageshow", onVis);
      document.removeEventListener("resume", onVis);
    };
  }, [active]);
  return now;
}

export function TimerStudio() {
  const { t, state, present } = useClassroom();
  const [kind, setKind] = useState<TimerKind>(() => kindFromHash());
  const tabs: TimerKind[] = ["countdown", "stations", "schedule", "stopwatch", "random", "interval"];
  useEffect(() => {
    const onHash = () => setKind(kindFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return (
    <div className="edu-main edu-timer-page" data-timer-kind={kind}>
      <div className="edu-tabs">
        {tabs.map((k) => (
          <button
            key={k}
            className="edu-pill"
            type="button"
            aria-pressed={kind === k}
            aria-label={t.timer[k]}
            onClick={() => {
              setKind(k);
              const next = hashForKind(k);
              const url = `${window.location.pathname}${window.location.search}${next ? `#${next}` : ""}`;
              window.history.replaceState(null, "", url);
            }}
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
    <div className="edu-clock-face" role="timer" data-running={running ? "true" : "false"} data-remain-ms={Math.max(0, Math.round(ms))} style={{ ["--edu-timer-progress" as string]: String(progress) }}>
      <div>
        <time className="edu-big-time">{formatMs(ms)}</time>
        <div className="edu-status" aria-live="polite">{label}</div>
      </div>
    </div>
  );
}

function Countdown({ speakLang }: { speakLang: string }) {
  const { t, state, setState } = useClassroom();
  const saved = state.teaching?.timer?.kind === "countdown" ? state.teaching.timer : undefined;
  const savedDraftMs = saved && !saved.running ? saved.remainMs : 5 * 60 * 1000;
  const savedDraft = draftFromRemain(savedDraftMs);
  const [min, setMin] = useState(savedDraft.min);
  const [sec, setSec] = useState(savedDraft.sec);
  const [endsAt, setEndsAt] = useState<number | null>(saved?.running && saved.endsAt ? saved.endsAt : null);
  const [remainHeld, setRemainHeld] = useState(savedDraftMs);
  const restored = Boolean(saved?.endsAt || (saved && saved.remainMs !== 5 * 60 * 1000));
  const [voice, setVoice] = useState(true);
  const running = endsAt != null;
  const now = useNow(running);
  const remain = running ? remainingFromEnd(endsAt, now) : remainHeld;
  const done = running && remain === 0;
  const spoke = useRef(false);
  const sound = useTimerSound();
  const caughtUpAt = useCatchUpMark(running);
  function persistCountdown(next: { endsAt: number | null; remainMs: number; running: boolean }) {
    setState((s) => ({
      ...s,
      teaching: {
        status: next.running ? (s.teaching?.status ?? "live") : (s.teaching?.status ?? "paused"),
        lessonId: s.teaching?.lessonId ?? null,
        classId: s.teaching?.classId ?? s.activeClassId,
        stepIndex: s.teaching?.stepIndex ?? 0,
        timer: {
          kind: "countdown",
          endsAt: next.endsAt,
          remainMs: next.remainMs,
          running: next.running,
          pausedAt: next.running ? null : Date.now(),
        },
      },
    }));
  }
  useEffect(() => {
    if (done && !spoke.current) {
      spoke.current = true;
      speak(t.timer.done, speakLang, voice);
    }
    if (!done) spoke.current = false;
  }, [done, speakLang, t.timer.done, voice]);
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible" && endsAt != null && remainingFromEnd(endsAt, Date.now()) === 0 && !spoke.current) {
        spoke.current = true;
        speak(t.timer.done, speakLang, voice);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [endsAt, speakLang, t.timer.done, voice]);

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
              if (!running) {
                const nextRemain = Math.max(0, (next * 60 + sec) * 1000);
                setRemainHeld(nextRemain);
                persistCountdown({ endsAt: null, remainMs: nextRemain, running: false });
              }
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
              if (!running) {
                const nextRemain = Math.max(0, (min * 60 + next) * 1000);
                setRemainHeld(nextRemain);
                persistCountdown({ endsAt: null, remainMs: nextRemain, running: false });
              }
            }}
          />
        </label>
        <label className="edu-row">
          <input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} />
          {t.timer.speakShift}
        </label>
        <p className="edu-muted">{t.timer.soundOn}</p>
        <button
          className="edu-btn"
          type="button"
          data-timer-sound-test=""
          onClick={() => {
            unlockTimerAudio();
            playTimerCue("test");
          }}
        >
          {t.timer.soundTest}
        </button>
        <SoundProbe sound={sound} />
      </aside>
      <section
        className="edu-stage edu-clay-stage edu-countdown-stage"
        data-timer-running={running ? "true" : "false"}
        data-timer-ends-at={endsAt ?? ""}
        data-timer-caught-up-at={caughtUpAt ?? ""}
        data-timer-done={done ? "true" : "false"}
      >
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
              unlockTimerAudio();
              if (running) {
                setRemainHeld(remain);
                setEndsAt(null);
                persistCountdown({ endsAt: null, remainMs: remain, running: false });
                playTimerCue("pause");
              } else {
                const base = remainHeld || (min * 60 + sec) * 1000;
                const nextEnd = Date.now() + Math.max(0, base);
                setEndsAt(nextEnd);
                persistCountdown({ endsAt: nextEnd, remainMs: base, running: true });
                playTimerCue("start");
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
              if (running && endsAt) {
                const nextEnd = endsAt + extra;
                setEndsAt(nextEnd);
                persistCountdown({ endsAt: nextEnd, remainMs: remain + extra, running: true });
              } else {
                const nextRemain = remainHeld + extra;
                setRemainHeld(nextRemain);
                persistCountdown({ endsAt: null, remainMs: nextRemain, running: false });
              }
            }}
          >
            {t.timer.plusMin}
          </button>
          <button
            className="edu-btn"
            type="button"
            onClick={() => {
              const nextRemain = (min * 60 + sec) * 1000;
              setEndsAt(null);
              setRemainHeld(nextRemain);
              persistCountdown({ endsAt: null, remainMs: nextRemain, running: false });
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
      // Names and groups are changed without touching the times.
      const next = { ...plan, timing: plan.timing ?? prev?.timing };
      if (prev && JSON.stringify(prev) === JSON.stringify(next)) return s;
      return { ...s, stationPlans: { ...(s.stationPlans ?? {}), [cls.id]: next } };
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
    const plan = savedStationPlanToRestore(savedPlan, classGroups, groupKey);
    if (plan) {
      const restoredNames = plan.teamIds.some((team) => team.length)
        ? namedTeams(cls, plan.teamIds)
        : plan.teamNames;
      applyTeams(plan.count, restoredNames, plan.stationNames.length ? plan.stationNames : undefined);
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
  const timing: StationTiming = { stationSec: stMin * 60 + stSec, transitionSec: trMin * 60 + trSec, startedAt, pausedMs, pauseMark, extraMs: extra };
  const timingKey = JSON.stringify(Object.values(timing));
  /** What the saved plan should look like on screen before changes here are saved again. */
  const waitingFor = useRef<string | null>(null);
  const timingClass = useRef<string | null>(null);

  function currentPlan(patch: Partial<StationPlan>): StationPlan {
    return {
      count,
      teamIds: savedPlan?.teamIds ?? classGroups,
      teamNames: teams,
      stationNames,
      source: savedPlan?.source ?? (classGroups.length ? resolved.source : "manual"),
      savedId: savedPlan?.savedId ?? resolved.savedId,
      fingerprint: savedPlan?.fingerprint ?? groupKey,
      ...patch,
    };
  }

  function changeCount(next: number) {
    setCount(next);
    persistPlan(currentPlan({ count: next }));
  }

  useEffect(() => {
    if (!ready || !cls || timingClass.current === cls.id) return;
    const first = timingClass.current === null;
    timingClass.current = cls.id;
    const restored = stationTimingToRestore(savedPlan?.timing, Date.now()) ?? (first ? timing : { ...timing, startedAt: null, pausedMs: 0, pauseMark: null, extraMs: 0 });
    setStMin(Math.floor(restored.stationSec / 60));
    setStSec(restored.stationSec % 60);
    setTrMin(Math.floor(restored.transitionSec / 60));
    setTrSec(restored.transitionSec % 60);
    setStartedAt(restored.startedAt);
    setPausedMs(restored.pausedMs);
    setPauseMark(restored.pauseMark);
    setExtra(restored.extraMs);
    const { stationSec, transitionSec, startedAt: at, pausedMs: paused, pauseMark: mark, extraMs } = restored;
    waitingFor.current = JSON.stringify([stationSec, transitionSec, at, paused, mark, extraMs]);
  }, [ready, cls?.id]);

  useEffect(() => {
    if (!ready || !cls || timingClass.current !== cls.id) return;
    if (waitingFor.current !== null) {
      if (waitingFor.current === timingKey) waitingFor.current = null;
      return;
    }
    persistPlan(currentPlan({ timing }));
  }, [ready, cls?.id, timingKey]);

  const [voice, setVoice] = useState(true);
  const running = startedAt != null && pauseMark == null;
  const now = useNow(running);
  const sound = useTimerSound();
  const caughtUpAt = useCatchUpMark(running);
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
    if (snap.inTransition && !lastShift.current) speak(t.timer.shift, state.uiLang, voice);
    lastShift.current = snap.inTransition;
  }, [snap.inTransition, t.timer.shift, voice]);

  return (
    <ToolSplit className="edu-timer-studio">
      <aside className="edu-panel">
        <h2>{t.timer.stations}</h2>
        <label className="edu-field">
          {t.timer.stationCount}
          <div className="edu-stepper">
            <button type="button" className="edu-iconbtn" onClick={() => changeCount(Math.max(1, count - 1))}>
              −
            </button>
            <strong>{count}</strong>
            <button type="button" className="edu-iconbtn" onClick={() => changeCount(Math.min(8, count + 1))}>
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
        <button
          className="edu-btn"
          type="button"
          data-timer-sound-test=""
          onClick={() => {
            unlockTimerAudio();
            playTimerCue("test");
          }}
        >
          {t.timer.soundTest}
        </button>
        <SoundProbe sound={sound} />
      </aside>
      <section
        className="edu-stage edu-clay-stage edu-station-stage"
        data-timer-running={running ? "true" : "false"}
        data-timer-caught-up-at={caughtUpAt ?? ""}
        data-station-round={snap.round}
      >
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
                key={`${i}-${a.station}`}
                className="edu-station-card"
                data-station-name={a.station}
                data-station-team={currentNames.join(", ")}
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
              unlockTimerAudio();
              if (startedAt == null) {
                setStartedAt(Date.now());
                setPausedMs(0);
                setPauseMark(null);
                playTimerCue("start");
              } else if (pauseMark == null) {
                setPauseMark(Date.now());
                playTimerCue("pause");
              } else {
                setPausedMs((p) => p + (Date.now() - pauseMark));
                setPauseMark(null);
                playTimerCue("start");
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
  const { t, cls, state, setState, ready } = useClassroom();
  const planKey = dayPlanStorageKey(cls?.id);
  const saved = dayPlanToRestore(state.dayPlans?.[planKey]);
  const [title, setTitle] = useState(saved?.title || t.timer.dayPlanTitle);
  const [blocks, setBlocks] = useState<ScheduleBlock[]>(() => (saved?.blocks?.length ? saved.blocks : defaultScheduleBlocks(t.timer)));
  const [startedAt, setStartedAt] = useState<number | null>(saved?.run?.startedAt ?? null);
  const [pausedMs, setPausedMs] = useState(saved?.run?.pausedMs ?? 0);
  const [pauseMark, setPauseMark] = useState<number | null>(saved?.run?.pauseMark ?? null);
  const [savedNote, setSavedNote] = useState(false);
  const hydrated = useRef(false);
  useEffect(() => {
    setBlocks((cur) => (isDefaultScheduleTitles(cur) && !state.dayPlans?.[planKey] ? defaultScheduleBlocks(t.timer) : cur));
  }, [t.timer.blockGather, t.timer.blockWork, planKey, state.dayPlans]);
  useEffect(() => {
    if (!ready) return;
    const plan = dayPlanToRestore(state.dayPlans?.[planKey]);
    if (plan) {
      setTitle(plan.title || t.timer.dayPlanTitle);
      setBlocks(plan.blocks);
      setStartedAt(plan.run?.startedAt ?? null);
      setPausedMs(plan.run?.pausedMs ?? 0);
      setPauseMark(plan.run?.pauseMark ?? null);
    } else if (!hydrated.current) {
      setTitle(t.timer.dayPlanTitle);
      setBlocks(defaultScheduleBlocks(t.timer));
      setStartedAt(null);
      setPausedMs(0);
      setPauseMark(null);
    }
    hydrated.current = true;
  }, [ready, planKey, saved?.updatedAt]);
  const running = startedAt != null && pauseMark == null;
  const now = useNow(running);
  const sound = useTimerSound();
  const caughtUpAt = useCatchUpMark(running);
  const snap = scheduleSnapshot(blocks, startedAt, pauseMark ?? now, pausedMs);
  const done = snap.done && startedAt != null;
  const spoke = useRef(false);
  const lastIndex = useRef(snap.index);
  useEffect(() => {
    if (done && !spoke.current) {
      spoke.current = true;
      speak(t.timer.done, state.uiLang, true);
    }
    if (!done) spoke.current = false;
  }, [done, state.uiLang, t.timer.done]);
  useEffect(() => {
    if (!running) {
      lastIndex.current = snap.index;
      return;
    }
    if (snap.index !== lastIndex.current) {
      lastIndex.current = snap.index;
      playTimerCue("alert");
    }
  }, [running, snap.index]);
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== "visible" || !running) return;
      const live = scheduleSnapshot(blocks, startedAt, Date.now(), pausedMs);
      if (live.done && !spoke.current) {
        spoke.current = true;
        speak(t.timer.done, state.uiLang, true);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pageshow", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pageshow", onVis);
    };
  }, [blocks, pausedMs, running, startedAt, state.uiLang, t.timer.done]);

  function persistPlan(next: { title?: string; blocks?: ScheduleBlock[]; run?: DayPlan["run"] }) {
    const nextTitle = next.title ?? title;
    const nextBlocks = next.blocks ?? blocks;
    const nextRun = next.run === undefined ? { startedAt, pausedMs, pauseMark } : next.run;
    const plan: DayPlan = {
      title: nextTitle,
      blocks: nextBlocks,
      updatedAt: Date.now(),
      run: nextRun,
    };
    setState((s) => {
      const prev = s.dayPlans?.[planKey];
      if (prev && JSON.stringify({ ...prev, updatedAt: 0 }) === JSON.stringify({ ...plan, updatedAt: 0 })) return s;
      return { ...s, dayPlans: { ...(s.dayPlans ?? {}), [planKey]: plan } };
    });
  }

  return (
    <ToolSplit className="edu-timer-studio">
      <aside className="edu-panel">
        <h2>{t.timer.schedule}</h2>
        <p className="edu-muted">{t.timer.dayPlanHint}</p>
        <label className="edu-field">
          {t.timer.dayPlanTitle}
          <input
            data-dayplan-title=""
            value={title}
            onChange={(e) => {
              const value = e.target.value;
              setTitle(value);
              persistPlan({ title: value });
            }}
          />
        </label>
        {blocks.map((b, i) => (
          <div key={b.id} className="edu-field edu-dayplan-block" data-dayplan-block={b.title}>
            <input
              value={b.title}
              aria-label={t.timer.dayPlanTitle}
              onChange={(e) => {
                const next = blocks.map((x, j) => (j === i ? { ...x, title: e.target.value } : x));
                setBlocks(next);
                persistPlan({ blocks: next });
              }}
            />
            <input
              type="number"
              min={1}
              value={Math.max(1, Math.round(b.durationMs / 60000))}
              onChange={(e) => {
                const minutes = Math.max(1, Number(e.target.value) || 1);
                const next = blocks.map((x, j) => (j === i ? { ...x, durationMs: minutes * 60000 } : x));
                setBlocks(next);
                persistPlan({ blocks: next });
              }}
            />
            <button
              className="edu-iconbtn"
              type="button"
              aria-label={t.timer.removeBlock}
              disabled={blocks.length <= 1}
              onClick={() => {
                const next = blocks.filter((_, j) => j !== i);
                setBlocks(next);
                persistPlan({ blocks: next, run: emptyDayPlanRun() });
                setStartedAt(null);
                setPausedMs(0);
                setPauseMark(null);
              }}
            >
              ×
            </button>
          </div>
        ))}
        <button
          className="edu-btn"
          type="button"
          onClick={() => {
            const next = [...blocks, { id: uid("b"), title: t.timer.addBlock, durationMs: 5 * 60000 }];
            setBlocks(next);
            persistPlan({ blocks: next });
          }}
        >
          {t.timer.addBlock}
        </button>
        <button
          className="edu-btn edu-btn-primary"
          type="button"
          onClick={() => {
            persistPlan({});
            setSavedNote(true);
          }}
        >
          {t.timer.saveDayPlan}
        </button>
        {savedNote || saved ? <p className="edu-muted">{t.timer.dayPlanSaved}</p> : null}
        <button
          className="edu-btn"
          type="button"
          data-timer-sound-test=""
          onClick={() => {
            unlockTimerAudio();
            playTimerCue("test");
          }}
        >
          {t.timer.soundTest}
        </button>
        <SoundProbe sound={sound} />
      </aside>
      <section
        className="edu-stage edu-clay-stage edu-schedule-stage"
        data-timer-running={running ? "true" : "false"}
        data-timer-caught-up-at={caughtUpAt ?? ""}
        data-dayplan-index={snap.index}
        data-dayplan-done={snap.done ? "true" : "false"}
      >
        <h2 className="edu-schedule-now" data-dayplan-now={snap.block?.title ?? ""}>
          {snap.block?.title}
        </h2>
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
              unlockTimerAudio();
              if (startedAt == null) {
                const run = { startedAt: Date.now(), pausedMs: 0, pauseMark: null };
                setStartedAt(run.startedAt);
                setPausedMs(0);
                setPauseMark(null);
                persistPlan({ run });
                playTimerCue("start");
              } else if (pauseMark == null) {
                const mark = Date.now();
                setPauseMark(mark);
                persistPlan({ run: { startedAt, pausedMs, pauseMark: mark } });
                playTimerCue("pause");
              } else {
                const nextPaused = pausedMs + Date.now() - pauseMark;
                setPausedMs(nextPaused);
                setPauseMark(null);
                persistPlan({ run: { startedAt, pausedMs: nextPaused, pauseMark: null } });
                playTimerCue("start");
              }
            }}
          >
            {running ? t.pause : t.start}
          </button>
          <button
            className="edu-btn"
            type="button"
            onClick={() => {
              setStartedAt(null);
              setPausedMs(0);
              setPauseMark(null);
              persistPlan({ run: emptyDayPlanRun() });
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
      <Clock ms={snap.remainingMs} label={snap.done ? t.timer.done : snap.phase === "work" ? t.timer.work : t.timer.rest} running={running} />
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
