import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { hubCategory, toolById, type HubCategory, type ToolId } from "../../lib/classroom/registry";
import { NUMIO_APP_PATH, localePath, type Locale } from "../../lib/site";
import { EduIcons } from "../ui/EduIcons";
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

  const catLabels: Record<HubCategory, string> = {
    core: t.dash.catCore,
    class: t.dash.catClass,
    subjects: t.dash.catSubjects,
    prep: t.dash.catPrep,
  };

  const allTools = useMemo(() => HUB_ORDER.map((id) => toolById(id)!), []);

  const counts = useMemo(() => {
    const map: Record<(typeof CATS)[number], number> = {
      all: allTools.length,
      fav: allTools.filter((tool) => state.favorites.includes(tool.id)).length,
      core: 0,
      class: 0,
      subjects: 0,
      prep: 0,
    };
    for (const tool of allTools) {
      map[hubCategory(tool.id)] += 1;
    }
    return map;
  }, [allTools, state.favorites]);

  const cards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allTools.filter((tool) => {
      if (cat === "fav" && !state.favorites.includes(tool.id)) return false;
      if (cat !== "all" && cat !== "fav" && hubCategory(tool.id) !== cat) return false;
      if (!q) return true;
      const hay = `${t.tools[tool.id].name} ${t.tools[tool.id].blurb}`.toLowerCase();
      return hay.includes(q);
    });
  }, [allTools, cat, query, state.favorites, t]);

  return (
    <div className="edu-main edu-hub-page">
      <div className="edu-hub-head">
        <div className="edu-hub-title-wrap">
          <h1>{t.toolsTitle}</h1>
          <span className="edu-hub-count">
            {t.dash.toolCount.replace("{n}", String(cards.length))}
          </span>
        </div>
        <label className="edu-search">
          <EduIcons.Search className="edu-search-ico" size={18} strokeWidth={2} aria-hidden="true" />
          <span className="sr-only">{t.dash.search}</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.dash.search}
          />
          {query ? (
            <button
              type="button"
              className="edu-search-clear"
              aria-label={t.dash.clearSearch}
              onClick={() => setQuery("")}
            >
              <EduIcons.X size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
          ) : null}
        </label>
      </div>

      <div className="edu-hub-cats" role="tablist" aria-label={t.toolsTitle}>
        {CATS.map((id) => (
          <button
            key={id}
            className="edu-pill edu-cat-pill"
            type="button"
            aria-pressed={cat === id}
            onClick={() => setCat(id)}
          >
            <span>{labels[id]}</span>
            <span className="edu-cat-count">{counts[id]}</span>
          </button>
        ))}
      </div>

      {cards.length ? (
        <div className="edu-grid">
          {cards.map((tool) => {
            const isFav = state.favorites.includes(tool.id);
            const inner = (
              <>
                <div className="edu-toolcard-stage" style={{ background: tool.tint }}>
                  <button
                    className="edu-star"
                    type="button"
                    aria-pressed={isFav}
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
                    <EduIcons.Star
                      size={19}
                      strokeWidth={2}
                      fill={isFav ? "#e8aa20" : "none"}
                      stroke={isFav ? "#9a6b08" : "#524b6b"}
                      aria-hidden="true"
                    />
                  </button>
                  <img
                    className="edu-toolcard-illu"
                    src={tool.illustration}
                    alt=""
                    width={128}
                    height={128}
                    loading="lazy"
                  />
                </div>
                <div className="edu-toolcard-body">
                  <span className="edu-toolcard-cat">{catLabels[hubCategory(tool.id)]}</span>
                  <h2>{t.tools[tool.id].name}</h2>
                  <p>{t.tools[tool.id].blurb}</p>
                </div>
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
                to={localePath(locale, `/klasse/${tool.id}/`) as string}
              >
                {inner}
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="edu-empty-card edu-search-empty">
          <p>{t.dash.searchEmpty}</p>
          {query || cat !== "all" ? (
            <button
              type="button"
              className="edu-btn"
              onClick={() => {
                setQuery("");
                setCat("all");
              }}
            >
              {t.dash.clearSearch}
            </button>
          ) : null}
        </div>
      )}

      <footer className="edu-hub-foot">
        <a className="edu-foot-link" href="/numio/game.html">
          Numio Arcade
        </a>
        <span aria-hidden="true">·</span>
        <span>{t.localOnly}</span>
      </footer>
    </div>
  );
}

export type ToolProps = { locale: Locale; toolId: ToolId };
