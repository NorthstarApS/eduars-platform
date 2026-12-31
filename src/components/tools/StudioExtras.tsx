import { useEffect, useMemo, useState } from "react";
import { uid } from "../../lib/classroom/id";
import { NoiseMeter } from "../classroom/NoiseMeter";
import { RoomLobby } from "../classroom/RoomLobby";
import { useLessonLive } from "../classroom/LessonLive";
import { useClassroom } from "../classroom/state";
import type { PublicRoom } from "../../lib/classroom/rooms";
import { patchLiveRoom, resumeLiveRoom } from "../../lib/classroom/room-api";
import { normalizeCloudWord, type ClassCloudWord, type ClassExitAnswer } from "../../lib/classroom/storage";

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
  const { t, state, setState } = useClassroom();
  const level = state.trafficLevel === "whisper" || state.trafficLevel === "talk" ? state.trafficLevel : "quiet";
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
              onClick={() => setState((s) => ({ ...s, trafficLevel: lv }))}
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

function pollVotesFromRoom(room: PublicRoom | null, optionCount: number) {
  const latest = new Map<string, { option: number; at: number }>();
  for (const ev of room?.events ?? []) {
    if (ev.type !== "vote") continue;
    const studentId = String(ev.body.studentId ?? "");
    const option = Number(ev.body.option);
    if (!studentId || !Number.isInteger(option) || option < 0 || option >= optionCount) continue;
    if (!latest.has(studentId)) latest.set(studentId, { option, at: ev.at });
  }
  return latest;
}

