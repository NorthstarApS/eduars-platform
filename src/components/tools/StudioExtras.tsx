import { useEffect, useMemo, useState } from "react";
import { uid } from "../../lib/classroom/id";
import { NoiseMeter } from "../classroom/NoiseMeter";
import { RoomLobby } from "../classroom/RoomLobby";
import { useLessonLive } from "../classroom/LessonLive";
import { useClassroom } from "../classroom/state";
import type { PublicRoom } from "../../lib/classroom/rooms";
import { patchLiveRoom, resumeLiveRoom } from "../../lib/classroom/room-api";

export function NoiseTool() {
  const { t } = useClassroom();
  return (
    <div className="edu-main">
      <section className="edu-clay-stage">
        <img src="/illustrations/noise.jpg" alt="" width={160} height={160} />
        <h1>{t.noise.title}</h1>
        <NoiseMeter
          hint={t.noise.hint}
          denied={t.board.micDenied}
          startLabel={t.noise.start}
          stopLabel={t.noise.stop}
          quietLabel={t.noise.quiet}
          livelyLabel={t.noise.lively}
          loudLabel={t.noise.loud}
          unavailableLabel={t.noise.unavailable}
          requestingLabel={t.noise.requesting}
          stoppedLabel={t.noise.stopped}
        />
      </section>
    </div>
  );
}

export function TrafficTool() {
  const { t } = useClassroom();
  const [level, setLevel] = useState<"quiet" | "whisper" | "talk">("quiet");
  const label = level === "quiet" ? t.board.quiet : level === "whisper" ? t.board.whisper : t.board.talk;
  return (
    <div className="edu-main">
      <section className="edu-clay-stage" data-traffic={level}>
        <img src="/illustrations/traffic.jpg" alt="" width={160} height={160} />
        <h1>{t.traffic.title}</h1>
        <p className="edu-muted">{t.traffic.hint}</p>
        <div className="edu-traffic-stack">
          {(["quiet", "whisper", "talk"] as const).map((lv) => (
            <button
              key={lv}
              type="button"
              className="edu-traffic-lamp"
              data-level={lv}
              aria-pressed={level === lv}
              onClick={() => setLevel(lv)}
            />
          ))}
        </div>
        <p className="edu-traffic-word">{label}</p>
      </section>
    </div>
  );
}

export function ChecklistTool() {
  const { t, state, setState } = useClassroom();
  const items = state.checklist ?? [];
  const [draft, setDraft] = useState("");
  function save(next: typeof items) {
    setState((s) => ({ ...s, checklist: next }));
  }
  return (
    <div className="edu-main">
      <section className="edu-clay-stage">
        <img src="/illustrations/checklist.jpg" alt="" width={140} height={140} />
        <h1>{t.checklist.title}</h1>
        {items.length === 0 ? <p className="edu-muted">{t.checklist.empty}</p> : null}
        <ul className="edu-check-list">
          {items.map((item) => (
            <li key={item.id}>
              <label>
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() => save(items.map((x) => (x.id === item.id ? { ...x, done: !x.done } : x)))}
                />
                <input
                  className="edu-check-draft"
                  aria-label={t.checklist.edit}
                  value={item.text}
                  data-done={item.done}
                  onChange={(e) => save(items.map((x) => (x.id === item.id ? { ...x, text: e.target.value } : x)))}
                />
              </label>
              <button type="button" className="edu-btn" onClick={() => save(items.filter((x) => x.id !== item.id))}>
                ×
              </button>
            </li>
          ))}
        </ul>
        <form
          className="edu-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            save([...items, { id: uid("chk"), text: draft.trim(), done: false }]);
            setDraft("");
          }}
        >
          <input className="edu-check-draft" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t.checklist.placeholder} />
          <button className="edu-btn edu-btn-primary" type="submit">
            {t.checklist.add}
          </button>
        </form>
      </section>
    </div>
  );
}

