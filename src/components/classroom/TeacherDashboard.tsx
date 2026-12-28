import { Link } from "@tanstack/react-router";
import { localePath, type Locale } from "../../lib/site";
import { SKOLEABC_PACK_TITLE } from "../../lib/skoleabc-pack";
import { useClassroom } from "./state";

const READY = [
  { href: "/klasse/tavle/", img: "/illustrations/board.jpg", tint: "#cdefe2", tool: "tavle" as const, blurb: "boardBlurb" },
  { href: "/klasse/tidstager/", img: "/illustrations/timer.jpg", tint: "#ffdcd0", tool: "tidstager" as const, blurb: "timerBlurb" },
  { href: "/klasse/klassequiz/", img: "/illustrations/quiz.jpg", tint: "#fff1c7", tool: "klassequiz" as const, blurb: "quizBlurb" },
  { href: "/klasse/grupper/", img: "/illustrations/groups.jpg", tint: "#dcd4fa", tool: "grupper" as const, blurb: "groupsBlurb" },
] as const;

export function TeacherDashboard({ locale }: { locale: Locale }) {
  const { state, setState, userEmail, t } = useClassroom();
  const classes = state.classes;
  const boards = state.boards;
  const lessons = state.lessons;
  const packLessons = lessons.filter((lesson) => lesson.id.includes("pack-skoleabc") || lesson.title.startsWith("SkoleABC"));
  const packQuizzes = state.quizzes.filter((quiz) => quiz.id.includes("pack-skoleabc") || quiz.title.startsWith("SkoleABC"));
  const empty = !classes.length && !lessons.length;
  const activeClass = classes.find((item) => item.id === state.activeClassId) ?? classes[0];

  return (
    <div className="edu-main edu-dash">
      <section className="edu-welcome">
        <img className="edu-welcome-logo" src="/brand/eduars-logo-nav.png" alt="" width={168} height={158} />
        <div>
          <p className="edu-kicker">{userEmail ? t.dash.welcome : t.dash.welcomeGuest}</p>
          <h1>{t.dash.title}</h1>
          <p className="edu-muted">
            {activeClass
              ? `${activeClass.name} · ${t.dash.students.replace("{n}", String(activeClass.students.length))}`
              : t.dash.emptyBody}
          </p>
          <div className="edu-row">
            <Link className="edu-btn edu-btn-primary" to={localePath(locale, "/klasse/lektionsflow/")}>
              {t.dash.startLesson}
            </Link>
            <Link className="edu-btn" to={localePath(locale, "/klasse/bibliotek/")}>
              {t.dash.openLibrary}
            </Link>
          </div>
        </div>
      </section>
      {!userEmail ? (
        <section className="edu-panel edu-empty-clay" style={{ ["--card-tint" as string]: "#fff1c7" }}>
          <h2>{t.dash.loginTitle}</h2>
          <p>{t.dash.loginBody}</p>
          <Link className="edu-btn edu-btn-primary" to={localePath(locale, "/konto/")}>
            {t.dash.login}
          </Link>
        </section>
      ) : null}
      {empty ? (
        <section className="edu-onboard" aria-labelledby="edu-onboard-title">
          <div className="edu-onboard-head">
            <img src="/brand/eduars-logo-nav.png" alt="" width={120} height={112} />
            <div>
              <h2 id="edu-onboard-title">{t.dash.onboardTitle || t.dash.emptyTitle}</h2>
              <p>{t.dash.onboardBody || t.dash.emptyBody}</p>
            </div>
          </div>
          <ol className="edu-onboard-steps">
            <li>
              <strong>{t.dash.onboardClass || "Opret klasse"}</strong>
              <p>{t.dash.onboardClassBody || t.dash.emptyBody}</p>
              <button className="edu-btn edu-btn-primary" type="button" onClick={() => window.dispatchEvent(new Event("eduars-open-class"))}>
                {t.dash.onboardClass || "Opret klasse"}
              </button>
            </li>
            <li>
              <strong>{t.dash.onboardBoard || t.tools.tavle.name}</strong>
              <p>{t.dash.onboardBoardBody || t.dash.boardBlurb}</p>
              <Link className="edu-btn" to={localePath(locale, "/klasse/tavle/")}>
                {t.dash.onboardBoard || t.tools.tavle.name}
              </Link>
            </li>
            <li>
              <strong>{t.dash.onboardLesson || t.dash.startLesson}</strong>
              <p>{t.dash.onboardLessonBody || t.dash.noLessons}</p>
              <Link className="edu-btn" to={localePath(locale, "/klasse/lektionsflow/")}>
                {t.dash.onboardLesson || t.dash.startLesson}
              </Link>
            </li>
            <li>
              <strong>{t.dash.onboardTools || t.dash.openLibrary}</strong>
              <p>{t.dash.onboardToolsBody || t.dash.libraryHint}</p>
              <Link className="edu-btn" to={localePath(locale, "/klasse/bibliotek/")}>
                {t.dash.onboardTools || t.dash.openLibrary}
              </Link>
            </li>
          </ol>
        </section>
      ) : null}
      <section>
        <h2>{t.dash.ready}</h2>
        <div className="edu-dash-grid edu-dash-ready">
          {READY.map((item) => (
            <Link
              key={item.href}
              className="edu-dash-card edu-dash-tile"
              style={{ ["--card-tint" as string]: item.tint }}
              to={localePath(locale, item.href)}
            >
              <img src={item.img} alt="" width={120} height={120} />
              <div>
                <h3>{t.tools[item.tool].name}</h3>
                <p>{t.dash[item.blurb]}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <section>
        <h2>{t.dash.classes}</h2>
        {classes.length ? (
          <div className="edu-dash-grid">
            {classes.map((cls) => (
              <article key={cls.id} className="edu-dash-card edu-dash-tile" style={{ ["--card-tint" as string]: "#cdefe2" }}>
                <img src="/illustrations/groups.jpg" alt="" width={96} height={96} />
                <div>
                  <h3>{cls.name}</h3>
                  <p>{t.dash.students.replace("{n}", String(cls.students.length))}</p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="edu-empty-line">{t.dash.noClasses}</p>
        )}
      </section>
      <section>
        <h2>{t.dash.boards}</h2>
        {boards.length ? (
          <div className="edu-dash-grid">
            {boards.map((board) => (
              <Link
                key={board.id}
                className="edu-dash-card edu-dash-tile"
                style={{ ["--card-tint" as string]: "#d4e9fa" }}
                to={localePath(locale, "/klasse/tavle/")}
                onClick={() => setState((s) => ({ ...s, activeBoardId: board.id }))}
              >
                <img src="/illustrations/board.jpg" alt="" width={96} height={96} />
                <div>
                  <h3>{board.title}</h3>
                  <p>{t.dash.openBoard}</p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="edu-empty-line">{t.dash.noBoards}</p>
        )}
      </section>
      {packLessons.length || packQuizzes.length ? (
        <section className="edu-panel">
          <h2>{SKOLEABC_PACK_TITLE}</h2>
          <ul>
            {packLessons.map((lesson) => (
              <li key={lesson.id}>{lesson.title}</li>
            ))}
            {packQuizzes.map((quiz) => (
              <li key={quiz.id}>{quiz.title}</li>
            ))}
          </ul>
        </section>
      ) : null}
      <section>
        <h2>{t.dash.lessons}</h2>
        {lessons.length ? (
          <div className="edu-dash-grid">
            {lessons.map((lesson) => (
              <Link
                key={lesson.id}
                className="edu-dash-card edu-dash-tile"
                style={{ ["--card-tint" as string]: "#dcd4fa" }}
                to={localePath(locale, "/klasse/lektionsflow/")}
                onClick={() => setState((s) => ({ ...s, activeLessonId: lesson.id }))}
              >
                <img src="/illustrations/lektion.jpg" alt="" width={96} height={96} />
                <div>
                  <h3>{lesson.title}</h3>
                  <p>{state.teaching?.lessonId === lesson.id ? t.dash.resumeLesson : t.dash.openLesson}</p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="edu-empty-line">{t.dash.noLessons}</p>
        )}
      </section>
      <p className="edu-muted">
        {t.toolsTitle} {t.dash.libraryHint}
      </p>
    </div>
  );
}
