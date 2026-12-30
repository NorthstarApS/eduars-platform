import { useEffect, useState } from "react";
import { PASSAGES, VEHICLES, accuracy, marksFor, progress, wpm } from "../../lib/classroom/typing";
import { localizePassages, vehicleLabel } from "../../lib/classroom/content-i18n";
import type { PublicRoom } from "../../lib/classroom/rooms";
import type { ClassSprint, ClassSprintWriting } from "../../lib/classroom/storage";
import { patchLiveRoom, resumeLiveRoom } from "../../lib/classroom/room-api";
import { finishedRaces } from "../../lib/classroom/live-results";
import { RoomLobby } from "../classroom/RoomLobby";
import { useLessonLive } from "../classroom/LessonLive";
import { useClassroom } from "../classroom/state";
import { ToolSplit } from "../classroom/ToolSplit";

function emptySprint(passageId = "", title = "", text = ""): ClassSprint {
  return { passageId, title, text, writings: [] };
}

function writingsFromRoom(room: PublicRoom | null): ClassSprintWriting[] {
  const latest = new Map<string, ClassSprintWriting>();
  for (const ev of room?.events ?? []) {
    if (ev.type !== "progress") continue;
    const text = String(ev.body.text ?? "").trim();
    if (!text) continue;
    const studentId = String(ev.body.studentId ?? "").trim();
    if (!studentId) continue;
    const student = room?.students.find((item) => item.id === studentId);
    latest.set(studentId, {
      id: studentId,
      studentId,
      author: student?.name ?? "",
      text,
      pct: Number.isFinite(Number(ev.body.pct)) ? Number(ev.body.pct) : 0,
      wpm: Number.isFinite(Number(ev.body.wpm)) ? Number(ev.body.wpm) : 0,
      acc: Number.isFinite(Number(ev.body.acc)) ? Number(ev.body.acc) : 0,
      at: ev.at,
    });
  }
  return [...latest.values()];
}