export function TalkListTool() {
  const { t, present } = useClassroom();
  const [index, setIndex] = useState(0);
  const [spoken, setSpoken] = useState<string[]>([]);
  if (!present.length) return <p className="edu-main">{t.talk.empty}</p>;
  const current = present[index % present.length];
  return (
    <div className="edu-main">
      <section className="edu-clay-stage">
        <img src="/illustrations/talk.jpg" alt="" width={150} height={150} />
        <h1>{t.talk.title}</h1>
        <p className="edu-muted">{t.talk.current}</p>
        <p className="edu-talk-name">{current?.name}</p>
        <div className="edu-actions">
          <button
            className="edu-btn edu-btn-primary"
            type="button"
            onClick={() => {
              if (current) setSpoken((s) => (s.includes(current.id) ? s : [...s, current.id]));
              setIndex((i) => i + 1);
            }}
          >
            {t.talk.next}
          </button>
          <button className="edu-btn" type="button" onClick={() => setIndex((i) => i + 1)}>
            {t.talk.skip}
          </button>
          <button
            className="edu-btn"
            type="button"
            onClick={() => {
              setIndex(0);
              setSpoken([]);
            }}
          >
            {t.talk.reset}
          </button>
        </div>
        <p className="edu-muted">
          {t.talk.spoken}: {spoken.length} / {present.length}
        </p>
        <ul className="edu-student-list">
          {present.map((s) => (
            <li key={s.id} className="edu-chip" data-selected={s.id === current?.id}>
              {s.name}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function DiceTool() {
  const { t } = useClassroom();
  const [count, setCount] = useState(2);
  const [faces, setFaces] = useState<number[]>([1, 1]);
  const [history, setHistory] = useState<number[][]>([]);
  const total = faces.reduce((a, b) => a + b, 0);
  function roll() {
    const next = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * 6));
    setFaces(next);
    setHistory((h) => [next, ...h].slice(0, 8));
  }
  return (
    <div className="edu-main">
      <section className="edu-clay-stage">
        <img src="/illustrations/dice.jpg" alt="" width={150} height={150} />
        <h1>{t.dice.title}</h1>
        <label className="edu-field">
          {t.dice.count}
          <input
            type="number"
            min={1}
            max={6}
            value={count}
            onChange={(e) => {
              const n = Math.max(1, Math.min(6, Number(e.target.value) || 1));
              setCount(n);
              setFaces(Array.from({ length: n }, () => 1));
            }}
          />
        </label>
        <div className="edu-dice-row">
          {faces.map((face, i) => (
            <Die key={i} face={face} />
          ))}
        </div>
        <p className="edu-talk-name">
          {t.dice.total}: {total}
        </p>
        <button className="edu-btn edu-btn-primary" type="button" onClick={roll}>
          {t.dice.roll}
        </button>
        {history.length ? (
          <p className="edu-muted">
            {t.dice.history}: {history.map((h) => h.join("+")).join(" · ")}
          </p>
        ) : null}
      </section>
    </div>
  );
}

export function Die({ face }: { face: number }) {
  const pips: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  return (
    <div className="edu-die" aria-label={String(face)}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} data-on={pips[face]?.includes(i) ? "1" : "0"} />
      ))}
    </div>
  );
}