export function PollTool() {
  const { t, state, setState } = useClassroom();
  const lesson = useLessonLive();
  const saved = state.classPoll;
  const [question, setQuestion] = useState(saved?.question ?? "");
  const [options, setOptions] = useState(saved?.options?.length ? saved.options : ["", "", ""]);
  const [live, setLive] = useState<PublicRoom | null>(null);
  const [open, setOpen] = useState(Boolean(saved?.open));
  const [standalone, setStandalone] = useState<{ code: string; teacherToken: string } | null>(null);

  useEffect(() => {
    if (!saved?.open || !saved.question || saved.options.length < 2) return;
    setQuestion(saved.question);
    setOptions(saved.options);
    setOpen(true);
  }, [saved?.open, saved?.question, saved?.options.join("\u0001")]);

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
    if (!lesson) return;
    const resetOverlay = () => {
      const overlay = document.querySelector(".edu-board-overlay-body");
      if (overlay instanceof HTMLElement) overlay.scrollTop = 0;
    };
    resetOverlay();
    const id = window.requestAnimationFrame(resetOverlay);
    return () => window.cancelAnimationFrame(id);
  }, [lesson, open, saved?.votes.length]);

  const liveHandle = lesson?.handle ?? standalone;
  const cleanOptions = options.map((opt) => opt.trim()).filter(Boolean);
  const shownOptions = saved?.open && saved.options.length >= 2 ? saved.options : cleanOptions.length >= 2 ? cleanOptions : options;
  const shownQuestion = saved?.open && saved.question ? saved.question : question.trim() || t.poll.title;

  useEffect(() => {
    const room = lesson?.room ?? live;
    if (!room || !open) return;
    const optionCount = (saved?.options ?? cleanOptions).length;
    if (optionCount < 2) return;
    const incoming = pollVotesFromRoom(room, optionCount);
    if (!incoming.size) return;
    setState((current) => {
      const poll = current.classPoll;
      if (!poll?.open) return current;
      const known = new Set(poll.votes.map((vote) => vote.studentId));
      const nextVotes = [...poll.votes];
      for (const [studentId, vote] of incoming) {
        if (known.has(studentId)) continue;
        known.add(studentId);
        nextVotes.push({ studentId, option: vote.option, at: vote.at });
      }
      if (nextVotes.length === poll.votes.length) return current;
      return { ...current, classPoll: { ...poll, votes: nextVotes } };
    });
  }, [lesson?.room, live, open, saved?.options, cleanOptions, setState]);

  useEffect(() => {
    if (!liveHandle || !open) return;
    const publishOptions = (saved?.open ? saved.options : cleanOptions).map((opt) => opt.trim()).filter(Boolean);
    const publishQuestion = (saved?.open ? saved.question : question).trim();
    if (!publishQuestion || publishOptions.length < 2) return;
    void patchLiveRoom({
      data: {
        code: liveHandle.code,
        teacherToken: liveHandle.teacherToken,
        payload: {
          activity: "poll",
          question: publishQuestion,
          options: publishOptions,
          className: lesson?.className ?? "",
          lessonTitle: lesson?.lessonTitle ?? "",
        },
      },
    });
  }, [liveHandle, lesson?.className, lesson?.lessonTitle, open, question, cleanOptions.join("\u0001"), saved?.open, saved?.question, saved?.options.join("\u0001")]);

  const votes = useMemo(() => {
    const counts = shownOptions.map(() => 0);
    const seen = new Set<string>();
    for (const vote of saved?.votes ?? []) {
      if (seen.has(vote.studentId) || vote.option < 0 || vote.option >= counts.length) continue;
      seen.add(vote.studentId);
      counts[vote.option] += 1;
    }
    for (const [studentId, vote] of pollVotesFromRoom(live, counts.length)) {
      if (seen.has(studentId)) continue;
      seen.add(studentId);
      counts[vote.option] += 1;
    }
    return counts;
  }, [live, saved?.votes, shownOptions]);
  const total = votes.reduce((a, b) => a + b, 0);

  function openPoll() {
    const nextOptions = options.map((opt) => opt.trim()).filter(Boolean);
    const nextQuestion = question.trim();
    if (!nextQuestion || nextOptions.length < 2) return;
    setQuestion(nextQuestion);
    setOptions(nextOptions);
    setOpen(true);
    setState((current) => ({
      ...current,
      classPoll: {
        question: nextQuestion,
        options: nextOptions,
        open: true,
        votes: current.classPoll?.question === nextQuestion ? current.classPoll.votes : [],
      },
    }));
  }

  if (open) {
    return (
      <div className={`edu-main edu-live-play${lesson ? " edu-poll-lesson" : ""}`} data-poll-tool="1" data-poll-open="1">
        {lesson ? (
          <section className="edu-panel keep edu-poll-lesson-meta">
            <p>
              {t.live.studentsHere} ({lesson.room?.students.length ?? 0})
            </p>
          </section>
        ) : (
          <RoomLobby
            kind="poll"
            compact
            autoStart
            payload={{ activity: "poll", question: shownQuestion, options: shownOptions }}
            onRoom={(room, handle) => {
              setLive(room);
              setStandalone(handle);
              if (!room) setOpen(false);
            }}
          />
        )}
        <section className="edu-clay-stage edu-poll-stage" data-poll-results="1">
          <h1 data-poll-question="1">{shownQuestion || t.poll.title}</h1>
          {shownOptions.map((opt, i) => (
            <div key={i} className="edu-poll-bar" data-poll-option={i} data-poll-count={votes[i] ?? 0}>
              <strong>{opt}</strong>
              <div>
                <span style={{ width: `${total ? ((votes[i] ?? 0) / total) * 100 : 0}%` }} />
              </div>
              <em>
                {t.poll.votes}: {votes[i] ?? 0}
              </em>
            </div>
          ))}
          <p className="edu-poll-total" data-poll-total={total}>
            {t.poll.votes}: {total}
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className={`edu-main${lesson ? " edu-poll-lesson" : ""}`} data-poll-tool="1" data-poll-open="0">
      <section className="edu-clay-stage edu-poll-stage">
        {lesson ? null : <img src="/illustrations/poll.jpg" alt="" width={150} height={150} />}
        <h1 className={lesson ? "sr-only" : undefined}>{t.poll.title}</h1>
        <label className="edu-field">
          {t.poll.question}
          <textarea
            data-poll-question-input="1"
            rows={2}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
        </label>
        {options.map((opt, i) => (
          <label key={i} className="edu-field">
            {t.poll.option} {i + 1}
            <input
              data-poll-option-input={i}
              value={opt}
              onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))}
            />
          </label>
        ))}
        <button className="edu-btn" type="button" data-poll-add="1" onClick={() => setOptions([...options, ""])}>
          {t.poll.addOption}
        </button>
        <button
          className="edu-btn edu-btn-primary"
          type="button"
          data-poll-primary="1"
          disabled={!question.trim() || options.filter((o) => o.trim()).length < 2}
          onClick={() => openPoll()}
        >
          {t.poll.open}
        </button>
      </section>
    </div>
  );
}

