import { useEffect, useRef, useState } from "react";
import { uid } from "../../lib/classroom/id";
import { patchLiveRoom, pollLiveRoom } from "../../lib/classroom/room-api";
import type { PublicRoom } from "../../lib/classroom/rooms";
import { collectQuizReportAnswers, type QuizQuestion, type QuizRecord, type QuizReport } from "../../lib/classroom/storage";
import { studentCountText } from "../../lib/classroom/status-texts";
import { RoomLobby } from "../classroom/RoomLobby";
import { useLessonLive } from "../classroom/LessonLive";
import { useClassroom } from "../classroom/state";
import { publishPresent } from "../../lib/classroom/present-sync";
import type { Messages } from "../../lib/classroom/i18n";

function localizeTemplate(q: QuizRecord, quiz: Messages["quiz"]): QuizRecord {
  if (!q.template) return q;
  if (q.id === "tpl-natur") {
    return {
      ...q,
      title: quiz.tplNatur,
      questions: q.questions.map((question, i) =>
        i === 0
          ? { ...question, prompt: quiz.tplNaturQ1, options: [quiz.tplNaturQ1A, quiz.tplNaturQ1B, quiz.tplNaturQ1C, quiz.tplNaturQ1D] }
          : { ...question, prompt: quiz.tplNaturQ2, options: [quiz.tplNaturQ2A, quiz.tplNaturQ2B, quiz.tplNaturQ2C, quiz.tplNaturQ2D] },
      ),
    };
  }
  if (q.id === "tpl-hovedregning") {
    return {
      ...q,
      title: quiz.tplMath,
      questions: q.questions.map((question, i) =>
        i === 1 ? { ...question, prompt: quiz.tplMathQ2, options: [quiz.tplMathQ2A, quiz.tplMathQ2B, quiz.tplMathQ2C, quiz.tplMathQ2D] } : question,
      ),
    };
  }
  if (q.id === "tpl-dansk") {
    return {
      ...q,
      title: quiz.tplDansk,
      questions: q.questions.map((question, i) =>
        i === 0
          ? { ...question, prompt: quiz.tplDanskQ1, options: [quiz.tplDanskQ1A, quiz.tplDanskQ1B, quiz.tplDanskQ1C, quiz.tplDanskQ1D] }
          : { ...question, prompt: quiz.tplDanskQ2 },
      ),
    };
  }
  if (q.id === "tpl-laering") {
    return {
      ...q,
      title: quiz.tplLearn,
      questions: q.questions.map((question) => ({
        ...question,
        prompt: quiz.tplLearnQ1,
        options: [quiz.tplLearnQ1A, quiz.tplLearnQ1B, quiz.tplLearnQ1C, quiz.tplLearnQ1D],
      })),
    };
  }
  return q;
}

