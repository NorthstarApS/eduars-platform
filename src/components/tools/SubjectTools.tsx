import { useMemo, useState } from "react";
import {
  FOOD_CHAIN,
  GEO_PLACES,
  GEO_REGIONS,
  HISTORY_EVENTS,
  LANGUAGE_ITEMS,
  MUSIC_NOTES,
  MUSIC_PITCHES,
  SCIENCE_SORT,
  historyInOrder,
  scoreWordClass,
  type WordClass,
} from "../../lib/classroom/subjects";
import {
  animalGroupLabel,
  animalName,
  chainName,
  historyTitle,
  languagePrompt,
  cityLabel,
  noteName,
  regionLabel,
  spellingItems,
  shownWritingPrompt,
  wordClassLabel,
  wordClassRounds,
} from "../../lib/classroom/content-i18n";
import { useClassroom } from "../classroom/state";
import { SubjectMaterialsPanel } from "./SubjectMaterialsPanel";

const CLASSES: WordClass[] = ["navneord", "udsagnsord", "tillægsord", "kendeord", "biord"];

export function DanishTool() {
  const { t, state } = useClassroom();
  const [mode, setMode] = useState<"classes" | "spelling">("classes");
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<Record<string, WordClass>>({});
  const [active, setActive] = useState<string | null>(null);
  const [spell, setSpell] = useState(0);
  const [spellPick, setSpellPick] = useState<number | null>(null);
  const rounds = wordClassRounds(state.uiLang);
  const spells = spellingItems(state.uiLang);
  const item = rounds[round % rounds.length];
  const score = scoreWordClass(picked, item.words);
  const spellItem = spells[spell % spells.length];

  return (
    <div className="edu-main edu-subject-card">
      <div className="edu-subject-hero">
        <img src="/illustrations/dansk.jpg" alt="" width={88} height={88} />
        <div>
          <h1>{t.tools.dansk.name}</h1>
          <p>{t.subjects.danishLead}</p>
        </div>
      </div>
      <div className="edu-row">
        <button className="edu-pill" type="button" aria-pressed={mode === "classes"} onClick={() => setMode("classes")}>
          {t.subjects.wordClasses}
        </button>
        <button className="edu-pill" type="button" aria-pressed={mode === "spelling"} onClick={() => setMode("spelling")}>
          {t.subjects.spelling}
        </button>
      </div>
      {mode === "classes" ? (
        <section className="edu-stage">
          <p className="edu-muted">{t.subjects.tapWord}</p>
          <p style={{ fontSize: "1.8rem", fontWeight: 800 }}>{item.sentence}</p>
          <div className="edu-choice">
            {item.words.map((w) => (
              <button
                key={w.word}
                className="edu-chip"
                type="button"
                data-selected={active === w.word}
                onClick={() => setActive(w.word)}
              >
                {w.word}
                {picked[w.word] ? ` · ${wordClassLabel(picked[w.word], state.uiLang)}` : ""}
              </button>
            ))}
          </div>
          <div className="edu-choice">
            {CLASSES.map((cls) => (
              <button
                key={cls}
                className="edu-btn"
                type="button"
                disabled={!active}
                onClick={() => {
                  if (!active) return;
                  setPicked((p) => ({ ...p, [active]: cls }));
                  setActive(null);
                }}
              >
                {wordClassLabel(cls, state.uiLang)}
              </button>
            ))}
          </div>
          <p>
            {t.subjects.score}: {score}/{item.words.length}
          </p>
          <button
            className="edu-btn edu-btn-primary"
            type="button"
            onClick={() => {
              setRound((n) => n + 1);
              setPicked({});
              setActive(null);
            }}
          >
            {t.subjects.nextRound}
          </button>
        </section>
      ) : (
        <section className="edu-stage">
          <h2>{spellItem.prompt}</h2>
          <div className="edu-choice">
            {spellItem.options.map((opt, i) => (
              <button
                key={opt}
                className="edu-btn"
                type="button"
                aria-pressed={spellPick === i}
                onClick={() => setSpellPick(i)}
              >
                {opt}
              </button>
            ))}
          </div>
          {spellPick !== null ? (
            <p role="status">{spellPick === spellItem.correct ? t.subjects.correct : t.subjects.tryAgain}</p>
          ) : null}
          <button
            className="edu-btn edu-btn-primary"
            type="button"
            onClick={() => {
              setSpell((n) => n + 1);
              setSpellPick(null);
            }}
          >
            {t.subjects.nextRound}
          </button>
        </section>
      )}
      <SubjectMaterialsPanel room="dansk" />
    </div>
  );
}