function cloudWordId(studentId: string, at: number, text: string) {
  return `${studentId || "anon"}:${at}:${normalizeCloudWord(text)}`;
}

function cloudWordsFromRoom(room: PublicRoom | null): ClassCloudWord[] {
  const words: ClassCloudWord[] = [];
  for (const ev of room?.events ?? []) {
    if (ev.type !== "word") continue;
    const text = String(ev.body.text ?? "").trim();
    if (!text) continue;
    const studentId = String(ev.body.studentId ?? "");
    words.push({ id: cloudWordId(studentId, ev.at, text), studentId, text, at: ev.at });
  }
  return words;
}

function emptyCloud(prompt = "") {
  return { prompt, words: [] as ClassCloudWord[], hidden: [] as string[], removed: [] as string[] };
}

export function WordCloudTool() {
  const { t, state, setState } = useClassroom();
  const lesson = useLessonLive();
  const saved = state.classCloud;
  const [prompt, setPrompt] = useState(saved?.prompt ?? "");
  const [live, setLive] = useState<PublicRoom | null>(null);
  const [standalone, setStandalone] = useState<{ code: string; teacherToken: string } | null>(null);

  useEffect(() => {
    if (saved?.prompt) setPrompt(saved.prompt);
  }, [saved?.prompt]);

  useEffect(() => {
    if (lesson) return;
    let cancelled = false;
    void resumeLiveRoom({ data: { kind: "cloud" } })
      .then((remote) => {
        if (!cancelled && remote.ok) setLive(remote.room);
      })
      .catch(() => {
        /* resume is optional when no live cloud exists */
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
  }, [lesson, saved?.words.length, saved?.hidden.length, saved?.removed.length]);

  const liveHandle = lesson?.handle ?? standalone;
  const shownPrompt = prompt.trim() || saved?.prompt || t.cloud.prompt;

  useEffect(() => {
    const room = lesson?.room ?? live;
    if (!room) return;
    const incoming = cloudWordsFromRoom(room);
    if (!incoming.length) return;
    setState((current) => {
      const cloud = current.classCloud ?? emptyCloud(prompt.trim());
      const removed = new Set(cloud.removed);
      const known = new Set(cloud.words.map((word) => word.id));
      const nextWords = [...cloud.words];
      for (const word of incoming) {
        if (removed.has(normalizeCloudWord(word.text))) continue;
        if (known.has(word.id)) continue;
        known.add(word.id);
        nextWords.push(word);
      }
      if (nextWords.length === cloud.words.length && current.classCloud) return current;
      return { ...current, classCloud: { ...cloud, prompt: cloud.prompt || prompt.trim(), words: nextWords } };
    });
  }, [lesson?.room, live, prompt, setState]);

  useEffect(() => {
    const nextPrompt = prompt.trim();
    if (!nextPrompt && !saved) return;
    setState((current) => {
      const cloud = current.classCloud ?? emptyCloud(nextPrompt);
      if (cloud.prompt === nextPrompt) return current.classCloud ? current : { ...current, classCloud: cloud };
      return { ...current, classCloud: { ...cloud, prompt: nextPrompt } };
    });
  }, [prompt, saved, setState]);

  useEffect(() => {
    if (!liveHandle) return;
    void patchLiveRoom({
      data: {
        code: liveHandle.code,
        teacherToken: liveHandle.teacherToken,
        payload: {
          activity: "cloud",
          prompt: shownPrompt,
          hidden: saved?.hidden ?? [],
          removed: saved?.removed ?? [],
          className: lesson?.className ?? "",
          lessonTitle: lesson?.lessonTitle ?? "",
        },
      },
    });
  }, [liveHandle, lesson?.className, lesson?.lessonTitle, shownPrompt, saved?.hidden.join("\u0001"), saved?.removed.join("\u0001")]);

  const words = useMemo(() => {
    const bag = new Map<string, number>();
    const hidden = new Set(saved?.hidden ?? []);
    const removed = new Set(saved?.removed ?? []);
    const source = saved?.words?.length ? saved.words : cloudWordsFromRoom(live);
    for (const item of source) {
      const label = normalizeCloudWord(item.text);
      if (!label || hidden.has(label) || removed.has(label)) continue;
      bag.set(label, (bag.get(label) ?? 0) + 1);
    }
    return [...bag.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [live, saved?.words, saved?.hidden, saved?.removed]);
  const max = words[0]?.[1] ?? 1;
  const hiddenWords = saved?.hidden ?? [];

  function persistCloud(mutator: (cloud: NonNullable<typeof saved>) => NonNullable<typeof saved>) {
    setState((current) => {
      const cloud = current.classCloud ?? emptyCloud(prompt.trim());
      return { ...current, classCloud: mutator(cloud) };
    });
  }

  function hideWord(label: string) {
    persistCloud((cloud) => ({
      ...cloud,
      hidden: cloud.hidden.includes(label) ? cloud.hidden : [...cloud.hidden, label],
    }));
  }

  function showWord(label: string) {
    persistCloud((cloud) => ({
      ...cloud,
      hidden: cloud.hidden.filter((item) => item !== label),
    }));
  }

  function removeWord(label: string) {
    persistCloud((cloud) => ({
      ...cloud,
      hidden: cloud.hidden.filter((item) => item !== label),
      removed: cloud.removed.includes(label) ? cloud.removed : [...cloud.removed, label],
    }));
  }

  return (
    <div className={`edu-main${lesson ? " edu-cloud-lesson" : " edu-live-play"}`} data-cloud-tool="1">
      <aside>
        <section className="edu-panel keep">
          <h1 className={lesson ? "sr-only" : undefined}>{t.cloud.title}</h1>
          <label className="edu-field">
            {t.cloud.prompt}
            <textarea
              data-cloud-prompt-input="1"
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
          </label>
        </section>
        {lesson ? (
          <section className="edu-panel keep edu-cloud-lesson-meta">
            <p>
              {t.live.studentsHere} ({lesson.room?.students.length ?? 0})
            </p>
          </section>
        ) : (
          <RoomLobby
            kind="cloud"
            compact
            autoStart
            payload={{ activity: "cloud", prompt: shownPrompt }}
            onRoom={(room, handle) => {
              setLive(room);
              setStandalone(handle);
            }}
          />
        )}
        {hiddenWords.length ? (
          <section className="edu-panel keep" data-cloud-hidden-list="1">
            <p>{t.cloud.hidden}</p>
            {hiddenWords.map((label) => (
              <div key={label} className="edu-cloud-mod" data-cloud-hidden={label}>
                <strong>{label}</strong>
                <button className="edu-btn" type="button" data-cloud-show={label} onClick={() => showWord(label)}>
                  {t.cloud.show}
                </button>
                <button className="edu-btn" type="button" data-cloud-remove={label} onClick={() => removeWord(label)}>
                  {t.cloud.remove}
                </button>
              </div>
            ))}
          </section>
        ) : null}
      </aside>
      <section className="edu-clay-stage edu-cloud" data-cloud-stage="1">
        {words.length === 0 ? (
          <div className="edu-empty-clay">
            <img src="/illustrations/cloud.jpg" alt="" width={lesson ? 88 : 140} height={lesson ? 88 : 140} />
            <p className="edu-muted">{t.cloud.empty}</p>
          </div>
        ) : null}
        {words.map(([word, n]) => (
          <span key={word} className="edu-cloud-word" data-cloud-word={word} data-cloud-weight={n} style={{ fontSize: `${1.05 + (n / max) * 1.6}rem` }}>
            <strong>{word}</strong>
            <button className="edu-btn" type="button" data-cloud-hide={word} onClick={() => hideWord(word)}>
              {t.cloud.hide}
            </button>
            <button className="edu-btn" type="button" data-cloud-remove={word} onClick={() => removeWord(word)}>
              {t.cloud.remove}
            </button>
          </span>
        ))}
      </section>
    </div>
  );
}

function emptyExit(prompt = "") {
  return { prompt, answers: [] as ClassExitAnswer[] };
}

function exitAnswerId(studentId: string, at: number, text: string) {
  return `${studentId}:${at}:${text.slice(0, 48)}`;
}

function exitAnswersFromRoom(room: PublicRoom | null): ClassExitAnswer[] {
  const answers: ClassExitAnswer[] = [];
  for (const ev of room?.events ?? []) {
    if (ev.type !== "exit") continue;
    const text = String(ev.body.text ?? "").trim();
    if (!text) continue;
    const studentId = String(ev.body.studentId ?? "");
    const author = String(ev.body.author ?? "").trim();
    answers.push({ id: exitAnswerId(studentId, ev.at, text), studentId, author, text, at: ev.at });
  }
  return answers;
}

export function ExitTicketTool() {
  const { t, state, setState } = useClassroom();
  const lesson = useLessonLive();
  const saved = state.classExit;
  const [prompt, setPrompt] = useState(saved?.prompt || t.exit.defaultPrompt);
  const [live, setLive] = useState<PublicRoom | null>(null);
  const [standalone, setStandalone] = useState<{ code: string; teacherToken: string } | null>(null);

  useEffect(() => {
    if (saved?.prompt) setPrompt(saved.prompt);
  }, [saved?.prompt]);

  useEffect(() => {
    if (lesson) return;
    let cancelled = false;
    void resumeLiveRoom({ data: { kind: "exit" } })
      .then((remote) => {
        if (!cancelled && remote.ok) setLive(remote.room);
      })
      .catch(() => {
        /* resume is optional when no live exit room exists */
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
  }, [lesson, saved?.answers.length]);

  const liveHandle = lesson?.handle ?? standalone;
  const shownPrompt = prompt.trim() || saved?.prompt || t.exit.defaultPrompt;

  useEffect(() => {
    const room = lesson?.room ?? live;
    if (!room) return;
    const incoming = exitAnswersFromRoom(room);
    if (!incoming.length) return;
    setState((current) => {
      const exit = current.classExit ?? emptyExit(prompt.trim());
      const known = new Set(exit.answers.map((answer) => answer.id));
      const nextAnswers = [...exit.answers];
      for (const answer of incoming) {
        if (known.has(answer.id)) continue;
        known.add(answer.id);
        nextAnswers.push(answer);
      }
      if (nextAnswers.length === exit.answers.length && current.classExit) return current;
      return { ...current, classExit: { ...exit, prompt: exit.prompt || prompt.trim(), answers: nextAnswers } };
    });
  }, [lesson?.room, live, prompt, setState]);

  useEffect(() => {
    const nextPrompt = prompt.trim();
    if (!nextPrompt && !saved) return;
    setState((current) => {
      const exit = current.classExit ?? emptyExit(nextPrompt);
      if (exit.prompt === nextPrompt) return current.classExit ? current : { ...current, classExit: exit };
      return { ...current, classExit: { ...exit, prompt: nextPrompt } };
    });
  }, [prompt, saved, setState]);

  useEffect(() => {
    if (!liveHandle) return;
    void patchLiveRoom({
      data: {
        code: liveHandle.code,
        teacherToken: liveHandle.teacherToken,
        payload: {
          activity: "exit",
          prompt: shownPrompt,
          className: lesson?.className ?? "",
          lessonTitle: lesson?.lessonTitle ?? "",
        },
      },
    });
  }, [liveHandle, lesson?.className, lesson?.lessonTitle, shownPrompt]);

  const answers = saved?.answers?.length ? saved.answers : exitAnswersFromRoom(live);

  return (
    <div className={`edu-main${lesson ? " edu-exit-lesson" : " edu-live-play"}`} data-exit-tool="1">
      <aside>
        <section className="edu-panel keep">
          <h1 className={lesson ? "sr-only" : undefined}>{t.exit.title}</h1>
          <label className="edu-field">
            {t.exit.prompt}
            <textarea
              data-exit-prompt-input="1"
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
          </label>
        </section>
        {lesson ? (
          <section className="edu-panel keep edu-exit-lesson-meta">
            <p>
              {t.live.studentsHere} ({lesson.room?.students.length ?? 0})
            </p>
          </section>
        ) : (
          <RoomLobby
            kind="exit"
            compact
            autoStart
            payload={{ activity: "exit", prompt: shownPrompt }}
            onRoom={(room, handle) => {
              setLive(room);
              setStandalone(handle);
            }}
          />
        )}
      </aside>
      <section className="edu-clay-stage edu-exit-answers" data-exit-answers="1">
        <img src="/illustrations/exit.jpg" alt="" width={lesson ? 72 : 96} height={lesson ? 72 : 96} />
        <h2>{t.exit.answers}</h2>
        {answers.length === 0 ? <p className="edu-muted">{t.exit.empty}</p> : null}
        <div className="edu-wall">
          {answers.map((answer) => (
            <article key={answer.id} className="edu-note" data-exit-answer={answer.id} style={{ background: "#fde68a" }}>
              <strong>{answer.author}</strong>
              <p>{answer.text}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