export function PollTool() {
  const { t } = useClassroom();
  const lesson = useLessonLive();
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [live, setLive] = useState<PublicRoom | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (lesson) return;
    let cancelled = false;
    try {
      const raw = localStorage.getItem("eduars.live.poll") ?? sessionStorage.getItem("eduars.live.poll");
      if (raw) {
        setOpen(true);
        return;
      }
    } catch {
      /* private mode */
    }
    void resumeLiveRoom({ data: { kind: "poll" } })
      .then((remote) => {
        if (!cancelled && remote.ok) setOpen(true);
      })
      .catch(() => {
        /* resume is optional when no live poll exists */
      });
    return () => {
      cancelled = true;
    };
  }, [lesson]);
  useEffect(() => {
    if (lesson?.room) setLive(lesson.room);
  }, [lesson?.room]);
  useEffect(() => {
    if (!lesson?.handle || !open) return;
    const cleanOptions = options.map((opt) => opt.trim()).filter(Boolean);
    if (!question.trim() || cleanOptions.length < 2) return;
    void patchLiveRoom({
      data: {
        code: lesson.handle.code,
        teacherToken: lesson.handle.teacherToken,
        payload: {
          activity: "poll",
          question: question.trim(),
          options: cleanOptions,
          className: lesson.className,
          lessonTitle: lesson.lessonTitle,
        },
      },
    });
  }, [lesson?.handle, lesson?.className, lesson?.lessonTitle, open, options, question]);
  const votes = useMemo(() => {
    const source = Array.isArray(live?.payload.options) ? (live?.payload.options as string[]) : options;
    const counts = source.map(() => 0);
    const latest = new Map<string, number>();
    for (const ev of live?.events ?? []) {
      if (ev.type !== "vote") continue;
      const studentId = String(ev.body.studentId ?? "");
      const i = Number(ev.body.option);
      if (!studentId || i < 0 || i >= counts.length) continue;
      latest.set(studentId, i);
    }
    for (const i of latest.values()) counts[i] += 1;
    return counts;
  }, [live, options]);
  const shownOptions = Array.isArray(live?.payload.options) ? (live.payload.options as string[]) : options;
  const shownQuestion = typeof live?.payload.question === "string" && live.payload.question ? live.payload.question : question;
  const total = votes.reduce((a, b) => a + b, 0);

  if (open) {
    return (
      <div className="edu-main edu-live-play">
        {lesson ? (
          <section className="edu-panel keep">
            <p>
              {t.live.studentsHere} ({lesson.room?.students.length ?? 0})
            </p>
          </section>
        ) : (
          <RoomLobby
            kind="poll"
            compact
            autoStart
            payload={{ question, options }}
            onRoom={(room) => {
              setLive(room);
              if (!room) setOpen(false);
            }}
          />
        )}
        <section className="edu-clay-stage">
          <h1>{shownQuestion || t.poll.title}</h1>
          {shownOptions.map((opt, i) => (
            <div key={i} className="edu-poll-bar">
              <strong>{opt}</strong>
              <div>
                <span style={{ width: `${total ? (votes[i] / total) * 100 : 0}%` }} />
              </div>
              <em>
                {t.poll.votes}: {votes[i]}
              </em>
            </div>
          ))}
        </section>
      </div>
    );
  }

  return (
    <div className="edu-main">
      <section className="edu-clay-stage">
        <img src="/illustrations/poll.jpg" alt="" width={150} height={150} />
        <h1>{t.poll.title}</h1>
        <label className="edu-field">
          {t.poll.question}
          <input value={question} onChange={(e) => setQuestion(e.target.value)} />
        </label>
        {options.map((opt, i) => (
          <label key={i} className="edu-field">
            {t.poll.option} {i + 1}
            <input value={opt} onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} />
          </label>
        ))}
        <button className="edu-btn" type="button" onClick={() => setOptions([...options, ""])}>
          {t.poll.addOption}
        </button>
        <button
          className="edu-btn edu-btn-primary"
          type="button"
          disabled={!question.trim() || options.filter((o) => o.trim()).length < 2}
          onClick={() => setOpen(true)}
        >
          {t.poll.open}
        </button>
      </section>
    </div>
  );
}

