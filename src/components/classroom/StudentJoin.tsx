import { useEffect, useMemo, useRef, useState } from "react";
import { uid } from "../../lib/classroom/id";
import { latestOnly, resumedStart } from "../../lib/classroom/live-results";
import { joinLiveRoom, leaveLiveRoom, pollLiveRoom, postLiveEvent } from "../../lib/classroom/room-api";
import type { PublicRoom } from "../../lib/classroom/rooms";
import { PASSAGES, accuracy, marksFor, progress, wpm } from "../../lib/classroom/typing";
import { messages } from "../../lib/classroom/i18n";
import { notSentText, tooManyText } from "../../lib/classroom/status-texts";
import { LANGS, type UiLang } from "../../lib/classroom/themes";

const LANG_KEY = "eduars.student.lang";

function isUiLang(value: string | null): value is UiLang {
  return value === "da" || value === "en" || value === "de" || value === "sv" || value === "nb";
}

function detectStudentLang(params: URLSearchParams): UiLang {
  const fromQuery = params.get("lang");
  if (isUiLang(fromQuery)) return fromQuery;
  try {
    const stored = sessionStorage.getItem(LANG_KEY);
    if (isUiLang(stored)) return stored;
  } catch {
    /* sessionStorage can be blocked */
  }
  if (typeof navigator !== "undefined") {
    const nav = navigator.language.toLowerCase();
    if (nav.startsWith("de")) return "de";
    if (nav.startsWith("sv")) return "sv";
    if (nav.startsWith("nb") || nav.startsWith("no")) return "nb";
    if (nav.startsWith("en")) return "en";
  }
  return "da";
}

function storageKey(code: string, sim: string | null) {
  return sim ? `eduars.student.${code}.${sim}` : `eduars.student.${code}`;
}

function readIdentity(code: string, sim: string | null): { id: string; name: string } | null {
  try {
    const raw = sessionStorage.getItem(storageKey(code, sim));
    return raw ? (JSON.parse(raw) as { id: string; name: string }) : null;
  } catch {
    return null;
  }
}

