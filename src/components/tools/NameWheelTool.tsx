import { useEffect, useRef, useState } from "react";
import { ColorWheel, useReducedMotion, wheelUsesNameBoard, WHEEL_PALETTE } from "../classroom/Wheel";
import { useClassroom } from "../classroom/state";

export function NameWheelTool() {
  const { t, present, cls, state, setState, ready } = useClassroom();
  const reduced = useReducedMotion();
  const [exclude, setExclude] = useState(true);
  const [drawn, setDrawn] = useState<string[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number | null>(null);
  const [face, setFace] = useState(present);
  const spinFace = useRef(present);
  const remaining = exclude ? present.filter((s) => !drawn.includes(s.id)) : present;
  const presentKey = present.map((s) => s.id).join("|");

  function persistDrawn(next: string[]) {
    if (!cls) return;
    setState((s) => ({ ...s, wheelDrawn: { ...(s.wheelDrawn ?? {}), [cls.id]: next } }));
  }

  useEffect(() => {
    if (!ready) return;
    const saved = (cls ? state.wheelDrawn?.[cls.id] : []) ?? [];
    const valid = saved.filter((id) => present.some((s) => s.id === id));
    const nextFace = exclude ? present.filter((s) => !valid.includes(s.id)) : present;
    setDrawn(valid);
    const pickId = cls ? state.wheelPick?.[cls.id] ?? null : null;
    const pick = pickId ? present.find((s) => s.id === pickId) ?? null : null;
    const remainingFace = nextFace.length ? nextFace : present;
    const pickOnRemaining = pick ? remainingFace.findIndex((s) => s.id === pick.id) : -1;
    const faceNow = pick && pickOnRemaining < 0 ? present : remainingFace;
    const pickIndex = pick ? faceNow.findIndex((s) => s.id === pick.id) : -1;
    setCurrent(pick?.name ?? null);
    setCurrentId(pick?.id ?? null);
    setCurrentIndex(pickIndex >= 0 ? pickIndex : null);
    setFace(faceNow);
    spinFace.current = faceNow;
    // Do not depend on wheelPick: a completed spin must keep the slice index that was just drawn.
  }, [ready, cls?.id, presentKey]);

  if (!present.length) {
    return (
      <div className="edu-main">
        <section className="edu-panel edu-empty-clay" style={{ ["--card-tint" as string]: "#dcd4fa" }}>
          <img src="/illustrations/wheel.jpg" alt="" width={140} height={140} />
          <h1>{t.tools.navnehjul.name}</h1>
          <p>{t.wheel.empty || t.dash.emptyWheel}</p>
        </section>
      </div>
    );
  }
  return (
    <div
      className="edu-main edu-brain-layout edu-wheel-stage edu-wheel-page"
      data-wheel-has-result={current ? "1" : "0"}
    >
      <div className="edu-wheel-cluster">
      <ColorWheel
        labels={face.map((s) => s.name)}
        reduced={reduced}
        spinLabel={t.wheel.spin}
        selectedIndex={currentIndex}
        selectedLabel={current}
        rimPresentation={wheelUsesNameBoard(face.length) ? "board" : "names"}
        prepareSpin={() => {
          const next = remaining.length ? remaining : [];
          spinFace.current = next;
          setFace(next);
          setCurrentIndex(null);
          return next.map((s) => s.name);
        }}
        onPick={(i) => {
          const person = spinFace.current[i];
          if (!person) return;
          setCurrent(person.name);
          setCurrentId(person.id);
          setCurrentIndex(i);
          setDrawn((d) => {
            const next = d.includes(person.id) ? d : [...d, person.id];
            persistDrawn(next);
            return next;
          });
          if (cls) {
            setState((s) => ({ ...s, wheelPick: { ...(s.wheelPick ?? {}), [cls.id]: person.id } }));
          }
        }}
      />
      </div>
      <section
        className="edu-stage edu-wheel-result"
        data-wheel-result="1"
        data-wheel-selected-id={currentId ?? ""}
        data-wheel-selected-name={current ?? ""}
        data-wheel-selected-index={currentIndex == null || currentIndex < 0 ? "" : String(currentIndex)}
      >
        <p className="edu-kicker">{t.tools.navnehjul.name}</p>
        <label className="edu-row">
          <input type="checkbox" checked={exclude} onChange={(e) => setExclude(e.target.checked)} />
          {t.wheel.exclude}
        </label>
        {current ? (
          <h2 className="edu-wheel-pick" data-wheel-selected-name={current}>
            {current}
          </h2>
        ) : (
          <div className="edu-empty-clay">
            <img src="/illustrations/wheel.jpg" alt="" width={120} height={120} />
            <p className="edu-muted">{t.wheel.spin}</p>
          </div>
        )}
        {current && currentIndex != null && currentIndex >= 0 ? (
          <p className="edu-wheel-marker" data-wheel-marker={String(currentIndex + 1)}>
            {currentIndex + 1} · {current}
          </p>
        ) : null}
        <p className="edu-wheel-count">
          {drawn.length} / {present.length}
        </p>
        {drawn.length ? (
          <div className="edu-wheel-drawn">
            {drawn.map((id) => (
              <span key={id} className="edu-chip">
                {present.find((s) => s.id === id)?.name ?? id}
              </span>
            ))}
          </div>
        ) : null}
        <button
          className="edu-btn"
          type="button"
          onClick={() => {
            setDrawn([]);
            persistDrawn([]);
            if (cls) setState((s) => ({ ...s, wheelPick: { ...(s.wheelPick ?? {}), [cls.id]: null } }));
            setCurrent(null);
            setCurrentId(null);
            setCurrentIndex(null);
            setFace(present);
            spinFace.current = present;
          }}
        >
          {t.wheel.reset}
        </button>
      </section>
      {face.length > 8 || wheelUsesNameBoard(face.length) ? (
        <section className="edu-wheel-names-panel" data-wheel-name-board="1" data-wheel-compact-board="1" aria-labelledby="edu-wheel-names-title">
          <h2 id="edu-wheel-names-title">{t.wheel.namesBoard}</h2>
          <p className="edu-muted edu-wheel-names-hint">{t.wheel.namesBoardHint}</p>
          <p className="edu-muted edu-wheel-names-compact-hint">{t.wheel.namesBoardCompactHint}</p>
          <ol className="edu-wheel-names" aria-label={t.wheel.namesBoard}>
            {face.map((s, i) => (
              <li
                key={s.id}
                data-wheel-name-id={s.id}
                data-wheel-name={s.name}
                data-selected={currentId === s.id ? "true" : "false"}
                style={{ ["--slice-tint" as string]: WHEEL_PALETTE[i % WHEEL_PALETTE.length] }}
              >
                <span className="edu-wheel-num">{i + 1}</span>
                <span>{s.name}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