export function QuizTool() {
  const { t, state, setState } = useClassroom();
  const [editing, setEditing] = useState<QuizRecord | null>(null);
  const [play, setPlay] = useState<QuizRecord | null>(null);
  const [qIndex, setQIndex] = useState(0);
  const [reveal, setReveal] = useState(false);
  const [handle, setHandle] = useState<{ code: string; teacherToken: string } | null>(null);
  const [live, setLive] = useState<PublicRoom | null>(null);
  const mine = state.quizzes.filter((q) => !q.template);
  const ownReady = mine.filter((q) => q.questions.length);
  const ready = state.quizzes.filter((q) => q.template || q.questions.length).map((q) => localizeTemplate(q, t.quiz));
  const reports = state.quizReports ?? [];
  const [qEndsAt, setQEndsAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [lessonFinished, setLessonFinished] = useState<QuizReport | null>(null);
  const lessonAutoStarted = useRef(false);
  const finishedPanel = useRef<HTMLElement | null>(null);
  const lesson = useLessonLive();
  const needsLessonQuizPick = Boolean(lesson) && ownReady.length > 1 && !play && !editing && !lessonFinished;

  function startLessonQuiz(quiz: QuizRecord) {
    lessonAutoStarted.current = true;
    setPlay(quiz);
    setQIndex(0);
    setReveal(false);
  }

  useEffect(() => {
    if (!lessonFinished) return;
    const revealFinished = () => {
      const overlay = document.querySelector(".edu-board-overlay-body");
      if (overlay instanceof HTMLElement) overlay.scrollTop = 0;
      const stage = document.querySelector(".edu-lesson-live .edu-board-stage");
      if (stage instanceof HTMLElement) stage.scrollTop = 0;
      const wrap = document.querySelector(".edu-lesson-live .edu-board-wrap");
      if (wrap instanceof HTMLElement) wrap.scrollTop = 0;
    };
    revealFinished();
    const id = window.requestAnimationFrame(revealFinished);
    return () => window.cancelAnimationFrame(id);
  }, [lessonFinished]);

  useEffect(() => {
    if (!lesson) {
      lessonAutoStarted.current = false;
      setLessonFinished(null);
      return;
    }
    if (play || editing || lessonFinished || lessonAutoStarted.current) return;
    if (ownReady.length > 1) return;
    const first = ownReady[0] ?? ready[0];
    if (!first) return;
    startLessonQuiz(first);
  }, [editing, lesson, lessonFinished, ownReady, play, ready]);

  useEffect(() => {
    if (!lesson || !play) return;
    const overlay = document.querySelector(".edu-board-overlay-body");
    if (overlay instanceof HTMLElement) overlay.scrollTop = 0;
  }, [lesson, play, qIndex]);

  useEffect(() => {
    if (!lesson?.handle || !play) return;
    void patchLiveRoom({
      data: {
        code: lesson.handle.code,
        teacherToken: lesson.handle.teacherToken,
        payload: {
          activity: "quiz",
          title: play.title,
          questions: play.questions,
          qIndex,
          reveal,
          className: lesson.className,
          lessonTitle: lesson.lessonTitle,
        },
      },
    });
  }, [lesson?.handle, lesson?.className, lesson?.lessonTitle, play, qIndex, reveal]);

  useEffect(() => {
    if (!handle || !play || lesson) return;
    void patchLiveRoom({
      data: {
        code: handle.code,
        teacherToken: handle.teacherToken,
        payload: { title: play.title, questions: play.questions, qIndex, reveal },
      },
    });
  }, [handle, lesson, play, qIndex, reveal]);

  useEffect(() => {
    if (lesson?.room) setLive(lesson.room);
  }, [lesson?.room]);

  function saveQuiz(q: QuizRecord) {
    setState((s) => ({ ...s, quizzes: s.quizzes.some((x) => x.id === q.id) ? s.quizzes.map((x) => (x.id === q.id ? q : x)) : [...s.quizzes, q] }));
  }

  useEffect(() => {
    if (!play) {
      setQEndsAt(null);
      return;
    }
    const seconds = play.questions[qIndex]?.seconds ?? 25;
    setQEndsAt(Date.now() + seconds * 1000);
    setReveal(false);
  }, [play, qIndex]);

  useEffect(() => {
    if (!qEndsAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [qEndsAt]);

  useEffect(() => {
    if (!play) {
      publishPresent({ type: "quiz-end" });
      return;
    }
    const question = play.questions[qIndex];
    publishPresent({
      type: "quiz",
      title: play.title,
      prompt: question?.prompt ?? "",
      options: question?.options ?? [],
      reveal,
      correct: reveal ? (question?.correct ?? null) : null,
      qIndex,
      total: play.questions.length,
    });
  }, [play, qIndex, reveal]);

  if (editing) return <QuizEditor quiz={editing} t={t} onCancel={() => setEditing(null)} onSave={(q) => { saveQuiz(q); setEditing(null); }} />;

  if (needsLessonQuizPick) {
    return (
      <div className="edu-main edu-live-play" data-lesson-quiz-pick="1">
        <aside>
          <section className="edu-panel keep">
            <h2>{t.live.lessonRoom}</h2>
            <p>
              {t.live.studentsHere} ({lesson?.room?.students.length ?? 0})
            </p>
            <p className="edu-muted">{t.quiz.chooseLessonQuiz}</p>
          </section>
        </aside>
        <section className="edu-stage edu-quiz-stage">
          <h1>{t.quiz.chooseLessonQuiz}</h1>
          <p className="edu-muted">{t.quiz.chooseLessonQuizHint}</p>
          {ownReady.map((q) => (
            <div key={q.id} className="edu-panel keep edu-quiz-card" style={{ marginBottom: 12 }} data-lesson-quiz-choice={q.id}>
              <img src={quizArt(q)} alt="" width={72} height={72} />
              <h3>{q.title || t.quiz.draft}</h3>
              <p className="edu-muted">
                {q.questions.length} {t.quiz.question.toLowerCase()}
              </p>
              <div className="edu-row">
                <button className="edu-btn edu-btn-primary" type="button" onClick={() => startLessonQuiz(q)}>
                  {t.quiz.startChosenQuiz}
                </button>
              </div>
            </div>
          ))}
        </section>
      </div>
    );
  }

  if (lesson && lessonFinished && !play) {
    return (
      <div className="edu-main edu-live-play">
        <aside>
          <section className="edu-panel keep">
            <h2>{t.live.lessonRoom}</h2>
            <p>
              {t.live.studentsHere} ({lesson.room?.students.length ?? 0})
            </p>
            <p className="edu-muted">{lessonFinished.title}</p>
          </section>
        </aside>
        <section className="edu-stage edu-quiz-stage" data-quiz-finished="1" ref={finishedPanel}>
          <h1 data-quiz-finished-title="1">{lessonFinished.title || t.quiz.draft}</h1>
          <p data-quiz-finished-saved="1">{t.quiz.finished}</p>
          <p data-quiz-finished-counts="1">
            {lessonFinished.questionCount} {t.quiz.question.toLowerCase()} · {lessonFinished.answerCount} {t.live.answers.toLowerCase()}
          </p>
          <QuizSavedAnswers report={lessonFinished} t={t} />
        </section>
      </div>
    );
  }

  if (play) {
    const q = play.questions[qIndex];
    const remainSec = qEndsAt ? Math.max(0, Math.ceil((qEndsAt - now) / 1000)) : 0;
    const latestAnswers = new Map<string, { option?: number }>();
    for (const event of live?.events ?? []) {
      if (event.type !== "answer" || (event.body as { qIndex?: number }).qIndex !== qIndex) continue;
      const studentId = String((event.body as { studentId?: string }).studentId ?? "");
      if (!studentId) continue;
      latestAnswers.set(studentId, event.body as { option?: number });
    }
    const answers = [...latestAnswers.values()];
    const counts = q?.options.map((_, i) => answers.filter((e) => e.option === i).length) ?? [];
    return (
      <div className="edu-main edu-live-play">
        <aside>
          {lesson ? (
            <section className="edu-panel keep">
              <h2>{t.live.lessonRoom}</h2>
              <p>
                {studentCountText(lesson.room?.students ?? [], t.live, state.uiLang)}
              </p>
              <p className="edu-muted">{play.title}</p>
            </section>
          ) : (
            <RoomLobby
              kind="quiz"
              compact
              autoStart
              payload={{ title: play.title, questions: play.questions, qIndex, reveal }}
              onRoom={(room, h) => {
                setLive(room);
                setHandle(h);
              }}
            />
          )}
        </aside>
        <section className="edu-stage edu-quiz-stage">
          <p>
            {qIndex + 1} / {play.questions.length}
          </p>
          <p className="edu-big-time" style={{ fontSize: "2rem" }}>
            {t.quiz.secondsLeft}: {remainSec}
          </p>
          <h1>{q?.prompt}</h1>
          <div className="edu-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
            {q?.options.map((opt, i) => (
              <div key={i} className="edu-quiz-option" data-reveal={reveal ? (i === q.correct ? "ok" : "no") : "idle"}>
                <strong>{opt}</strong>
                <p className="edu-muted">
                  {t.live.answers}: {counts[i] ?? 0}
                </p>
              </div>
            ))}
          </div>
          <div className="edu-actions edu-quiz-actions">
            <button
              className="edu-btn edu-btn-primary"
              type="button"
              onClick={() => {
                setReveal(true);
                const nextHandle = lesson?.handle ?? handle;
                if (nextHandle) {
                  void patchLiveRoom({
                    data: {
                      code: nextHandle.code,
                      teacherToken: nextHandle.teacherToken,
                      payload: lesson
                        ? { activity: "quiz", title: play.title, questions: play.questions, qIndex, reveal: true, className: lesson.className, lessonTitle: lesson.lessonTitle }
                        : { title: play.title, questions: play.questions, qIndex, reveal: true },
                    },
                  });
                }
              }}
            >
              {t.quiz.reveal}
            </button>
            <button
              className="edu-btn"
              type="button"
              data-quiz-next="1"
              onClick={() => {
                setReveal(false);
                if (qIndex + 1 < play.questions.length) {
                  const next = qIndex + 1;
                  setQIndex(next);
                  const nextHandle = lesson?.handle ?? handle;
                  if (nextHandle) {
                    void patchLiveRoom({
                      data: {
                        code: nextHandle.code,
                        teacherToken: nextHandle.teacherToken,
                        payload: lesson
                          ? { activity: "quiz", title: play.title, questions: play.questions, qIndex: next, reveal: false, className: lesson.className, lessonTitle: lesson.lessonTitle }
                          : { title: play.title, questions: play.questions, qIndex: next, reveal: false },
                      },
                    });
                  }
                } else {
                  const nextHandle = lesson?.handle ?? handle;
                  void (async () => {
                    const uniqueAnswers = (events: { type: string; body: Record<string, unknown> }[]) => {
                      const keys = new Set<string>();
                      for (const event of events) {
                        if (event.type !== "answer") continue;
                        const studentId = String(event.body.studentId ?? "");
                        if (!studentId) continue;
                        keys.add(`${studentId}:${Number(event.body.qIndex ?? 0)}`);
                      }
                      return keys.size;
                    };
                    let events = (live?.events ?? []) as { type: string; body: Record<string, unknown> }[];
                    let students = (live?.students ?? []) as { id: string; name: string }[];
                    let answerCount = uniqueAnswers(events);
                    if (nextHandle) {
                      const polled = await pollLiveRoom({ data: { code: nextHandle.code, teacherToken: nextHandle.teacherToken } });
                      if (polled.ok) {
                        events = polled.room.events as { type: string; body: Record<string, unknown> }[];
                        students = (polled.room.students ?? []) as { id: string; name: string }[];
                        answerCount = uniqueAnswers(events);
                      }
                    }
                    const answers = collectQuizReportAnswers(events, students, play.questions);
                    if (answers.length) answerCount = answers.length;
                    const report: QuizReport = {
                      id: uid("rep"),
                      quizId: play.id,
                      title: play.title,
                      playedAt: Date.now(),
                      questionCount: play.questions.length,
                      answerCount,
                      questions: play.questions.map((question) => ({
                        id: question.id,
                        prompt: question.prompt,
                        options: question.options,
                        correct: question.correct,
                      })),
                      answers,
                    };
                    setState((s) => ({
                      ...s,
                      quizReports: [report, ...(s.quizReports ?? [])].slice(0, 30),
                    }));
                    if (nextHandle) {
                      await patchLiveRoom({
                        data: {
                          code: nextHandle.code,
                          teacherToken: nextHandle.teacherToken,
                          payload: lesson
                            ? {
                                activity: "wait",
                                title: play.title,
                                className: lesson.className,
                                lessonTitle: lesson.lessonTitle,
                                finished: true,
                              }
                            : {
                                title: play.title,
                                questions: play.questions,
                                qIndex,
                                reveal: true,
                                finished: true,
                              },
                        },
                      });
                    }
                    if (lesson) setLessonFinished(report);
                    setPlay(null);
                  })();
                }
              }}
            >
              {t.quiz.next}
            </button>
          </div>
        </section>
      </div>
    );
  }

  const reportsFirst = reports.length > 0;
  const reportsSection = (
    <section className="edu-quiz-reports" data-quiz-reports="1">
      <h2>{t.quiz.reports}</h2>
      {reports.length === 0 ? <p className="edu-muted">{t.quiz.noReports}</p> : reports.map((q) => (
        <article key={q.id} className="edu-panel keep edu-quiz-report" data-quiz-report={q.id}>
          <p>
            {q.title || t.quiz.draft}: {q.questionCount} {t.quiz.question.toLowerCase()} · {q.answerCount} {t.live.answers.toLowerCase()}
          </p>
          <QuizSavedAnswers report={q} t={t} />
        </article>
      ))}
    </section>
  );

  return (
    <div className={`edu-main${reportsFirst ? " edu-quiz-page-has-reports" : ""}`} data-quiz-page-has-reports={reportsFirst ? "1" : "0"}>
      <div className="edu-quiz-banner">
        <img src="/illustrations/quiz.jpg" alt="" width={92} height={92} />
        <div>
          <h1>{t.tools.klassequiz.name}</h1>
          <p>{t.quiz.banner}</p>
        </div>
        <button
          className="edu-btn"
          type="button"
          onClick={() => setEditing({ id: uid("quiz"), title: "", questions: [{ id: uid("q"), prompt: "", options: ["", "", "", ""], correct: 0, seconds: 25 }] })}
        >
          {t.quiz.newQuiz}
        </button>
      </div>
      {reportsFirst ? reportsSection : null}
      <h2>{t.quiz.mine}</h2>
      {mine.length === 0 ? <p className="edu-muted">{t.quiz.noMine}</p> : null}
      {mine.map((q) => (
        <QuizCard key={q.id} q={q} t={t} onPlay={() => { setPlay(q); setQIndex(0); setReveal(false); }} onEdit={() => setEditing(q)} />
      ))}
      <h2>{t.quiz.ready}</h2>
      <div className="edu-quiz-ready">
        {ready
          .filter((q) => q.template)
          .map((q) => (
            <QuizCard
              key={q.id}
              q={q}
              t={t}
              adapt
              onPlay={() => { setPlay(q); setQIndex(0); setReveal(false); }}
              onEdit={() => setEditing({ ...q, id: uid("quiz"), template: false, title: q.title })}
            />
          ))}
      </div>
      {reportsFirst ? null : reportsSection}
      <p className="edu-muted">{t.quiz.local}</p>
      <p className="edu-muted">{t.quiz.reuse}</p>
    </div>
  );
}

function QuizSavedAnswers({
  report,
  t,
}: {
  report: QuizReport;
  t: ReturnType<typeof useClassroom>["t"];
}) {
  const answers = report.answers ?? [];
  if (!answers.length) {
    return (
      <p className="edu-muted" data-quiz-report-legacy="1">
        {t.quiz.answersNotStored}
      </p>
    );
  }
  const questionIndexes = [...new Set(answers.map((answer) => answer.qIndex))].sort((a, b) => a - b);
  return (
    <div className="edu-quiz-saved-answers" data-quiz-saved-answers="1">
      <h3>{t.quiz.savedAnswers}</h3>
      {questionIndexes.map((qIndex) => {
        const question = report.questions?.[qIndex];
        const rows = answers.filter((answer) => answer.qIndex === qIndex);
        return (
          <section key={qIndex} data-quiz-report-question={qIndex}>
            <p>
              {t.quiz.question} {qIndex + 1}
              {question?.prompt ? `: ${question.prompt}` : ""}
            </p>
            <ul>
              {rows.map((answer) => (
                <li
                  key={`${answer.studentId}:${answer.qIndex}`}
                  data-quiz-report-answer="1"
                  data-student-name={answer.studentName}
                  data-option-text={answer.optionText}
                  data-correct={answer.correct ? "1" : "0"}
                >
                  {answer.studentName}: {answer.optionText || `${t.quiz.option} ${answer.option + 1}`} · {answer.correct ? t.quiz.correct : t.quiz.incorrect}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function quizArt(q: QuizRecord) {
  if (q.id === "tpl-natur" || /natur/i.test(q.title)) return "/illustrations/naturfag.jpg";
  if (q.id === "tpl-hovedregning" || /regn/i.test(q.title)) return "/illustrations/numio.png";
  if (q.id === "tpl-dansk" || /sprog|dansk/i.test(q.title)) return "/illustrations/dansk.jpg";
  if (q.id === "tpl-laering" || /lærer|laerer/i.test(q.title)) return "/illustrations/brain.jpg";
  return "/illustrations/quiz.jpg";
}

function QuizCard({
  q,
  t,
  onPlay,
  onEdit,
  adapt,
}: {
  q: QuizRecord;
  t: ReturnType<typeof useClassroom>["t"];
  onPlay: () => void;
  onEdit: () => void;
  adapt?: boolean;
}) {
  return (
    <div className="edu-panel keep edu-quiz-card" style={{ marginBottom: 12 }}>
      <img src={quizArt(q)} alt="" width={72} height={72} />
      <h3>{q.title || t.quiz.draft}</h3>
      <p className="edu-muted">
        {q.template ? `${t.quiz.template} · ` : ""}
        {q.questions.length} {t.quiz.question.toLowerCase()}
      </p>
      <div className="edu-row">
        <button className="edu-btn edu-btn-primary" type="button" onClick={onPlay}>
          {t.quiz.play}
        </button>
        <button className="edu-btn" type="button" onClick={onEdit}>
          {adapt ? t.quiz.adapt : t.quiz.edit}
        </button>
      </div>
    </div>
  );
}

function QuizEditor({
  quiz,
  t,
  onSave,
  onCancel,
}: {
  quiz: QuizRecord;
  t: ReturnType<typeof useClassroom>["t"];
  onSave: (q: QuizRecord) => void;
  onCancel: () => void;
}) {
  const [q, setQ] = useState(quiz);
  return (
    <form
      className="edu-main edu-panel"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(q);
      }}
    >
      <label className="edu-field">
        {t.quiz.newQuiz}
        <input value={q.title} onChange={(e) => setQ({ ...q, title: e.target.value })} />
      </label>
      {q.questions.map((question, qi) => (
        <fieldset key={question.id} className="edu-panel" style={{ marginBottom: 12 }}>
          <legend>
            {t.quiz.question} {qi + 1}
          </legend>
          <input
            value={question.prompt}
            onChange={(e) => setQ({ ...q, questions: q.questions.map((x, i) => (i === qi ? { ...x, prompt: e.target.value } : x)) })}
          />
          {question.options.map((opt, oi) => (
            <label key={oi} className="edu-row">
              <input
                type="radio"
                name={`c-${question.id}`}
                checked={question.correct === oi}
                onChange={() => setQ({ ...q, questions: q.questions.map((x, i) => (i === qi ? { ...x, correct: oi } : x)) })}
              />
              <input
                value={opt}
                onChange={(e) =>
                  setQ({
                    ...q,
                    questions: q.questions.map((x, i) =>
                      i === qi ? { ...x, options: x.options.map((o, j) => (j === oi ? e.target.value : o)) } : x,
                    ),
                  })
                }
              />
            </label>
          ))}
        </fieldset>
      ))}
      <button
        className="edu-btn"
        type="button"
        onClick={() =>
          setQ({ ...q, questions: [...q.questions, { id: uid("q"), prompt: "", options: ["", "", "", ""], correct: 0, seconds: 25 } satisfies QuizQuestion] })
        }
      >
        {t.quiz.addQuestion}
      </button>
      <div className="edu-row">
        <button className="edu-btn edu-btn-primary" type="submit">
          {t.save}
        </button>
        <button className="edu-btn" type="button" onClick={onCancel}>
          {t.cancel}
        </button>
      </div>
    </form>
  );
}