export function StudentJoin({ code }: { code: string }) {
  // First paint must match the server HTML. Language, query and storage are read after mount.
  const [sim, setSim] = useState<string | null>(null);
  const [lang, setLang] = useState<UiLang>("da");
  const [clientReady, setClientReady] = useState(false);
  const t = messages(lang);
  const [name, setName] = useState("");
  const nameInput = useRef<HTMLInputElement>(null);
  const [me, setMe] = useState<{ id: string; name: string } | null>(null);
  const [room, setRoom] = useState<PublicRoom | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reconnecting, setReconnecting] = useState(false);
  const [note, setNote] = useState("");
  const [picked, setPicked] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [word, setWord] = useState("");
  const [exitText, setExitText] = useState("");
  const [sent, setSent] = useState<"" | "sending" | "sent" | "failed">("");
  const restoredFor = useRef("");
  /** Kept until the note has arrived, so trying again never puts it on the wall twice. */
  const noteId = useRef(uid("note"));

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const nextSim = params.get("sim");
    setSim(nextSim);
    setLang(detectStudentLang(params));
    const preset = params.get("navn") ?? "";
    const typed = nameInput.current?.value ?? "";
    const nextName = typed || preset;
    if (nextName) {
      setName(nextName);
      if (nameInput.current && !nameInput.current.value) nameInput.current.value = nextName;
    }
    setClientReady(true);
  }, []);

  useEffect(() => {
    if (!clientReady) return;
    const existing = readIdentity(code, sim);
    if (!existing) return;
    void joinLiveRoom({ data: { code, name: existing.name, studentId: existing.id } }).then((res) => {
      if (res.ok) {
        setMe(res.student);
        setRoom(res.room);
        setName(res.student.name);
      }
    });
  }, [clientReady, code, sim]);

  useEffect(() => {
    if (!me) return;
    let stop = false;
    let timer: number | null = null;
    let delay = 900;
    const schedule = (ms: number) => {
      if (stop) return;
      timer = window.setTimeout(() => void tick(), ms);
    };
    const tick = async () => {
      try {
        const res = await pollLiveRoom({ data: { code, studentId: me.id } });
        if (stop) return;
        if (res.ok) {
          delay = 900;
          setReconnecting(false);
          setRoom(res.room);
          schedule(delay);
        } else {
          setReconnecting(false);
          setRoom(null);
          setError(t.student.badCode);
        }
      } catch {
        if (stop) return;
        setReconnecting(true);
        delay = Math.min(delay * 2, 10_000);
        schedule(delay);
      }
    };
    void tick();
    return () => {
      stop = true;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [code, me, t.student.badCode]);

  useEffect(() => {
    if (!me) return;
    const sendLeave = () => {
      const payload = JSON.stringify({ code, studentId: me.id });
      try {
        const blob = new Blob([payload], { type: "application/json" });
        if (typeof navigator.sendBeacon === "function" && navigator.sendBeacon("/api/live/leave", blob)) return;
      } catch {
        /* fall through to keepalive fetch */
      }
      void fetch("/api/live/leave", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => undefined);
    };
    const restore = () => {
      void joinLiveRoom({ data: { code, name: me.name, studentId: me.id } }).then((res) => {
        if (res.ok) {
          setMe(res.student);
          setRoom(res.room);
          setReconnecting(false);
        }
      });
    };
    const onPageHide = () => sendLeave();
    const onOffline = () => setReconnecting(true);
    const onOnline = () => restore();
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) restore();
    };
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onPageHide);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onPageHide);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [code, me]);

  async function leaveRoom() {
    if (!me) return;
    await leaveLiveRoom({ data: { code, studentId: me.id } }).catch(() => undefined);
    try {
      sessionStorage.removeItem(storageKey(code, sim));
    } catch {
      /* sessionStorage can be blocked */
    }
    setMe(null);
    setRoom(null);
    setReconnecting(false);
  }

  async function join() {
    const typed = (nameInput.current?.value ?? name).trim();
    if (!typed) {
      setError(t.student.needName);
      return;
    }
    setName(typed);
    const prev = readIdentity(code, sim);
    const res = await joinLiveRoom({ data: { code, name: typed, studentId: prev?.id } });
    if (!res.ok) {
      setError(res.error === "need-name" ? t.student.needName : res.error === "rate-limited" ? tooManyText(lang) : t.student.badCode);
      return;
    }
    sessionStorage.setItem(storageKey(code, sim), JSON.stringify(res.student));
    setMe(res.student);
    setRoom(res.room);
    setError(null);
  }

  /** Tells the student whether it arrived. What they wrote is only cleared once it has. */
  async function send(type: string, body: Record<string, string | number>, onSent?: () => void) {
    if (!me || sent === "sending") return;
    setSent("sending");
    const ok = await postLiveEvent({ data: { code, type, studentId: me.id, body } }).then((res) => res.ok, () => false);
    setSent(ok ? "sent" : "failed");
    if (ok) onSent?.();
    else setPicked(null);
  }
  const sendProgress = useMemo(
    () => latestOnly((body: Record<string, string | number | boolean>) => postLiveEvent({ data: { code, type: "progress", studentId: me?.id ?? "", body } })),
    [code, me?.id],
  );
  const receipt = sent === "sent" ? <p role="status">{t.live.submitted}</p> : sent === "failed" ? <p role="alert">{notSentText(lang)}</p> : null;

  const activity = room?.kind === "lesson" ? String(room.payload.activity ?? "wait") : room?.kind;
  const quiz = activity === "quiz" ? (room?.payload as QuizPayload) : null;
  const quizFinished = Boolean(quiz?.finished) || room?.payload?.finished === true;
  const q = quizFinished ? undefined : quiz?.questions?.[quiz.qIndex ?? 0];
  const qIndex = quiz?.qIndex ?? 0;

  useEffect(() => {
    if (!me || !room) {
      setPicked(null);
      return;
    }
    if (activity === "poll") {
      const vote = [...room.events].reverse().find((event) => event.type === "vote" && event.body.studentId === me.id);
      setPicked(vote ? Number(vote.body.option) : null);
      return;
    }
    if (activity === "quiz") {
      const answer = [...room.events]
        .reverse()
        .find((event) => event.type === "answer" && event.body.studentId === me.id && Number(event.body.qIndex ?? 0) === qIndex);
      setPicked(answer ? Number(answer.body.option) : null);
      return;
    }
    setPicked(null);
  }, [activity, me, qIndex, room]);
  const passageText = activity === "typing" ? String(room?.payload.text ?? PASSAGES[0].text) : "";
  useEffect(() => setSent(""), [activity, qIndex]);
  // Once per text: bring back what the student had written before a reload, and start over when the text changes.
  useEffect(() => {
    if (!me || !room || activity !== "typing" || restoredFor.current === passageText) return;
    const changed = restoredFor.current !== "";
    restoredFor.current = passageText;
    const last = [...room.events].reverse().find((event) => event.type === "progress" && event.body.studentId === me.id);
    const restored = !changed && typeof last?.body.text === "string" ? last.body.text : "";
    setTyped(restored);
    setStartedAt(resumedStart(marksFor(passageText, restored).filter((m) => m === "ok").length, Number(last?.body.wpm), Date.now()));
  }, [activity, me, passageText, room]);
  const marks = activity === "typing" ? marksFor(passageText, typed) : [];
  const pollOptions = activity === "poll" ? ((room?.payload.options as string[]) ?? []) : [];

  return (
    <div className="edu-app" data-theme="studio" data-mode="student">
      <header className="edu-top">
        <span className="edu-brand">
          <img src="/illustrations/mark-classroom.jpg" alt="" />
          {t.brand}
        </span>
        <label className="edu-pill keep">
          <span className="sr-only">{t.language}</span>
          <select
            value={lang}
            onChange={(e) => {
              const next = e.target.value as UiLang;
              setLang(next);
              try {
                sessionStorage.setItem(LANG_KEY, next);
              } catch {
                /* sessionStorage can be blocked */
              }
            }}
          >
            {LANGS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </header>
      <main className="edu-main" style={{ maxWidth: 520 }}>
        <h1>{t.student.title}</h1>
        <p className="edu-muted">{t.joinHint}</p>
        <p className="edu-join-code">
          {t.joinCode}: {code}
        </p>
        {me ? (
          <p className="edu-row">
            <span className="edu-muted">{me.name}</span>
            {reconnecting ? <span role="status">{t.student.offline}</span> : null}
            <button className="edu-btn" type="button" onClick={() => void leaveRoom()}>
              {t.student.leave}
            </button>
          </p>
        ) : null}
        {!me ? (
          <form
            className="edu-panel"
            onSubmit={(e) => {
              e.preventDefault();
              void join();
            }}
          >
            <label className="edu-field">
              {t.nickname}
              <input
                ref={nameInput}
                defaultValue=""
                autoComplete="nickname"
                suppressHydrationWarning
                onInput={(e) => setName(e.currentTarget.value)}
              />
            </label>
            {error ? <p role="alert">{error}</p> : null}
            <button className="edu-btn edu-btn-primary" type="submit" disabled={!clientReady}>
              {t.join}
            </button>
          </form>
        ) : !room ? (
          <p role="status">{error ?? t.live.expired}</p>
        ) : quizFinished ? (
          <div className="edu-panel">
            <p>{t.quiz.finished}</p>
          </div>
        ) : activity === "quiz" && q ? (
          <div className="edu-panel">
            <p className="edu-muted">
              {(quiz!.qIndex ?? 0) + 1} / {quiz!.questions.length}
            </p>
            <h2>{q.prompt}</h2>
            <div className="edu-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 200px), 1fr))" }}>
              {q.options.map((opt, i) => (
                <button
                  key={i}
                  type="button"
                  className="edu-toolcard edu-student-answer"
                  style={{ minWidth: 0, overflowWrap: "anywhere" }}
                  disabled={picked != null}
                  data-picked={picked === i ? "true" : "false"}
                  aria-pressed={picked === i}
                  onClick={() => {
                    setPicked(i);
                    void send("answer", { option: i, qIndex: quiz!.qIndex ?? 0 });
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
            {picked != null && sent !== "sending" ? <p role="status">{t.live.submitted}</p> : sent === "failed" ? receipt : null}
          </div>
        ) : activity === "typing" ? (
          <div className="edu-panel" data-student-typing="1">
            <p className="edu-typed" aria-hidden="true">
              {Array.from(passageText).map((ch, i) => (
                <span key={i} data-m={marks[i]}>
                  {ch}
                </span>
              ))}
            </p>
            <textarea
              aria-label={t.typing.text}
              value={typed}
              rows={4}
              style={{ width: "100%" }}
              onChange={(e) => {
                const value = e.target.value;
                if (!startedAt) setStartedAt(Date.now());
                setTyped(value);
                const pct = progress(passageText, value);
                const correct = marksFor(passageText, value).filter((m) => m === "ok").length;
                sendProgress({
                  pct,
                  wpm: startedAt ? wpm(correct, Date.now() - startedAt) : 0,
                  acc: accuracy(correct, value.length),
                  done: value === passageText,
                  text: value.slice(0, 500),
                });
              }}
            />
          </div>
        ) : activity === "poll" ? (
          <div className="edu-panel" data-student-poll="1">
            <h2 data-poll-question="1">{String(room.payload.question ?? t.poll.title)}</h2>
            <div className="edu-grid" style={{ gridTemplateColumns: "1fr" }}>
              {pollOptions.map((opt, i) => (
                <button
                  key={i}
                  type="button"
                  className="edu-btn"
                  data-poll-choice={i}
                  disabled={picked != null}
                  onClick={() => {
                    if (picked != null) return;
                    setPicked(i);
                    void send("vote", { option: i });
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
            {picked != null && sent !== "sending" ? <p data-poll-submitted="1" role="status">{t.live.submitted}</p> : sent === "failed" ? receipt : null}
          </div>
        ) : activity === "cloud" ? (
          <div className="edu-panel" data-student-cloud="1">
            <p data-cloud-prompt="1">{String(room.payload.prompt ?? t.cloud.prompt)}</p>
            <label className="edu-field">
              {t.cloud.prompt}
              <input data-cloud-word-input="1" value={word} maxLength={60} onChange={(e) => { setWord(e.target.value); setSent(""); }} />
            </label>
            <button
              className="edu-btn edu-btn-primary"
              type="button"
              data-cloud-send="1"
              onClick={() => {
                if (!word.trim()) return;
                void send("word", { text: word.trim() }, () => setWord(""));
              }}
            >
              {t.cloud.send}
            </button>
            {receipt}
          </div>
        ) : activity === "exit" ? (
          <div className="edu-panel" data-student-exit="1">
            <p data-exit-prompt="1">{String(room.payload.prompt ?? t.exit.prompt)}</p>
            <label className="edu-field">
              {t.exit.prompt}
              <textarea data-exit-answer-input="1" value={exitText} maxLength={500} onChange={(e) => { setExitText(e.target.value); setSent(""); }} />
            </label>
            <button
              className="edu-btn edu-btn-primary"
              type="button"
              data-exit-send="1"
              onClick={() => {
                if (!exitText.trim()) return;
                void send("exit", { text: exitText.trim(), author: me.name }, () => setExitText(""));
              }}
            >
              {t.exit.send}
            </button>
            {receipt}
          </div>
        ) : activity === "wait" ? (
          <div className="edu-panel">
            <p>{t.waiting}</p>
            <p className="edu-muted">{String(room.payload.className ?? "")} {String(room.payload.title ?? "")}</p>
          </div>
        ) : (
          <div className="edu-panel" data-student-wall="1">
            <p>{t.waiting}</p>
            <label className="edu-field">
              {t.wall.prompt}
              <textarea value={note} maxLength={500} onChange={(e) => { setNote(e.target.value); setSent(""); }} />
            </label>
            <button
              className="edu-btn edu-btn-primary"
              type="button"
              onClick={() => {
                if (!note.trim()) return;
                void send("note", { id: noteId.current, text: note.trim(), color: "#fde68a", author: me.name }, () => {
                  noteId.current = uid("note");
                  setNote("");
                });
              }}
            >
              {t.wall.studentSend}
            </button>
            {receipt}
          </div>
        )}
      </main>
    </div>
  );
}

type QuizPayload = {
  qIndex?: number;
  finished?: boolean;
  questions: { prompt: string; options: string[]; correct: number }[];
};
