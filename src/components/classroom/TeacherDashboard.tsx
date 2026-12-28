import { Link } from "@tanstack/react-router";
import { toolById, type ToolId } from "../../lib/classroom/registry";
import { localePath, type Locale } from "../../lib/site";
import { SKOLEABC_PACK_TITLE } from "../../lib/skoleabc-pack";
import { EduIcons } from "../ui/EduIcons";
import { headerDate, useClassroom } from "./state";

const READY = [
  { href: "/klasse/tavle/", img: "/illustrations/v2/tavle.svg", tint: "var(--edu-mint)", tool: "tavle" as const, blurb: "boardBlurb" },
  { href: "/klasse/tidstager/", img: "/illustrations/v2/tidstager.svg", tint: "var(--edu-peach)", tool: "tidstager" as const, blurb: "timerBlurb" },
  { href: "/klasse/klassequiz/", img: "/illustrations/v2/klassequiz.svg", tint: "var(--edu-cream)", tool: "klassequiz" as const, blurb: "quizBlurb" },
  { href: "/klasse/grupper/", img: "/illustrations/v2/grupper.svg", tint: "var(--edu-lavender)", tool: "grupper" as const, blurb: "groupsBlurb" },
] as const;

const AFTER_TOOLS: ToolId[] = ["exitticket", "boghylden", "normalsider", "ugeplan"];

