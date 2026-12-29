import { useEffect, useState } from "react";
import { uid } from "../../lib/classroom/id";
import { LESSON_TOOLS } from "../../lib/classroom/registry";
import { WEEKDAYS, type LessonRecord } from "../../lib/classroom/storage";
import type { ToolId } from "../../lib/classroom/registry";
import type { Locale } from "../../lib/site";
import { useClassroom } from "../classroom/state";
import { saveTeachingRun } from "../../lib/platform-api";
import { BoardTool } from "./BoardTool";
import { LessonLiveProvider } from "../classroom/LessonLive";
import { closeLiveRoom } from "../../lib/classroom/room-api";

export function LessonFlowTool({ locale }: { locale: Locale }) {
  void locale;
  const { t, state, setState, cls } = useClassroom();
  const selected = state.lessons.find((l) => l.id === state.activeLessonId) ?? state.lessons[0] ?? null;
  const [draft, setDraft] = useState<LessonRecord>(selected ?? { id: uid("les"), title: t.lesson.title, steps: [] });
  const [live, setLive] = useState(false);
  const [index, setIndex] = useState(0);
  const [extend, setExtend] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (selected) setDraft(selected);
  }, [selected?.id]);

  useEffect(() => {
    let startId = "";
    try {
      startId = sessionStorage.getItem("eduars.startLesson") ?? "";
      if (startId) sessionStorage.removeItem("eduars.startLesson");
    } catch {
      return;
    }
    if (!startId) return;
    const found = state.lessons.find((item) => item.id === startId);
    if (!found?.steps.length) return;
    setDraft(found);
    setLive(true);
    setIndex(0);
    const started = Date.now();
    setStartedAt(started);
    setExtend(0);
    setState((s) => ({
      ...s,
      activeLessonId: found.id,
      mode: "classroom",
      teaching: {
        status: "live",
        lessonId: found.id,
        classId: s.activeClassId,
        stepIndex: 0,
        timer: {
          kind: "lesson",
          endsAt: started + (found.steps[0]?.minutes ?? 10) * 60000,
          remainMs: (found.steps[0]?.minutes ?? 10) * 60000,
          running: true,
          pausedAt: null,
        },
      },
    }));
  }, []);

  useEffect(() => {
    if (!live || !startedAt) return;
    const id = window.setInterval(() => setTick((n) => n + 1), 250);
    return () => window.clearInterval(id);
  }, [live, startedAt]);

  function persist(next: LessonRecord) {
    setDraft(next);
    setState((s) => {
      const exists = s.lessons.some((l) => l.id === next.id);
      return {
        ...s,
        lessons: exists ? s.lessons.map((l) => (l.id === next.id ? next : l)) : [...s.lessons, next],
        activeLessonId: next.id,
      };
    });
  }

  function deleteLesson() {
    const removing = lesson.id;
    setState((s) => {
      const lessons = s.lessons.filter((item) => item.id !== removing);
      const weekPlan = { ...s.weekPlan };
      for (const day of WEEKDAYS) {
        if (weekPlan[day] === removing) weekPlan[day] = null;
      }
      return {
        ...s,
        lessons,
        weekPlan,
        activeLessonId: lessons[0]?.id ?? null,
      };
    });
    const remaining = state.lessons.filter((item) => item.id !== removing);
    setDraft(remaining[0] ?? { id: uid("les"), title: t.lesson.title, steps: [] });
  }

  function moveStep(index: number, dir: -1 | 1) {
    const nextIndex = index + dir;
    if (nextIndex < 0 || nextIndex >= lesson.steps.length) return;
    const steps = [...lesson.steps];
    const current = steps[index];
    const swap = steps[nextIndex];
    if (!current || !swap) return;
    steps[index] = swap;
    steps[nextIndex] = current;
    persist({ ...lesson, steps });
  }

  const lesson = draft;
  const step = lesson.steps[index];
  const remain = startedAt && step ? Math.max(0, step.minutes * 60000 + extend - (Date.now() - startedAt)) : 0;
  const toolId = step?.toolId as ToolId | undefined;
  const overlay = toolId && toolId !== "tavle" ? toolId : null;

  function advance() {
    setIndex((i) => Math.min(lesson.steps.length - 1, i + 1));
    setStartedAt(Date.now());
    setExtend(0);
  }

  if (live && step && toolId) {
    return (
      <LessonLiveProvider lessonTitle={lesson.title} className={cls?.name ?? ""} toolId={toolId}>
          <BoardTool
            overlay={overlay}
            lessonChrome={
              <div className="edu-lesson-bar keep" data-lesson-chrome="1">
                <strong>
                  {t.live.stepOf} {index + 1}/{lesson.steps.length}
                </strong>
                <span>{cls?.name ?? t.noClassYet}</span>
                <span>{t.tools[toolId]?.name ?? toolId}</span>
                <time className="edu-big-time edu-lesson-time">
                  {Math.floor(remain / 60000)}:{String(Math.floor((remain % 60000) / 1000)).padStart(2, "0")}
                </time>
                <button className="edu-btn edu-btn-primary" type="button" onClick={() => advance()}>
                  {t.lesson.next}
                </button>
                <button className="edu-btn" type="button" onClick={() => advance()}>
                  {t.lesson.skip}
                </button>
                <button className="edu-btn" type="button" onClick={() => setExtend((x) => x + 120000)}>
                  {t.lesson.extend}
                </button>
                <button
                  className="edu-btn"
                  type="button"
                  onClick={() => {
                    setLive(false);
                    setState((s) => ({ ...s, mode: "studio", teaching: s.teaching ? { ...s.teaching, status: "ended" } : s.teaching }));
                    void saveTeachingRun({
                      data: {
                        lessonId: lesson.id,
                        classId: state.activeClassId ?? null,
                        status: "ended",
                        stepIndex: index,
                        timer: { endedAt: Date.now() },
                      },
                    }).catch(() => undefined);
                    try {
                      const raw = localStorage.getItem("eduars.live.lesson") ?? sessionStorage.getItem("eduars.live.lesson");
                      const saved = raw ? (JSON.parse(raw) as { code?: string; teacherToken?: string }) : null;
                      if (saved?.code && saved.teacherToken) {
                        void closeLiveRoom({ data: { code: saved.code, teacherToken: saved.teacherToken } });
                      }
                    } catch {
                      /* ignore */
                    }
                  }}
                >
                  {t.live.endLesson}
                </button>
              </div>
            }
          />
      </LessonLiveProvider>
    );
  }

  return (
    <div className="edu-main edu-split">
      <aside className="edu-panel">
        <h2>{t.lesson.library}</h2>
        <p className="edu-muted">{t.lesson.local}</p>
        {state.lessons.map((item) => (
          <button
            key={item.id}
            className="edu-chip"
            type="button"
            data-selected={item.id === lesson.id}
            onClick={() => {
              setDraft(item);
              setState((s) => ({ ...s, activeLessonId: item.id }));
            }}
          >
            {item.title || t.lesson.title}
          </button>
        ))}
        <button className="edu-btn" type="button" onClick={() => persist({ id: uid("les"), title: t.lesson.newLesson, steps: [] })}>
          {t.lesson.newLesson}
        </button>
        <button
          className="edu-btn"
          type="button"
          onClick={() => persist({ ...lesson, id: uid("les"), title: `${lesson.title} (${t.lesson.copy})` })}
        >
          {t.lesson.duplicate}
        </button>
        {state.lessons.some((item) => item.id === lesson.id) ? (
          <button className="edu-btn" type="button" onClick={() => deleteLesson()}>
            {t.lesson.deleteLesson}
          </button>
        ) : null}
        <h2>{t.lesson.prepare}</h2>
        <input value={lesson.title} onChange={(e) => persist({ ...lesson, title: e.target.value })} />
        {lesson.steps.map((s, i) => (
          <div key={s.id} className="edu-lesson-step">
            <span>
              {i + 1}. {t.tools[s.toolId as keyof typeof t.tools]?.name ?? s.toolId}
            </span>
            <label className="edu-field">
              {t.lesson.stepMinutes}
              <input
                type="number"
                min={1}
                max={180}
                value={s.minutes}
                onChange={(e) => {
                  const minutes = Math.max(1, Math.min(180, Number(e.target.value) || 1));
                  persist({
                    ...lesson,
                    steps: lesson.steps.map((step) => (step.id === s.id ? { ...step, minutes } : step)),
                  });
                }}
              />
            </label>
            <button type="button" className="edu-btn" onClick={() => moveStep(i, -1)} disabled={i === 0}>
              {t.lesson.moveUp}
            </button>
            <button type="button" className="edu-btn" onClick={() => moveStep(i, 1)} disabled={i === lesson.steps.length - 1}>
              {t.lesson.moveDown}
            </button>
            <button type="button" onClick={() => persist({ ...lesson, steps: lesson.steps.filter((x) => x.id !== s.id) })}>
              ×
            </button>
          </div>
        ))}
        <label className="edu-field">
          {t.lesson.addStep}
          <select
            onChange={(e) => {
              const nextTool = e.target.value;
              if (!nextTool) return;
              persist({ ...lesson, steps: [...lesson.steps, { id: uid("step"), toolId: nextTool, title: nextTool, minutes: 10 }] });
              e.currentTarget.selectedIndex = 0;
            }}
          >
            <option value="">{t.lesson.addStep}</option>
            {LESSON_TOOLS.map((id) => (
              <option key={id} value={id}>
                {t.tools[id].name}
              </option>
            ))}
          </select>
        </label>
        {lesson.steps.length === 0 ? <p className="edu-muted">{t.lesson.empty}</p> : null}
        <button
          className="edu-btn edu-btn-primary"
          type="button"
          disabled={!lesson.steps.length}
          onClick={() => {
            persist(lesson);
            setLive(true);
            setIndex(0);
            const started = Date.now();
            setStartedAt(started);
            setExtend(0);
            setState((s) => ({
              ...s,
              mode: "classroom",
              teaching: {
                status: "live",
                lessonId: lesson.id,
                classId: s.activeClassId,
                stepIndex: 0,
                timer: {
                  kind: "lesson",
                  endsAt: started + (lesson.steps[0]?.minutes ?? 10) * 60000,
                  remainMs: (lesson.steps[0]?.minutes ?? 10) * 60000,
                  running: true,
                  pausedAt: null,
                },
              },
            }));
            void saveTeachingRun({
              data: {
                lessonId: lesson.id,
                classId: null,
                status: "live",
                stepIndex: 0,
                timer: { startedAt: started, remainMs: (lesson.steps[0]?.minutes ?? 10) * 60000 },
              },
            }).catch(() => undefined);
          }}
        >
          {t.lesson.startTeach}
        </button>
      </aside>
      <section className="edu-stage edu-clay-stage">
        <img src="/illustrations/lektion.jpg" alt="" width={140} height={140} />
        <h1>{lesson.title}</h1>
        {lesson.steps.length === 0 ? (
          <p className="edu-muted">{t.lesson.empty}</p>
        ) : (
          <ol className="edu-check-list">
            {lesson.steps.map((s, i) => (
              <li key={s.id}>
                {i + 1}. {t.tools[s.toolId as keyof typeof t.tools]?.name ?? s.toolId} · {s.minutes} {t.lesson.minutes}
              </li>
            ))}
          </ol>
        )}
        <p className="edu-muted">{t.lesson.reuseHint}</p>
      </section>
    </div>
  );
}