export function WordCloudTool() {
  const { t } = useClassroom();
  const lesson = useLessonLive();
  const [prompt, setPrompt] = useState("");
  const [live, setLive] = useState<PublicRoom | null>(null);
  const words = useMemo(() => {
    const bag = new Map<string, number>();
    for (const ev of live?.events ?? []) {
      if (ev.type !== "word") continue;
      const w = String(ev.body.text ?? "")
        .trim()
        .toLowerCase();
      if (!w) continue;
      bag.set(w, (bag.get(w) ?? 0) + 1);
    }
    return [...bag.entries()].sort((a, b) => b[1] - a[1]);
  }, [live]);
  const max = words[0]?.[1] ?? 1;
  useEffect(() => {
    if (lesson?.room) setLive(lesson.room);
  }, [lesson?.room]);
  useEffect(() => {
    if (!lesson?.handle) return;
    void patchLiveRoom({
      data: {
        code: lesson.handle.code,
        teacherToken: lesson.handle.teacherToken,
        payload: {
          activity: "cloud",
          prompt: prompt.trim() || t.cloud.prompt,
          className: lesson.className,
          lessonTitle: lesson.lessonTitle,
        },
      },
    });
  }, [lesson?.handle, lesson?.className, lesson?.lessonTitle, prompt, t.cloud.prompt]);
  return (
    <div className="edu-main edu-live-play">
      <aside>
        <section className="edu-panel keep">
          <h1>{t.cloud.title}</h1>
          <label className="edu-field">
            {t.cloud.prompt}
            <input value={prompt} onChange={(e) => setPrompt(e.target.value)} />
          </label>
        </section>
        {lesson ? (
          <section className="edu-panel keep">
            <p>
              {t.live.studentsHere} ({lesson.room?.students.length ?? 0})
            </p>
          </section>
        ) : (
          <RoomLobby kind="cloud" compact autoStart payload={{ prompt }} onRoom={setLive} />
        )}
      </aside>
      <section className="edu-clay-stage edu-cloud">
        {words.length === 0 ? (
          <div className="edu-empty-clay">
            <img src="/illustrations/cloud.jpg" alt="" width={140} height={140} />
            <p className="edu-muted">{t.cloud.empty}</p>
          </div>
        ) : null}
        {words.map(([word, n]) => (
          <span key={word} style={{ fontSize: `${1.1 + (n / max) * 2.4}rem` }}>
            {word}
          </span>
        ))}
      </section>
    </div>
  );
}

export function ExitTicketTool() {
  const { t } = useClassroom();
  const lesson = useLessonLive();
  const [prompt, setPrompt] = useState(t.exit.defaultPrompt);
  const [live, setLive] = useState<PublicRoom | null>(null);
  const answers = (live?.events ?? []).filter((e) => e.type === "exit");

  useEffect(() => {
    if (lesson?.room) setLive(lesson.room);
  }, [lesson?.room]);

  useEffect(() => {
    if (!lesson?.handle) return;
    void patchLiveRoom({
      data: {
        code: lesson.handle.code,
        teacherToken: lesson.handle.teacherToken,
        payload: { activity: "exit", prompt, className: lesson.className, lessonTitle: lesson.lessonTitle },
      },
    });
  }, [lesson?.handle, lesson?.className, lesson?.lessonTitle, prompt]);

  return (
    <div className="edu-main edu-live-play">
      <aside>
        <section className="edu-panel keep">
          <h1>{t.exit.title}</h1>
          <label className="edu-field">
            {t.exit.prompt}
            <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} />
          </label>
        </section>
        {lesson ? (
          <section className="edu-panel keep">
            <p>
              {t.live.studentsHere} ({lesson.room?.students.length ?? 0})
            </p>
          </section>
        ) : (
          <RoomLobby kind="exit" compact autoStart payload={{ prompt }} onRoom={setLive} />
        )}
      </aside>
      <section className="edu-clay-stage">
        <img src="/illustrations/exit.jpg" alt="" width={96} height={96} />
        <h2>{t.exit.answers}</h2>
        {answers.length === 0 ? <p className="edu-muted">{t.exit.empty}</p> : null}
        <div className="edu-wall">
          {answers.map((ev, i) => (
            <article key={`${ev.at}-${i}`} className="edu-note" style={{ background: "#fde68a" }}>
              <strong>{String(ev.body.author ?? "")}</strong>
              <p>{String(ev.body.text ?? "")}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