export function TeacherDashboard({ locale }: { locale: Locale }) {
  const { state, setState, userEmail, t } = useClassroom();
  const classes = state.classes;
  const boards = state.boards;
  const lessons = state.lessons;
  const packLessons = lessons.filter((lesson) => lesson.id.includes("pack-skoleabc") || lesson.title.startsWith("SkoleABC"));
  const packQuizzes = state.quizzes.filter((quiz) => quiz.id.includes("pack-skoleabc") || quiz.title.startsWith("SkoleABC"));
  const empty = !classes.length && !lessons.length;
  const activeClass = classes.find((item) => item.id === state.activeClassId) ?? classes[0];
  const favoriteTools = state.favorites
    .map((id) => toolById(id))
    .filter((item): item is NonNullable<typeof item> => item !== undefined && item.kind === "app")
    .slice(0, 6);
  const todayLabel = headerDate(new Date(), state.uiLang);

  return (
    <div className="edu-main edu-dash">
      <section className="edu-welcome edu-desk-hero">
        <div className="edu-desk-hero-main">
          <div className="edu-desk-meta">
            <span className="edu-kicker">{userEmail ? t.dash.welcome : t.dash.welcomeGuest}</span>
            <span className="edu-desk-date">
              <EduIcons.Calendar size={14} strokeWidth={2} aria-hidden="true" />
              {todayLabel}
            </span>
          </div>
          <h1>{t.dash.title}</h1>
          <div className="edu-desk-context">
            {activeClass ? (
              <>
                <span className="edu-context-chip">
                  <EduIcons.Users size={15} strokeWidth={2} aria-hidden="true" />
                  <strong>{activeClass.name}</strong>
                  <span>· {t.dash.students.replace("{n}", String(activeClass.students.length))}</span>
                </span>
                <button
                  className="edu-link-btn"
                  type="button"
                  onClick={() => window.dispatchEvent(new Event("eduars-open-class"))}
                >
                  <EduIcons.Pencil size={14} strokeWidth={2} aria-hidden="true" />
                  <span>{t.dash.manageClass}</span>
                </button>
              </>
            ) : (
              <p className="edu-muted">{t.dash.emptyBody}</p>
            )}
          </div>
          <div className="edu-row edu-desk-actions">
            <Link className="edu-btn edu-btn-primary" to={localePath(locale, "/klasse/lektionsflow/")}>
              <EduIcons.Play size={16} strokeWidth={2.2} aria-hidden="true" />
              <span>{t.dash.startLesson}</span>
            </Link>
            <Link className="edu-btn" to={localePath(locale, "/klasse/bibliotek/")}>
              <EduIcons.LayoutGrid size={16} strokeWidth={2} aria-hidden="true" />
              <span>{t.dash.openLibrary}</span>
            </Link>
          </div>
        </div>
        <div className="edu-desk-hero-art" aria-hidden="true">
          <img className="edu-welcome-logo" src="/brand/eduars-logo-nav.png" alt="" width={144} height={136} />
        </div>
      </section>

      {!userEmail ? (
        <section className="edu-panel edu-guest-banner">
          <div>
            <h2>{t.dash.loginTitle}</h2>
            <p>{t.dash.loginBody}</p>
          </div>
          <Link className="edu-btn edu-btn-primary" to={localePath(locale, "/konto/")}>
            {t.dash.login}
          </Link>
        </section>
      ) : null}

      {empty ? (
        <section className="edu-onboard" aria-labelledby="edu-onboard-title">
          <div className="edu-onboard-head">
            <img src="/brand/eduars-logo-nav.png" alt="" width={96} height={90} />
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

      {/* UNDER TIMEN */}
      <section className="edu-phase-section">
        <div className="edu-section-head">
          <div className="edu-section-title-group">
            <span className="edu-phase-badge edu-phase-during">{t.dash.phaseDuring}</span>
            <h2>{t.dash.ready}</h2>
          </div>
          <Link className="edu-section-link" to={localePath(locale, "/klasse/bibliotek/")}>
            <span>{t.dash.openLibrary}</span>
            <EduIcons.ArrowRight size={15} strokeWidth={2.1} aria-hidden="true" />
          </Link>
        </div>
        <div className="edu-dash-grid edu-dash-ready">
          {READY.map((item) => (
            <Link
              key={item.href}
              className="edu-dash-card edu-dash-tile"
              style={{ ["--card-tint" as string]: item.tint }}
              to={localePath(locale, item.href)}
            >
              <div className="edu-dash-stage">
                <img src={item.img} alt="" width={104} height={104} />
              </div>
              <div className="edu-dash-copy">
                <h3>{t.tools[item.tool].name}</h3>
                <p>{t.dash[item.blurb]}</p>
              </div>
            </Link>
          ))}
        </div>

        {favoriteTools.length ? (
          <div className="edu-fav-strip">
            <span className="edu-fav-strip-label">
              <EduIcons.Star size={15} strokeWidth={2} aria-hidden="true" />
              {t.dash.favoritesQuick}
            </span>
            <div className="edu-fav-strip-items">
              {favoriteTools.map((tool) => (
                <Link
                  key={tool.id}
                  className="edu-fav-chip"
                  to={localePath(locale, `/klasse/${tool.id}/`)}
                >
                  <img src={tool.illustration} alt="" width={28} height={28} />
                  <span>{t.tools[tool.id].name}</span>
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {/* FØR TIMEN */}
      <section className="edu-phase-section">
        <div className="edu-section-head">
          <div className="edu-section-title-group">
            <span className="edu-phase-badge edu-phase-before">{t.dash.phaseBefore}</span>
            <h2>{t.dash.classes} · {t.dash.boards} · {t.dash.lessons}</h2>
          </div>
        </div>
        <div className="edu-workspace-grid">
          <article className="edu-workspace-col">
            <div className="edu-workspace-col-head">
              <h3>{t.dash.classes}</h3>
              <button
                className="edu-mini-btn"
                type="button"
                onClick={() => window.dispatchEvent(new Event("eduars-open-class"))}
              >
                <EduIcons.Plus size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>{classes.length ? t.dash.manageClass : t.dash.onboardClass}</span>
              </button>
            </div>
            {classes.length ? (
              <div className="edu-workspace-list">
                {classes.map((cls) => (
                  <button
                    key={cls.id}
                    type="button"
                    className="edu-workspace-item"
                    data-active={cls.id === activeClass?.id ? "true" : "false"}
                    onClick={() => setState((s) => ({ ...s, activeClassId: cls.id }))}
                  >
                    <span className="edu-workspace-thumb" style={{ background: "var(--edu-mint)" }}>
                      <img src="/illustrations/v2/grupper.svg" alt="" width={40} height={40} />
                    </span>
                    <span className="edu-workspace-meta">
                      <strong>{cls.name}</strong>
                      <span>{t.dash.students.replace("{n}", String(cls.students.length))}</span>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="edu-empty-card">
                <p>{t.dash.noClasses}</p>
                <button
                  className="edu-btn"
                  type="button"
                  onClick={() => window.dispatchEvent(new Event("eduars-open-class"))}
                >
                  {t.dash.onboardClass}
                </button>
              </div>
            )}
          </article>

          <article className="edu-workspace-col">
            <div className="edu-workspace-col-head">
              <h3>{t.dash.boards}</h3>
              <Link className="edu-mini-btn" to={localePath(locale, "/klasse/tavle/")}>
                <EduIcons.Plus size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>{t.dash.onboardBoard}</span>
              </Link>
            </div>
            {boards.length ? (
              <div className="edu-workspace-list">
                {boards.map((board) => (
                  <Link
                    key={board.id}
                    className="edu-workspace-item"
                    to={localePath(locale, "/klasse/tavle/")}
                    onClick={() => setState((s) => ({ ...s, activeBoardId: board.id }))}
                  >
                    <span className="edu-workspace-thumb" style={{ background: "var(--edu-sky)" }}>
                      <img src="/illustrations/v2/tavle.svg" alt="" width={40} height={40} />
                    </span>
                    <span className="edu-workspace-meta">
                      <strong>{board.title}</strong>
                      <span>{t.dash.openBoard}</span>
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="edu-empty-card">
                <p>{t.dash.noBoards}</p>
                <Link className="edu-btn" to={localePath(locale, "/klasse/tavle/")}>
                  {t.dash.onboardBoard}
                </Link>
              </div>
            )}
          </article>

          <article className="edu-workspace-col">
            <div className="edu-workspace-col-head">
              <h3>{t.dash.lessons}</h3>
              <Link className="edu-mini-btn" to={localePath(locale, "/klasse/lektionsflow/")}>
                <EduIcons.Plus size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>{t.dash.onboardLesson}</span>
              </Link>
            </div>
            {lessons.length ? (
              <div className="edu-workspace-list">
                {lessons.map((lesson) => (
                  <Link
                    key={lesson.id}
                    className="edu-workspace-item"
                    to={localePath(locale, "/klasse/lektionsflow/")}
                    onClick={() => setState((s) => ({ ...s, activeLessonId: lesson.id }))}
                  >
                    <span className="edu-workspace-thumb" style={{ background: "var(--edu-lavender)" }}>
                      <img src="/illustrations/v2/lektionsflow.svg" alt="" width={40} height={40} />
                    </span>
                    <span className="edu-workspace-meta">
                      <strong>{lesson.title}</strong>
                      <span>{state.teaching?.lessonId === lesson.id ? t.dash.resumeLesson : t.dash.openLesson}</span>
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="edu-empty-card">
                <p>{t.dash.noLessons}</p>
                <Link className="edu-btn" to={localePath(locale, "/klasse/lektionsflow/")}>
                  {t.dash.onboardLesson}
                </Link>
              </div>
            )}
          </article>
        </div>
      </section>

      {packLessons.length || packQuizzes.length ? (
        <section className="edu-panel edu-pack-panel">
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

      {/* EFTER TIMEN */}
      <section className="edu-phase-section">
        <div className="edu-section-head">
          <div className="edu-section-title-group">
            <span className="edu-phase-badge edu-phase-after">{t.dash.phaseAfter}</span>
            <h2>{t.dash.afterTitle}</h2>
          </div>
        </div>
        <div className="edu-after-grid">
          {AFTER_TOOLS.map((id) => {
            const tool = toolById(id)!;
            return (
              <Link key={id} className="edu-after-card" to={localePath(locale, `/klasse/${id}/`)}>
                <span className="edu-after-thumb" style={{ background: tool.tint }}>
                  <img src={tool.illustration} alt="" width={48} height={48} />
                </span>
                <span className="edu-after-copy">
                  <strong>{t.tools[id].name}</strong>
                  <span>{t.tools[id].blurb}</span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <p className="edu-muted edu-dash-foot">
        {t.toolsTitle} {t.dash.libraryHint}
      </p>
    </div>
  );
}