export function TypingRaceTool() {
  const { t, present, state, setState } = useClassroom();
  const lesson = useLessonLive();
  const passages = localizePassages(PASSAGES, state.uiLang);
  const saved = state.classSprint;
  const [tab, setTab] = useState<"train" | "race" | "results">(lesson ? "race" : "train");
  const [student, setStudent] = useState("guest");
  const [level, setLevel] = useState<"short" | "medium" | "long">("medium");
  const [passageId, setPassageId] = useState(saved?.passageId || PASSAGES[2].id);
  const [vehicle, setVehicle] = useState(0);
  const [typed, setTyped] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [doneAt, setDoneAt] = useState<number | null>(null);
  const results = state.typingResults ?? [];
  const [live, setLive] = useState<PublicRoom | null>(null);
  const [standalone, setStandalone] = useState<{ code: string; teacherToken: string } | null>(null);
  const [now, setNow] = useState(Date.now());
  const passage = passages.find((p) => p.id === passageId && p.level === level) ?? passages.find((p) => p.level === level) ?? passages[0];
  const marks = marksFor(passage.text, typed);
  const pct = progress(passage.text, typed);
  const elapsed = (doneAt ?? (startedAt ? now : 0)) - (startedAt ?? 0);

  useEffect(() => {
    if (saved?.passageId) setPassageId(saved.passageId);
  }, [saved?.passageId]);

  useEffect(() => {
    if (!startedAt || doneAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [startedAt, doneAt]);

  useEffect(() => {
    if (lesson) return;
    let cancelled = false;
    void resumeLiveRoom({ data: { kind: "typing" } })
      .then((remote) => {
        if (!cancelled && remote.ok) {
          setLive(remote.room);
          setStandalone({ code: remote.code, teacherToken: remote.teacherToken });
        }
      })
      .catch(() => {
        /* resume is optional when no live typing room exists */
      });
    return () => {
      cancelled = true;
    };
  }, [lesson]);

  useEffect(() => {
    if (lesson?.room) setLive(lesson.room);
  }, [lesson?.room]);

  useEffect(() => {
    if (!lesson) return;
    const resetOverlay = () => {
      const overlay = document.querySelector(".edu-board-overlay-body");
      if (overlay instanceof HTMLElement) overlay.scrollTop = 0;
    };
    resetOverlay();
    const id = window.requestAnimationFrame(resetOverlay);
    return () => window.cancelAnimationFrame(id);
  }, [lesson, saved?.writings.length]);

  const liveHandle = lesson?.handle ?? standalone;
  const shownText = passage.text;
  const shownTitle = passage.title;

  useEffect(() => {
    const room = lesson?.room ?? live;
    if (!room) return;
    const incoming = writingsFromRoom(room);
    if (!incoming.length) return;
    setState((current) => {
      const sprint = current.classSprint ?? emptySprint(passage.id, passage.title, passage.text);
      const byStudent = new Map(sprint.writings.map((writing) => [writing.studentId || writing.id, writing]));
      let changed = false;
      for (const writing of incoming) {
        const prev = byStudent.get(writing.studentId);
        if (prev && prev.text === writing.text && prev.at === writing.at) continue;
        byStudent.set(writing.studentId, writing);
        changed = true;
      }
      if (!changed && current.classSprint) return current;
      return {
        ...current,
        classSprint: {
          ...sprint,
          passageId: sprint.passageId || passage.id,
          title: sprint.title || passage.title,
          text: sprint.text || passage.text,
          writings: [...byStudent.values()],
        },
      };
    });
  }, [lesson?.room, live, passage.id, passage.text, passage.title, setState]);

  useEffect(() => {
    setState((current) => {
      const sprint = current.classSprint ?? emptySprint(passage.id, passage.title, passage.text);
      if (sprint.passageId === passage.id && sprint.text === passage.text && sprint.title === passage.title) {
        return current.classSprint ? current : { ...current, classSprint: sprint };
      }
      return {
        ...current,
        classSprint: { ...sprint, passageId: passage.id, title: passage.title, text: passage.text },
      };
    });
  }, [passage.id, passage.text, passage.title, setState]);

  useEffect(() => {
    if (!liveHandle) return;
    void patchLiveRoom({
      data: {
        code: liveHandle.code,
        teacherToken: liveHandle.teacherToken,
        payload: {
          activity: "typing",
          text: shownText,
          title: shownTitle,
          className: lesson?.className ?? "",
          lessonTitle: lesson?.lessonTitle ?? "",
        },
      },
    });
  }, [liveHandle, lesson?.className, lesson?.lessonTitle, shownText, shownTitle]);

  const correct = marks.filter((m) => m === "ok").length;
  const speed = startedAt ? wpm(correct, Math.max(1, elapsed)) : 0;
  const acc = accuracy(correct, typed.length);
  // The room closes on its own after a while. The finished results belong in the teacher's saved work.
  useEffect(() => {
    if (!live || !finishedRaces(live, results).length) return;
    setState((s) => {
      const fresh = finishedRaces(live, s.typingResults ?? []);
      return fresh.length ? { ...s, typingResults: [...fresh, ...(s.typingResults ?? [])].slice(0, 200) } : s;
    });
  }, [live, results, setState]);
  const texts = passages.filter((p) => p.level === level);
  const writings = saved?.writings?.length ? saved.writings : writingsFromRoom(live);

  function onType(value: string) {
    if (!startedAt) setStartedAt(Date.now());
    if (doneAt) return;
    setTyped(value);
    if (value === passage.text) {
      const end = Date.now();
      setDoneAt(end);
      const name = present.find((s) => s.id === student)?.name ?? t.typing.guest;
      setState((s) => ({
        ...s,
        typingResults: [{ name, wpm: wpm(passage.text.length, end - (startedAt ?? end)), acc: 1 }, ...(s.typingResults ?? [])].slice(0, 200),
      }));
    }
  }

  const setup = (
    <aside className="edu-panel keep">
      <h2 className={lesson ? "sr-only" : undefined}>{t.typing.pick}</h2>
      {lesson ? null : (
        <label className="edu-field">
          {t.typing.student}
          <select value={student} onChange={(e) => setStudent(e.target.value)}>
            <option value="guest">{t.typing.guest}</option>
            {present.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="edu-field">
        {t.typing.level}
        <select
          value={level}
          onChange={(e) => {
            const next = e.target.value as typeof level;
            setLevel(next);
            const first = passages.find((p) => p.level === next);
            if (first) setPassageId(first.id);
            setTyped("");
            setStartedAt(null);
            setDoneAt(null);
          }}
        >
          <option value="short">{t.typing.short}</option>
          <option value="medium">{t.typing.medium}</option>
          <option value="long">{t.typing.long}</option>
        </select>
      </label>
      <label className="edu-field">
        {t.typing.text}
        <select
          data-sprint-passage="1"
          value={passageId}
          onChange={(e) => {
            setPassageId(e.target.value);
            setTyped("");
            setStartedAt(null);
            setDoneAt(null);
          }}
        >
          {texts.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      </label>
      {lesson ? null : (
        <label className="edu-field">
          {t.typing.opponent}
          <select value={vehicle} onChange={(e) => setVehicle(Number(e.target.value))}>
            {VEHICLES.map((v, i) => (
              <option key={v.id} value={i}>
                {vehicleLabel(v.id, state.uiLang, v.label)}
              </option>
            ))}
          </select>
        </label>
      )}
      <button
        className="edu-btn edu-btn-primary"
        data-sprint-start="1"
        type="button"
        onClick={() => {
          setTyped("");
          setStartedAt(Date.now());
          setDoneAt(null);
          if (lesson) setTab("race");
        }}
      >
        {t.typing.startRun}
      </button>
      {lesson ? (
        <p className="edu-muted">
          {t.live.studentsHere} ({lesson.room?.students.length ?? 0})
        </p>
      ) : tab === "race" ? (
        <RoomLobby
          kind="typing"
          compact
          autoStart
          payload={{ text: passage.text, title: passage.title }}
          onRoom={(room, handle) => {
            setLive(room);
            setStandalone(handle);
          }}
        />
      ) : null}
    </aside>
  );

  const writingCards = (
    <section className="edu-clay-stage edu-sprint-writings" data-sprint-writings="1">
      <h2>{t.typing.writings ?? "Indsendte tekster"}</h2>
      {writings.length === 0 ? <p className="edu-muted">{t.typing.emptyWritings ?? "Ingen tekster endnu."}</p> : null}
      <div className="edu-wall">
        {writings.map((writing) => (
          <article key={writing.id} className="edu-note" data-sprint-writing={writing.id} style={{ background: "#dcecf9" }}>
            <strong>{writing.author || writing.studentId}</strong>
            <p>{writing.text}</p>
          </article>
        ))}
      </div>
    </section>
  );

  if (lesson) {
    return (
      <div className="edu-main edu-sprint-lesson" data-sprint-tool="1">
        {setup}
        {writingCards}
      </div>
    );
  }

  return (
    <ToolSplit className={`edu-main ${tab === "race" ? "edu-live-play" : ""}`} keep={tab === "race"}>
      {setup}
      <section>
        <div className="edu-tabs">
          <button className="edu-pill" type="button" aria-selected={tab === "train"} onClick={() => setTab("train")}>
            {t.typing.train}
          </button>
          <button className="edu-pill" type="button" aria-selected={tab === "race"} onClick={() => setTab("race")}>
            {t.typing.race}
          </button>
          <button className="edu-pill" type="button" aria-selected={tab === "results"} onClick={() => setTab("results")}>
            {t.typing.results}
          </button>
        </div>
        {writingCards}
        {tab !== "results" ? (
          <div className="edu-stage edu-typing-sky">
            <div className="edu-track" aria-label={t.typing.track}>
              <span className="edu-track-start">{t.typing.startLine}</span>
              <span className="edu-track-finish">{t.typing.finish}</span>
              <span className="edu-track-lane" />
              <img
                className="edu-vehicle edu-racer"
                src="/illustrations/eduars-racer.svg"
                alt=""
                style={{ left: `calc(${pct * 82}% + 8px)` }}
              />
              <div className="edu-track-progress" aria-label={t.typing.progress}>
                <span style={{ width: `${Math.round(pct * 100)}%` }} />
                <strong>{Math.round(pct * 100)}%</strong>
              </div>
              {tab === "race"
                ? (live?.students ?? []).map((s, i) => {
                    const ev = [...(live?.events ?? [])].reverse().find((e) => e.type === "progress" && e.body.studentId === s.id);
                    const livePct = Number(ev?.body.pct ?? 0);
                    return (
                      <img
                        key={s.id}
                        className="edu-vehicle"
                        src={VEHICLES[(vehicle + 1 + i) % VEHICLES.length].src}
                        alt=""
                        title={s.name}
                        style={{ left: `calc(${livePct * 82}% + 8px)`, opacity: 0.85, bottom: 8 + i * 18, width: 88, height: 88 }}
                      />
                    );
                  })
                : null}
              {tab === "race" && live && live.students.length === 0 ? <p className="edu-muted">{t.live.studentsHere} (0)</p> : null}
            </div>
            {tab === "race" && live ? (
              <ul className="edu-student-list">
                {live.students.map((s) => {
                  const writing = writings.find((item) => item.studentId === s.id);
                  return (
                    <li key={s.id} className="edu-chip">
                      {s.name}: {writing?.text ? writing.text : `${Math.round(Number(writing?.pct ?? 0) * 100)}%`}
                    </li>
                  );
                })}
              </ul>
            ) : null}
            <h2>
              {passage.title} <small className="edu-muted">{passage.text.length}</small>
            </h2>
            <p className="edu-typed" aria-hidden="true">
              {Array.from(passage.text).map((ch, i) => (
                <span key={i} data-m={marks[i]}>
                  {ch}
                </span>
              ))}
            </p>
            <textarea
              aria-label={t.typing.text}
              value={typed}
              onChange={(e) => onType(e.target.value)}
              rows={4}
              style={{ width: "100%", font: "inherit", marginTop: 12 }}
            />
            <p className="edu-muted">{t.typing.hint}</p>
            <p>
              {speed.toFixed(1)} {t.typing.wpm} · {Math.round(acc * 100)}% {t.typing.acc}
            </p>
          </div>
        ) : (
          <ul className="edu-stage">
            {results.length === 0 && writings.length === 0 ? <p className="edu-muted">{t.typing.results}</p> : null}
            {results.map((r, i) => (
              <li key={i}>
                {r.name}: {r.wpm.toFixed(1)} {t.typing.wpm} · {Math.round(r.acc * 100)}%
              </li>
            ))}
            {writings.map((writing) => (
              <li key={writing.id}>
                {writing.author}: {writing.text}
              </li>
            ))}
            {(live?.students ?? []).map((s) => {
              const ev = [...(live?.events ?? [])].reverse().find((e) => e.type === "progress" && e.body.studentId === s.id);
              const pct = Number(ev?.body.pct ?? 0);
              const speed = Number(ev?.body.wpm ?? 0);
              if (ev?.body.done === true) return null;
              return (
                <li key={`progress-${s.id}`}>
                  {s.name}: {Math.round(pct * 100)}% · {speed.toFixed(1)} {t.typing.wpm}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </ToolSplit>
  );
}
