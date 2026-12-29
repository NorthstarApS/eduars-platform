import { useEffect, useState } from "react";
import { PASSAGES, VEHICLES, accuracy, marksFor, progress, wpm } from "../../lib/classroom/typing";
import { localizePassages, vehicleLabel } from "../../lib/classroom/content-i18n";
import type { PublicRoom } from "../../lib/classroom/rooms";
import { finishedRaces } from "../../lib/classroom/live-results";
import { RoomLobby } from "../classroom/RoomLobby";
import { useClassroom } from "../classroom/state";
import { ToolSplit } from "../classroom/ToolSplit";

export function TypingRaceTool() {
  const { t, present, state, setState } = useClassroom();
  const passages = localizePassages(PASSAGES, state.uiLang);
  const [tab, setTab] = useState<"train" | "race" | "results">("train");
  const [student, setStudent] = useState("guest");
  const [level, setLevel] = useState<"short" | "medium" | "long">("medium");
  const [passageId, setPassageId] = useState(PASSAGES[2].id);
  const [vehicle, setVehicle] = useState(0);
  const [typed, setTyped] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [doneAt, setDoneAt] = useState<number | null>(null);
  const results = state.typingResults ?? [];
  const [live, setLive] = useState<PublicRoom | null>(null);
  const [now, setNow] = useState(Date.now());
  const passage = passages.find((p) => p.id === passageId && p.level === level) ?? passages.find((p) => p.level === level) ?? passages[0];
  const marks = marksFor(passage.text, typed);
  const pct = progress(passage.text, typed);
  const elapsed = (doneAt ?? (startedAt ? now : 0)) - (startedAt ?? 0);
  useEffect(() => {
    if (!startedAt || doneAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [startedAt, doneAt]);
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

  return (
    <ToolSplit className={`edu-main ${tab === "race" ? "edu-live-play" : ""}`} keep={tab === "race"}>
      <aside className="edu-panel keep">
        <h2>{t.typing.pick}</h2>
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
        <button
          className="edu-btn edu-btn-primary"
          type="button"
          onClick={() => {
            setTyped("");
            setStartedAt(Date.now());
            setDoneAt(null);
          }}
        >
          {t.typing.startRun}
        </button>
        {tab === "race" ? (
          <RoomLobby
            kind="typing"
            compact
            autoStart
            payload={{ text: passage.text, title: passage.title }}
            onRoom={setLive}
          />
        ) : null}
      </aside>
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
                  const ev = [...live.events].reverse().find((e) => e.type === "progress" && e.body.studentId === s.id);
                  return (
                    <li key={s.id} className="edu-chip">
                      {s.name}: {Math.round(Number(ev?.body.pct ?? 0) * 100)}%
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
            {results.length === 0 && !(live?.events.length) ? <p className="edu-muted">{t.typing.results}</p> : null}
            {results.map((r, i) => (
              <li key={i}>
                {r.name}: {r.wpm.toFixed(1)} {t.typing.wpm} · {Math.round(r.acc * 100)}%
              </li>
            ))}
            {(live?.students ?? []).map((s) => {
              const ev = [...(live?.events ?? [])].reverse().find((e) => e.type === "progress" && e.body.studentId === s.id);
              const pct = Number(ev?.body.pct ?? 0);
              const speed = Number(ev?.body.wpm ?? 0);
              if (ev?.body.done === true) return null;
              return (
                <li key={s.id}>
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
