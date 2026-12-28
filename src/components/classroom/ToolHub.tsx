import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { hubCategory, toolById, type HubCategory, type ToolId } from "../../lib/classroom/registry";
import { NUMIO_APP_PATH, localePath, type Locale } from "../../lib/site";
import { HUB_ORDER } from "./ClassroomShell";
import { useClassroom } from "./state";

const CATS: Array<HubCategory | "all" | "fav"> = ["all", "fav", "core", "class", "subjects", "prep"];

export function ToolHub({ locale }: { locale: Locale }) {
  const { state, setState, t } = useClassroom();
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<(typeof CATS)[number]>("all");
  const labels: Record<(typeof CATS)[number], string> = {
    all: t.all,
    fav: t.favorites,
    core: t.dash.catCore,
    class: t.dash.catClass,
    subjects: t.dash.catSubjects,
    prep: t.dash.catPrep,
  };

  const cards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return HUB_ORDER.map((id) => toolById(id)!).filter((tool) => {
      if (cat === "fav" && !state.favorites.includes(tool.id)) return false;
      if (cat !== "all" && cat !== "fav" && hubCategory(tool.id) !== cat) return false;
      if (!q) return true;
      const hay = `${t.tools[tool.id].name} ${t.tools[tool.id].blurb}`.toLowerCase();
      return hay.includes(q);
    });
  }, [cat, query, state.favorites, t]);

  return (
    <div className="edu-main">
      <div className="edu-hub-head">
        <h1>{t.toolsTitle}</h1>
        <label className="edu-search">
          <span className="sr-only">{t.dash.search}</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.dash.search}
          />
        </label>
      </div>
      <div className="edu-hub-cats" role="tablist" aria-label={t.toolsTitle}>
        {CATS.map((id) => (
          <button
            key={id}
            className="edu-pill"
            type="button"
            aria-pressed={cat === id}
            onClick={() => setCat(id)}
          >
            {labels[id]}
          </button>
        ))}
      </div>
      {cards.length ? (
        <div className="edu-grid">
          {cards.map((tool) => {
            const inner = (
              <>
                <button
                  className="edu-star"
                  type="button"
                  aria-pressed={state.favorites.includes(tool.id)}
                  aria-label={t.favorites}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setState((s) => ({
                      ...s,
                      favorites: s.favorites.includes(tool.id)
                        ? s.favorites.filter((x) => x !== tool.id)
                        : [...s.favorites, tool.id],
                    }));
                  }}
                >
                  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                    <path
                      d="M12 3.4 14.6 9l6 .7-4.4 4 1.2 6L12 16.8 6.6 19.7l1.2-6L3.4 9.7l6-.7Z"
                      fill={state.favorites.includes(tool.id) ? "#c49212" : "none"}
                      stroke={state.favorites.includes(tool.id) ? "#8a6a10" : "#5b5672"}
                      strokeWidth="1.6"
                    />
                  </svg>
                </button>
                <img src={tool.illustration} alt="" width={160} height={160} />
                <h2>{t.tools[tool.id].name}</h2>
                <p>{t.tools[tool.id].blurb}</p>
              </>
            );
            if (tool.kind === "external") {
              return (
                <a key={tool.id} className="edu-toolcard" style={{ ["--card-tint" as string]: tool.tint }} href={NUMIO_APP_PATH}>
                  {inner}
                </a>
              );
            }
            return (
              <Link
                key={tool.id}
                className="edu-toolcard"
                style={{ ["--card-tint" as string]: tool.tint }}
                to={localePath(locale, `/klasse/${tool.id}/`)}
              >
                {inner}
              </Link>
            );
          })}
        </div>
      ) : (
        <p className="edu-empty-line">{t.dash.searchEmpty}</p>
      )}
      <p className="edu-muted" style={{ textAlign: "center", marginTop: 22 }}>
        <a href="/numio/game.html">Numio Arcade</a>
        {" · "}
        {t.localOnly}
      </p>
    </div>
  );
}

export type ToolProps = { locale: Locale; toolId: ToolId };