export function LanguageTool() {
  const { t, state } = useClassroom();
  const [lang, setLang] = useState<"en" | "de">("en");
  const items = LANGUAGE_ITEMS.filter((x) => x.lang === lang);
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [ok, setOk] = useState(0);
  const item = items[i % items.length];
  return (
    <div className="edu-main edu-subject-card">
      <div className="edu-subject-hero">
        <img src="/illustrations/sprog.jpg" alt="" width={88} height={88} />
        <div>
          <h1>{t.tools.sprog.name}</h1>
          <p>{t.subjects.languageLead}</p>
        </div>
      </div>
      <div className="edu-row">
        <button className="edu-pill" type="button" aria-pressed={lang === "en"} onClick={() => { setLang("en"); setI(0); setPick(null); }}>
          {t.subjects.english}
        </button>
        <button className="edu-pill" type="button" aria-pressed={lang === "de"} onClick={() => { setLang("de"); setI(0); setPick(null); }}>
          {t.subjects.german}
        </button>
      </div>
      <section className="edu-stage">
        <p className="edu-muted">{t.subjects.whatIs}</p>
        <h2 style={{ fontSize: "2.4rem" }}>{languagePrompt(item.da, state.uiLang)}</h2>
        <div className="edu-choice">
          {item.options.map((opt, idx) => (
            <button
              key={opt}
              className="edu-btn"
              type="button"
              aria-pressed={pick === idx}
              disabled={pick !== null}
              onClick={() => {
                setPick(idx);
                if (idx === item.correct) setOk((n) => n + 1);
              }}
            >
              {opt}
            </button>
          ))}
        </div>
        {pick !== null ? <p role="status">{pick === item.correct ? t.subjects.correct : t.subjects.tryAgain}</p> : null}
        <p>
          {t.subjects.score}: {ok}
        </p>
        <button
          className="edu-btn edu-btn-primary"
          type="button"
          onClick={() => {
            setI((n) => n + 1);
            setPick(null);
          }}
        >
          {t.subjects.nextRound}
        </button>
      </section>
      <SubjectMaterialsPanel room="sprog" />
    </div>
  );
}

export function HistoryTool() {
  const { t, state } = useClassroom();
  const shuffled = useMemo(() => [...HISTORY_EVENTS].sort(() => Math.random() - 0.5), []);
  const [order, setOrder] = useState(shuffled.map((e) => e.id));
  const [checked, setChecked] = useState<boolean | null>(null);
  function move(index: number, dir: -1 | 1) {
    const next = [...order];
    const j = index + dir;
    if (j < 0 || j >= next.length) return;
    [next[index], next[j]] = [next[j], next[index]];
    setOrder(next);
    setChecked(null);
  }
  return (
    <div className="edu-main edu-subject-card">
      <div className="edu-subject-hero">
        <img src="/illustrations/historie.jpg" alt="" width={88} height={88} />
        <div>
          <h1>{t.tools.historie.name}</h1>
          <p>{t.subjects.historyLead}</p>
        </div>
      </div>
      <div className="edu-timeline">
        {order.map((id, index) => {
          const ev = HISTORY_EVENTS.find((e) => e.id === id)!;
          return (
            <div key={id} className="edu-timeline-item">
              <strong>
                {index + 1}. {historyTitle(ev.id, state.uiLang, ev.title)}
              </strong>
              <span className="edu-muted">{checked ? ev.year : t.subjects.yearHidden}</span>
              <span className="edu-row">
                <button className="edu-btn" type="button" onClick={() => move(index, -1)}>
                  {t.subjects.up}
                </button>
                <button className="edu-btn" type="button" onClick={() => move(index, 1)}>
                  {t.subjects.down}
                </button>
              </span>
            </div>
          );
        })}
      </div>
      <button className="edu-btn edu-btn-primary" type="button" onClick={() => setChecked(historyInOrder(order))}>
        {t.subjects.checkOrder}
      </button>
      {checked !== null ? <p role="status">{checked ? t.subjects.correct : t.subjects.tryAgain}</p> : null}
      <SubjectMaterialsPanel room="historie" />
    </div>
  );
}

