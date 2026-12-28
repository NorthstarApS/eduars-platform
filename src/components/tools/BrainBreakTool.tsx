import { useEffect, useMemo, useState } from "react";
import { BRAIN_BREAKS, filterBreaks, wheelSample, type BrainBreak } from "../../lib/classroom/brainbreaks";
import { localizeBrainBreaks } from "../../lib/classroom/content-i18n";
import { formatMs } from "../../lib/classroom/timer";
import { ColorWheel, useReducedMotion } from "../classroom/Wheel";
import { useClassroom } from "../classroom/state";

export function BrainBreakTool() {
  const { t, state, setState } = useClassroom();
  const breaks = useMemo(() => localizeBrainBreaks(BRAIN_BREAKS, state.uiLang), [state.uiLang]);
  const reduced = useReducedMotion();
  const [kind, setKind] = useState("all");
  const [age, setAge] = useState("all");
  const [maxSec, setMaxSec] = useState(0);
  const [traditional, setTraditional] = useState(false);
  const [favOnly, setFavOnly] = useState(false);
  const favs = state.brainFavs ?? [];
  const [picked, setPicked] = useState<BrainBreak | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [wheelSeed, setWheelSeed] = useState(1);

  const filtered = useMemo(() => {
    let list = filterBreaks(breaks, {
      kind: kind === "all" ? undefined : kind,
      age: age === "all" ? undefined : age,
      maxSec: maxSec || undefined,
      traditional: traditional || undefined,
    });
    if (favOnly) list = list.filter((b) => favs.includes(b.id));
    return list;
  }, [kind, age, maxSec, traditional, favOnly, favs, breaks]);

  const wheel = useMemo(() => wheelSample(filtered, 8, wheelSeed), [filtered, wheelSeed]);
  const labels = wheel.map((b) => b.title);
  const running = endsAt != null;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [running]);
  const remain = endsAt ? Math.max(0, endsAt - now) : 0;

  function saveFav(id: string) {
    setState((s) => {
      const prev = s.brainFavs ?? [];
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem("eduars.brain.fav", JSON.stringify(next));
      } catch {
        /* cache only */
      }
      return { ...s, brainFavs: next };
    });
  }

  return (
    <div className="edu-main">
      <div className="edu-panel keep edu-row" style={{ marginBottom: 16 }}>
        <label>
          {t.brain.type}{" "}
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="all">{t.brain.allTypes}</option>
            <option value="movement">{t.brain.movement}</option>
            <option value="calm">{t.brain.calm}</option>
            <option value="sound">{t.brain.sound}</option>
            <option value="focus">{t.brain.focus}</option>
          </select>
        </label>
        <label>
          {t.brain.age}{" "}
          <select value={age} onChange={(e) => setAge(e.target.value)}>
            <option value="all">{t.brain.allAges}</option>
            <option value="indskoling">{t.brain.indskoling}</option>
            <option value="mellemtrin">{t.brain.mellemtrin}</option>
            <option value="udskoling">{t.brain.udskoling}</option>
          </select>
        </label>
        <label>
          {t.brain.time}{" "}
          <select value={maxSec} onChange={(e) => setMaxSec(Number(e.target.value))}>
            <option value={0}>{t.brain.allDur}</option>
            <option value={45}>≤ 45s</option>
            <option value={60}>≤ 1 min</option>
            <option value={90}>≤ 1.5 min</option>
          </select>
        </label>
        <button className="edu-pill" type="button" aria-pressed={traditional} onClick={() => setTraditional((v) => !v)}>
          {t.brain.known}
        </button>
        <button className="edu-pill" type="button" aria-pressed={favOnly} onClick={() => setFavOnly((v) => !v)}>
          {t.brain.favOnly}
        </button>
        <button className="edu-pill" type="button" onClick={() => setListOpen((v) => !v)}>
          {t.brain.seeList} ({filtered.length})
        </button>
        {filtered.length > 8 ? (
          <button className="edu-btn" type="button" onClick={() => setWheelSeed((n) => n + 1)}>
            {t.brain.shuffleWheel}
          </button>
        ) : null}
      </div>
      {filtered.length > 8 ? <p className="edu-muted">{t.brain.wheelSample}</p> : null}
      <div className="edu-brain-layout">
        <ColorWheel
          labels={labels}
          reduced={reduced}
          spinLabel={t.brain.spin}
          onPick={(i) => setPicked(wheel[i] ?? wheel[0] ?? null)}
        />
        <section className="edu-stage">
          {picked ? (
            <>
              <div className="edu-row edu-muted">
                <span>
                  {picked.kind === "calm"
                    ? t.brain.calm
                    : picked.kind === "movement"
                      ? t.brain.movement
                      : picked.kind === "sound"
                        ? t.brain.sound
                        : picked.kind === "focus"
                          ? t.brain.focus
                          : picked.kind}
                </span>
                <span>
                  {t.brain.duration
                    .replace("{min}", String(Math.floor(picked.durationSec / 60)))
                    .replace("{sec}", String(picked.durationSec % 60))}
                </span>
                <span>{picked.grouping === "pair" ? t.brain.pair : t.brain.class}</span>
                <button className="edu-star" type="button" aria-pressed={favs.includes(picked.id)} onClick={() => saveFav(picked.id)}>
                  ★
                </button>
              </div>
              <h2>{picked.title}</h2>
              <p style={{ fontSize: "1.15rem" }}>{picked.body}</p>
              <div className="edu-actions">
                <button
                  className="edu-btn edu-btn-primary"
                  type="button"
                  onClick={() => setEndsAt(Date.now() + picked.durationSec * 1000)}
                >
                  {t.start}
                </button>
                <button className="edu-btn" type="button" onClick={() => setPicked(filtered[Math.floor(Math.random() * filtered.length)] ?? null)}>
                  {t.brain.spinAgain}
                </button>
              </div>
              {running ? <p className="edu-big-time">{formatMs(remain)}</p> : null}
            </>
          ) : (
            <div className="edu-empty-clay">
              <img src="/illustrations/brain.jpg" alt="" width={140} height={140} />
              <p className="edu-muted">{filtered.length ? t.brain.spin : t.brain.empty}</p>
            </div>
          )}
        </section>
      </div>
      {listOpen ? (
        <ul>
          {filtered.map((b) => (
            <li key={b.id}>
              <button type="button" className="edu-btn edu-btn-quiet" onClick={() => setPicked(b)}>
                {b.title}
              </button>{" "}
              {b.durationSec}s
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
