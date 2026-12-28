import { Link } from "@tanstack/react-router";
import { localePath, type Locale } from "../../lib/site";
import { WEEKDAYS, type Weekday } from "../../lib/classroom/storage";
import { useClassroom } from "../classroom/state";

export function WeekPlanTool({ locale }: { locale: Locale }) {
  const { t, state, setState } = useClassroom();
  const lessons = state.lessons;

  function setDay(day: Weekday, lessonId: string) {
    setState((s) => ({ ...s, weekPlan: { ...s.weekPlan, [day]: lessonId || null } }));
  }

  function startDay(day: Weekday) {
    const id = state.weekPlan[day];
    if (!id) return;
    setState((s) => ({ ...s, activeLessonId: id }));
    try {
      sessionStorage.setItem("eduars.startLesson", id);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="edu-main">
      <div className="edu-subject-hero">
        <img src="/illustrations/ugeplan.jpg" alt="" width={96} height={96} />
        <div>
          <h1>{t.tools.ugeplan.name}</h1>
          <p>{t.week.lead}</p>
          <p className="edu-muted">{t.week.local}</p>
        </div>
      </div>
      {lessons.length === 0 ? <p>{t.week.needLesson}</p> : null}
      <div className="edu-week">
        {WEEKDAYS.map((day) => {
          const lesson = lessons.find((l) => l.id === state.weekPlan[day]);
          return (
            <article key={day}>
              <h2>{t.week[day]}</h2>
              <label className="edu-field">
                {t.week.pick}
                <select value={state.weekPlan[day] ?? ""} onChange={(e) => setDay(day, e.target.value)}>
                  <option value="">{t.week.emptyDay}</option>
                  {lessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title || t.lesson.title}
                    </option>
                  ))}
                </select>
              </label>
              {lesson ? (
                <p>
                  {lesson.steps.length} {t.week.steps}
                </p>
              ) : (
                <p className="edu-muted">{t.week.emptyDay}</p>
              )}
              {lesson ? (
                <Link
                  className="edu-btn edu-btn-primary"
                  to={localePath(locale, "/klasse/lektionsflow/")}
                  onClick={() => startDay(day)}
                >
                  {day === "man" ? t.week.startMonday : t.week.startDay}
                </Link>
              ) : null}
            </article>
          );
        })}
      </div>
    </div>
  );
}