export function ScienceTool() {
  const { t, state } = useClassroom();
  const [mode, setMode] = useState<"sort" | "chain">("sort");
  const [groupPick, setGroupPick] = useState<Record<string, string>>({});
  const [chain, setChain] = useState<string[]>([]);
  const remaining = FOOD_CHAIN.filter((x) => !chain.includes(x));
  return (
    <div className="edu-main edu-subject-card">
      <div className="edu-subject-hero">
        <img src="/illustrations/naturfag.jpg" alt="" width={88} height={88} />
        <div>
          <h1>{t.tools.naturfag.name}</h1>
          <p>{t.subjects.scienceLead}</p>
        </div>
      </div>
      <div className="edu-row">
        <button className="edu-pill" type="button" aria-pressed={mode === "sort"} onClick={() => setMode("sort")}>
          {t.subjects.sortAnimals}
        </button>
        <button className="edu-pill" type="button" aria-pressed={mode === "chain"} onClick={() => setMode("chain")}>
          {t.subjects.foodChain}
        </button>
      </div>
      {mode === "sort" ? (
        <section className="edu-stage">
          <div className="edu-animal-grid">
            {SCIENCE_SORT.map((animal) => (
              <article key={animal.name} className="edu-animal-card">
                <strong>{animalName(animal.name, state.uiLang)}</strong>
                <div className="edu-choice">
                  {(["pattedyr", "fugl", "fisk", "insekt"] as const).map((g) => (
                    <button
                      key={g}
                      className="edu-pill"
                      type="button"
                      aria-pressed={groupPick[animal.name] === g}
                      onClick={() => setGroupPick((p) => ({ ...p, [animal.name]: g }))}
                    >
                      {animalGroupLabel(g, state.uiLang)}
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </div>
          <p>
            {t.subjects.score}: {SCIENCE_SORT.filter((a) => groupPick[a.name] === a.group).length}/{SCIENCE_SORT.length}
          </p>
        </section>
      ) : (
        <section className="edu-stage">
          <p>{t.subjects.chainHint}</p>
          <ol>
            {chain.map((name) => (
              <li key={name}>{chainName(name, state.uiLang)}</li>
            ))}
          </ol>
          <div className="edu-choice">
            {remaining.map((name) => (
              <button key={name} className="edu-btn" type="button" onClick={() => setChain((c) => [...c, name])}>
                {chainName(name, state.uiLang)}
              </button>
            ))}
          </div>
          {chain.length === FOOD_CHAIN.length ? (
            <p role="status">{chain.every((n, i) => n === FOOD_CHAIN[i]) ? t.subjects.correct : t.subjects.tryAgain}</p>
          ) : null}
          <button className="edu-btn" type="button" onClick={() => setChain([])}>
            {t.reset}
          </button>
        </section>
      )}
      <SubjectMaterialsPanel room="naturfag" />
    </div>
  );
}

export function GeographyTool() {
  const { t, state } = useClassroom();
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<string | null>(null);
  const item = GEO_PLACES[i % GEO_PLACES.length];
  const fills: Record<string, string> = {
    Nordjylland: "#bde0fe",
    Midtjylland: "#caffbf",
    Syddanmark: "#ffd6a5",
    Sjælland: "#d0bfff",
    Hovedstaden: "#ffc6ff",
  };
  return (
    <div className="edu-main edu-subject-card">
      <div className="edu-subject-hero">
        <img src="/illustrations/geografi.jpg" alt="" width={88} height={88} />
        <div>
          <h1>{t.tools.geografi.name}</h1>
          <p>{t.subjects.geoLead}</p>
        </div>
      </div>
      <section className="edu-stage">
        <h2>
          {t.subjects.whereIs} {cityLabel(item.city, state.uiLang)}?
        </h2>
        <svg className="edu-map" viewBox="0 0 320 400" role="img" aria-label={t.subjects.denmarkMap}>
          <path d="M118 18 L168 28 L176 78 L150 108 L108 96 L96 48 Z" fill={fills.Nordjylland} data-on={pick === "Nordjylland" ? "1" : "0"} onClick={() => setPick("Nordjylland")} />
          <path d="M96 112 L168 118 L176 188 L128 206 L78 176 L82 128 Z" fill={fills.Midtjylland} data-on={pick === "Midtjylland" ? "1" : "0"} onClick={() => setPick("Midtjylland")} />
          <path d="M72 214 L168 206 L186 268 L154 318 L86 304 L58 250 Z" fill={fills.Syddanmark} data-on={pick === "Syddanmark" ? "1" : "0"} onClick={() => setPick("Syddanmark")} />
          <path d="M198 168 L268 176 L276 248 L214 262 L188 214 Z" fill={fills.Sjælland} data-on={pick === "Sjælland" ? "1" : "0"} onClick={() => setPick("Sjælland")} />
          <path d="M248 118 L304 128 L308 176 L262 184 L238 150 Z" fill={fills.Hovedstaden} data-on={pick === "Hovedstaden" ? "1" : "0"} onClick={() => setPick("Hovedstaden")} />
        </svg>
        <div className="edu-choice">
          {GEO_REGIONS.map((region) => (
            <button key={region} className="edu-pill" type="button" aria-pressed={pick === region} onClick={() => setPick(region)}>
              {regionLabel(region, state.uiLang)}
            </button>
          ))}
        </div>
        {pick ? <p role="status">{pick === item.region ? t.subjects.correct : t.subjects.tryAgain}</p> : null}
        <button
          className="edu-btn edu-btn-primary"
          type="button"
          onClick={() => {
            setI((n) => n + 1);
            setPick(null);
          }}
        >
          {t.subjects.nextRound}
        </button>
      </section>
      <SubjectMaterialsPanel room="geografi" />
    </div>
  );
}

export function MusicTool() {
  const { t, state } = useClassroom();
  const [mode, setMode] = useState<"beats" | "pitch">("beats");
  const [ni, setNi] = useState(0);
  const [pi, setPi] = useState(0);
  const [guess, setGuess] = useState<string>("");
  const note = MUSIC_NOTES[ni % MUSIC_NOTES.length];
  const pitch = MUSIC_PITCHES[pi % MUSIC_PITCHES.length];
  return (
    <div className="edu-main edu-subject-card">
      <div className="edu-subject-hero">
        <img src="/illustrations/musik.jpg" alt="" width={88} height={88} />
        <div>
          <h1>{t.tools.musik.name}</h1>
          <p>{t.subjects.musicLead}</p>
        </div>
      </div>
      <div className="edu-row">
        <button className="edu-pill" type="button" aria-pressed={mode === "beats"} onClick={() => setMode("beats")}>
          {t.subjects.noteValues}
        </button>
        <button className="edu-pill" type="button" aria-pressed={mode === "pitch"} onClick={() => setMode("pitch")}>
          {t.subjects.noteNames}
        </button>
      </div>
      {mode === "beats" ? (
        <section className="edu-stage">
          <h2>
            {t.subjects.howManyBeats} {noteName(note.name, state.uiLang)}?
          </h2>
          <div className="edu-notes">
            {["0.5", "1", "2", "4"].map((v) => (
              <button key={v} className="edu-note-btn" type="button" aria-pressed={guess === v} onClick={() => setGuess(v)}>
                {v}
              </button>
            ))}
          </div>
          {guess ? <p role="status">{Number(guess) === note.beats ? t.subjects.correct : t.subjects.tryAgain}</p> : null}
          <button
            className="edu-btn edu-btn-primary"
            type="button"
            onClick={() => {
              setNi((n) => n + 1);
              setGuess("");
            }}
          >
            {t.subjects.nextRound}
          </button>
        </section>
      ) : (
        <section className="edu-stage">
          <p>{t.subjects.whichNote}</p>
          <svg viewBox="0 0 280 120" width="280" height="120" aria-hidden="true">
            {[30, 45, 60, 75, 90].map((y) => (
              <line key={y} x1="20" x2="260" y1={y} y2={y} stroke="#1b1730" />
            ))}
            <ellipse cx="140" cy={90 - MUSIC_PITCHES.indexOf(pitch) * 7.5} rx="10" ry="7" fill="#5b4bdb" />
          </svg>
          <div className="edu-notes">
            {MUSIC_PITCHES.map((n) => (
              <button key={n} className="edu-note-btn" type="button" aria-pressed={guess === n} onClick={() => setGuess(n)}>
                {n}
              </button>
            ))}
          </div>
          {guess ? <p role="status">{guess === pitch ? t.subjects.correct : t.subjects.tryAgain}</p> : null}
          <button
            className="edu-btn edu-btn-primary"
            type="button"
            onClick={() => {
              setPi((n) => n + 1);
              setGuess("");
            }}
          >
            {t.subjects.nextRound}
          </button>
        </section>
      )}
      <SubjectMaterialsPanel room="musik" />
    </div>
  );
}

export function WritingTool() {
  const { t, state, setState } = useClassroom();
  const draft = state.writing;
  const prompt = shownWritingPrompt(draft.prompt, state.uiLang);
  const letters = [...draft.text].filter((ch) => /\p{L}/u.test(ch)).length;
  const words = draft.text.trim() ? draft.text.trim().split(/\s+/).length : 0;
  function patch(next: Partial<typeof draft>) {
    setState((s) => ({ ...s, writing: { ...s.writing, ...next } }));
  }
  return (
    <div className="edu-main edu-split">
      <aside className="edu-panel">
        <div className="edu-subject-hero">
          <img src="/illustrations/skriv.jpg" alt="" width={72} height={72} />
          <h1>{t.tools.skrivevaerksted.name}</h1>
        </div>
        <p>{t.subjects.writeLead}</p>
        <label className="edu-field">
          {t.subjects.prompt}
          <textarea rows={4} value={prompt} onChange={(e) => patch({ prompt: e.target.value })} />
        </label>
        <p>
          {t.subjects.letters}: {letters} · {t.subjects.words}: {words}
        </p>
        {(
          [
            ["title", t.subjects.hasTitle],
            ["start", t.subjects.hasStart],
            ["middle", t.subjects.hasMiddle],
            ["end", t.subjects.hasEnd],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="edu-row">
            <input type="checkbox" checked={draft.checks[key]} onChange={(e) => patch({ checks: { ...draft.checks, [key]: e.target.checked } })} />
            {label}
          </label>
        ))}
        <p className="edu-muted">{t.subjects.writeSaved}</p>
      </aside>
      <section className="edu-stage">
        <p className="edu-muted">{prompt || t.subjects.promptEmpty}</p>
        <textarea
          value={draft.text}
          onChange={(e) => patch({ text: e.target.value })}
          rows={18}
          style={{ width: "100%", fontSize: "1.2rem", lineHeight: 1.5 }}
          placeholder={t.subjects.writeHere}
        />
      </section>
    </div>
  );
}
