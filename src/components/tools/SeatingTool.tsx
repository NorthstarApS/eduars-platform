import { useEffect, useRef, useState } from "react";
import { uid } from "../../lib/classroom/id";
import { assignWithRules, evaluateSeating, gridSizeForCount, normalizeSeating, seatingFloorFit, seatingFloorSize, seatingMobileColumns, seatingUsesMobileReflow } from "../../lib/classroom/seating";
import type { Desk } from "../../lib/classroom/storage";
import { useClassroom } from "../classroom/state";
import { ToolSplit } from "../classroom/ToolSplit";

function shownSeatingMessage(message: string, seating: Record<string, string>) {
  if (message === "Reglen kræver, at de to elever sidder ved naboborde.") return seating.failTogether;
  if (message === "Reglen kræver, at de to elever ikke sidder ved naboborde.") return seating.failApart;
  if (message === "Der er ikke borde nok til alle elever.") return seating.failDesks;
  if (message === "Reglerne kan ikke opfyldes med de ledige borde.") return seating.failRules;
  return message;
}

export function SeatingTool() {
  const { t, cls, present, state, setState, ready } = useClassroom();
  const [assign, setAssign] = useState<string | null>(null);
  const [selectedDesk, setSelectedDesk] = useState<string | null>(null);
  const [ruleA, setRuleA] = useState("");
  const [ruleB, setRuleB] = useState("");
  const [ruleKind, setRuleKind] = useState<"together" | "apart">("together");
  const [note, setNote] = useState<string | null>(null);
  const dragged = useRef(false);
  const seatingRef = useRef<ReturnType<typeof normalizeSeating> | null>(null);
  const floorRef = useRef<HTMLElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  const [mobileReflow, setMobileReflow] = useState(false);
  const [mobileCols, setMobileCols] = useState(3);
  useEffect(() => {
    const update = () => {
      const width = window.innerWidth;
      setMobileReflow(seatingUsesMobileReflow(width));
      setMobileCols(seatingMobileColumns(width));
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!cls || !selectedDesk) return;
      const current = normalizeSeating(state.seating[cls.id]);
      const lockedIds = new Set(current.lockedDeskIds ?? []);
      if (lockedIds.has(selectedDesk)) return;
      const dx = event.key === "ArrowLeft" ? -16 : event.key === "ArrowRight" ? 16 : 0;
      const dy = event.key === "ArrowUp" ? -16 : event.key === "ArrowDown" ? 16 : 0;
      if (!dx && !dy) return;
      event.preventDefault();
      setState((s) => {
        const seatingNow = normalizeSeating(s.seating[cls.id]);
        return {
          ...s,
          seating: {
            ...s.seating,
            [cls.id]: {
              ...seatingNow,
              desks: seatingNow.desks.map((d) => (d.id === selectedDesk ? { ...d, x: Math.max(8, d.x + dx), y: Math.max(72, d.y + dy) } : d)),
            },
          },
        };
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cls, selectedDesk, setState, state.seating]);
  const seatingForFit = cls ? normalizeSeating(state.seating[cls.id]) : null;
  const floorSize = seatingFloorSize(seatingForFit?.desks ?? []);
  const floorWidth = floorSize.width;
  const floorHeight = floorSize.height;
  useEffect(() => {
    const el = floorRef.current;
    if (!el) return;
    const update = () => {
      if (seatingUsesMobileReflow(window.innerWidth)) {
        setFit(1);
        return;
      }
      const availW = Math.max(240, el.clientWidth - 12);
      const availH = Math.max(280, el.clientHeight - 12);
      const sample = el.querySelector(".edu-desk-top");
      const nameCssPx = sample ? Number.parseFloat(getComputedStyle(sample).fontSize) || undefined : undefined;
      setFit(seatingFloorFit({ availW, availH, floorW: floorWidth, floorH: floorHeight, nameCssPx, minVisualPx: 12 }));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [floorWidth, floorHeight, cls?.id, ready, mobileReflow]);
  const neededSeats = Math.max(present.length, cls?.students.length ?? 0);
  useEffect(() => {
    if (!ready || !cls) return;
    const classIdNow = cls.id;
    const current = normalizeSeating(state.seating[classIdNow]);
    const occupied = current.desks.some((desk) => desk.studentId);
    if (occupied || current.desks.length >= neededSeats) return;
    const size = gridSizeForCount(neededSeats);
    const desks: Desk[] = [];
    for (let r = 0; r < size.rows; r++) {
      for (let c = 0; c < size.cols; c++) {
        desks.push({ id: uid("desk"), x: 16 + c * 128, y: 78 + r * 118, studentId: null });
      }
    }
    setState((s) => {
      const latest = normalizeSeating(s.seating[classIdNow]);
      if (latest.desks.some((desk) => desk.studentId) || latest.desks.length >= neededSeats) return s;
      return { ...s, seating: { ...s.seating, [classIdNow]: { ...latest, cols: size.cols, rows: size.rows, desks, lockedDeskIds: [] } } };
    });
  }, [ready, cls, neededSeats, setState, state.seating]);
  if (!ready) return <p className="edu-main">{t.live.loading}</p>;
  if (!cls) {
    return (
      <div className="edu-main">
        <section className="edu-panel edu-empty-clay" style={{ ["--card-tint" as string]: "#fff1c7" }}>
          <img src="/illustrations/seating.jpg" alt="" width={140} height={140} />
          <h1>{t.tools.pladsplan.name}</h1>
          <p>{t.dash.emptyGroups}</p>
        </section>
      </div>
    );
  }
  const classId = cls.id;
  const seating = normalizeSeating(state.seating[classId]);
  seatingRef.current = seating;
  const used = new Set(seating.desks.map((d) => d.studentId).filter(Boolean) as string[]);
  const locked = new Set(seating.lockedDeskIds ?? []);

  function save(next: Partial<typeof seating>) {
    setState((s) => {
      const current = normalizeSeating(s.seating[classId]);
      return { ...s, seating: { ...s.seating, [classId]: { ...current, ...next } } };
    });
  }

  function placeStudent(deskId: string, studentId: string) {
    save({
      desks: seating.desks.map((d) => {
        const target = seating.desks.find((item) => item.id === deskId);
        if (d.id === deskId) return { ...d, studentId };
        if (d.studentId === studentId) return { ...d, studentId: target?.studentId && target.studentId !== studentId ? target.studentId : null };
        return d;
      }),
    });
    setAssign(null);
  }

  function nudgeDesk(dx: number, dy: number) {
    if (!selectedDesk || locked.has(selectedDesk)) return;
    save({
      desks: seating.desks.map((d) => (d.id === selectedDesk ? { ...d, x: Math.max(8, d.x + dx), y: Math.max(72, d.y + dy) } : d)),
    });
  }

  function makeGrid() {
    const fitted = seating.cols * seating.rows >= neededSeats ? { cols: seating.cols, rows: seating.rows } : gridSizeForCount(neededSeats);
    const desks: Desk[] = [];
    for (let r = 0; r < fitted.rows; r++) {
      for (let c = 0; c < fitted.cols; c++) {
        desks.push({ id: uid("desk"), x: 16 + c * 128, y: 78 + r * 118, studentId: null });
      }
    }
    save({ cols: fitted.cols, rows: fitted.rows, desks, lockedDeskIds: [] });
  }

  function assignClass() {
    let current = seating;
    if (current.desks.length < present.length) {
      const size = gridSizeForCount(present.length);
      const desks: Desk[] = [];
      for (let r = 0; r < size.rows; r++) {
        for (let c = 0; c < size.cols; c++) {
          desks.push({ id: uid("desk"), x: 16 + c * 128, y: 78 + r * 118, studentId: null });
        }
      }
      current = { ...current, cols: size.cols, rows: size.rows, desks, lockedDeskIds: [] };
    }
    const result = assignWithRules(current, present.map((s) => s.id));
    if (!result.ok) {
      setNote(shownSeatingMessage(result.message, t.seating));
      return;
    }
    setNote(null);
    save({ cols: current.cols, rows: current.rows, desks: result.desks, lockedDeskIds: current.lockedDeskIds });
  }

  function saveLayout() {
    const id = uid("lay");
    save({
      layouts: [...(seating.layouts ?? []), { id, name: `Layout ${(seating.layouts?.length ?? 0) + 1}`, desks: seating.desks }],
      activeLayoutId: id,
    });
  }

  return (
    <div ref={pageRef} className="edu-seating-shell" data-seating-board-first="1">
    <ToolSplit className="edu-main edu-seating-page">
      <section
        ref={floorRef}
        className="edu-stage edu-seating-floor"
        data-seating-floor="1"
        data-seating-fit={fit.toFixed(3)}
        data-seating-mobile-reflow={mobileReflow ? "1" : "0"}
        style={{ position: "relative", minHeight: 420, ["--seating-mobile-cols" as string]: String(mobileCols) }}
      >
        <div className="edu-seating-toolbar">
          <h1>
            {cls.name} · {t.tools.pladsplan.name}
          </h1>
          <div className="edu-seating-toolbar-actions">
            <button className="edu-btn edu-btn-primary" type="button" onClick={makeGrid}>
              {t.seating.grid}
            </button>
            <button className="edu-btn" type="button" onClick={assignClass}>
              {t.seating.assignRules}
            </button>
            <button className="edu-btn" type="button" onClick={saveLayout}>
              {t.seating.saveLayout}
            </button>
            <button
              className="edu-btn"
              type="button"
              onClick={() => {
                window.dispatchEvent(new Event("eduars-classroom-fullscreen"));
                void (pageRef.current ?? document.documentElement).requestFullscreen?.();
              }}
            >
              {t.fullscreen}
            </button>
          </div>
        </div>
        {mobileReflow ? <p className="edu-seating-mobile-hint">{t.seating.mobileHint}</p> : null}
        <div className="edu-seating-scale-slot" style={mobileReflow ? { width: "100%", height: "auto" } : { width: floorWidth * fit, height: floorHeight * fit }}>
        <div
          className="edu-seating-scale"
          style={mobileReflow ? { width: "100%", height: "auto", transform: "none" } : { width: floorWidth, height: floorHeight, transform: `scale(${fit})`, transformOrigin: "top left" }}
        >
        <h1 className="edu-print-title">
          {cls.name} · {t.tools.pladsplan.name}
        </h1>
        <div className="edu-seating-board" aria-hidden="true">
          {t.tools.tavle.name}
        </div>
        <div className="edu-teacher-desk" aria-hidden="true">
          {t.seating.teacherDesk}
        </div>
        {seating.desks.length === 0 ? (
          <div className="edu-empty-clay">
            <img src="/illustrations/seating.jpg" alt="" width={150} height={150} />
            <p>{t.dash.emptyFloor}</p>
            <button className="edu-btn edu-btn-primary" type="button" onClick={makeGrid}>
              {t.seating.grid}
            </button>
          </div>
        ) : null}
        {(mobileReflow ? [...seating.desks].sort((a, b) => a.y - b.y || a.x - b.x) : seating.desks).map((desk) => {
          const studentName = present.find((s) => s.id === desk.studentId)?.name ?? cls.students.find((s) => s.id === desk.studentId)?.name ?? "";
          return (
          <button
            key={desk.id}
            type="button"
            className="edu-desk"
            data-locked={locked.has(desk.id)}
            data-selected={selectedDesk === desk.id}
            data-occupied={desk.studentId ? "true" : "false"}
            data-student-id={desk.studentId ?? ""}
            data-student-name={studentName}
            title={studentName || undefined}
            style={
              mobileReflow
                ? { position: "relative", left: "auto", top: "auto", zIndex: selectedDesk === desk.id ? 40 : desk.studentId ? 20 : 1 }
                : {
                    left: desk.x,
                    top: desk.y,
                    zIndex: selectedDesk === desk.id ? 40 : desk.studentId ? 20 : 1,
                  }
            }
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              dragged.current = true;
              if (locked.has(desk.id)) return;
              const studentId = event.dataTransfer.getData("text/plain");
              if (studentId) placeStudent(desk.id, studentId);
            }}
            onClick={() => {
              setSelectedDesk(desk.id);
              if (locked.has(desk.id)) return;
              if (dragged.current) {
                dragged.current = false;
                return;
              }
              if (assign) {
                if (desk.studentId === assign) return;
                placeStudent(desk.id, assign);
                return;
              }
              if (desk.studentId) setAssign(desk.studentId);
            }}
            onDoubleClick={() => {
              const next = new Set(locked);
              if (next.has(desk.id)) next.delete(desk.id);
              else next.add(desk.id);
              save({ lockedDeskIds: [...next] });
            }}
            onPointerDown={(e) => {
              setSelectedDesk(desk.id);
              if (locked.has(desk.id)) return;
              if (mobileReflow) return;
              if ((e.target as HTMLElement).closest(".edu-desk-top") && desk.studentId) return;
              dragged.current = false;
              const originX = e.clientX;
              const originY = e.clientY;
              const startDeskX = desk.x;
              const startDeskY = desk.y;
              const scale = fit || 1;
              const move = (ev: PointerEvent) => {
                if (Math.hypot(ev.clientX - originX, ev.clientY - originY) > 4) dragged.current = true;
                const current = seatingRef.current;
                if (!current) return;
                save({
                  desks: current.desks.map((d) =>
                    d.id === desk.id
                      ? { ...d, x: startDeskX + (ev.clientX - originX) / scale, y: startDeskY + (ev.clientY - originY) / scale }
                      : d,
                  ),
                });
              };
              const up = () => {
                window.removeEventListener("pointermove", move);
                window.removeEventListener("pointerup", up);
              };
              window.addEventListener("pointermove", move);
              window.addEventListener("pointerup", up);
            }}
          >
            <span
              className="edu-desk-top"
              draggable={Boolean(desk.studentId) && !locked.has(desk.id)}
              onDragStart={(event) => {
                if (!desk.studentId) return;
                dragged.current = true;
                event.dataTransfer.setData("text/plain", desk.studentId);
                setAssign(desk.studentId);
              }}
            >
              {studentName || "—"}
              {locked.has(desk.id) ? ` · ${t.seating.locked}` : ""}
            </span>
            <span className="edu-desk-chair" aria-hidden="true">
              <span className="edu-desk-chair-back" />
              <span className="edu-desk-seat" />
              <span className="edu-desk-chair-legs" />
            </span>
          </button>
          );
        })}
        {seating.desks.length ? (
          <button
            className="edu-btn edu-seating-remove"
            type="button"
            onClick={() => {
              const last = [...seating.desks].reverse().find((d) => !locked.has(d.id));
              if (!last) return;
              save({
                desks: seating.desks
                  .filter((d) => d.id !== last.id)
                  .map((d) => d),
              });
            }}
          >
            {t.seating.removeDesk}
          </button>
        ) : null}
        </div>
        </div>
        {seating.desks.some((desk) => desk.studentId) ? (
          <ol className="edu-seating-namelist" data-seating-name-list="1">
            {[...seating.desks]
              .filter((desk) => desk.studentId)
              .sort((a, b) => a.y - b.y || a.x - b.x)
              .map((desk) => {
                const name = present.find((s) => s.id === desk.studentId)?.name ?? cls.students.find((s) => s.id === desk.studentId)?.name ?? "";
                return (
                  <li key={desk.id}>
                    <button
                      type="button"
                      className="edu-chip"
                      data-selected={assign === desk.studentId}
                      data-student-name={name}
                      onClick={() => {
                        setSelectedDesk(desk.id);
                        if (desk.studentId) setAssign(desk.studentId);
                      }}
                    >
                      {name}
                    </button>
                  </li>
                );
              })}
          </ol>
        ) : null}
      </section>
      <aside className="edu-panel">
        <label className="edu-field">
          {t.seating.cols}
          <input type="number" min={1} max={12} value={seating.cols} onChange={(e) => save({ cols: Number(e.target.value) })} />
        </label>
        <label className="edu-field">
          {t.seating.rows}
          <input type="number" min={1} max={12} value={seating.rows} onChange={(e) => save({ rows: Number(e.target.value) })} />
        </label>
        <button className="edu-btn edu-btn-primary" type="button" onClick={makeGrid}>
          {t.seating.grid}
        </button>
        <button className="edu-btn" type="button" onClick={() => save({ desks: [...seating.desks, { id: uid("desk"), x: 48, y: 48, studentId: null }] })}>
          {t.seating.addDesk}
        </button>
        <button className="edu-btn" type="button" onClick={() => save({ desks: seating.desks.map((d) => (locked.has(d.id) ? d : { ...d, studentId: null })) })}>
          {t.seating.clear}
        </button>
        <button className="edu-btn" type="button" onClick={assignClass}>
          {t.seating.assignRules}
        </button>
        <button className="edu-btn" type="button" onClick={saveLayout}>
          {t.seating.saveLayout}
        </button>
        {(seating.layouts ?? []).map((layout) => (
          <button key={layout.id} className="edu-btn" type="button" onClick={() => save({ desks: layout.desks, activeLayoutId: layout.id })}>
            {layout.name}
          </button>
        ))}
        <h3>{t.seating.rules}</h3>
        <select value={ruleA} onChange={(e) => setRuleA(e.target.value)}>
          <option value="">{t.seating.studentA}</option>
          {present.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select value={ruleB} onChange={(e) => setRuleB(e.target.value)}>
          <option value="">{t.seating.studentB}</option>
          {present.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select value={ruleKind} onChange={(e) => setRuleKind(e.target.value as "together" | "apart")}>
          <option value="together">{t.seating.together}</option>
          <option value="apart">{t.seating.apart}</option>
        </select>
        <button
          className="edu-btn"
          type="button"
          onClick={() => {
            if (!ruleA || !ruleB || ruleA === ruleB) return;
            save({ rules: [...(seating.rules ?? []), { a: ruleA, b: ruleB, kind: ruleKind }] });
          }}
        >
          {t.seating.addRule}
        </button>
        {note ? <p role="status">{note}</p> : null}
        {!evaluateSeating(seating).ok ? <p role="status">{shownSeatingMessage((evaluateSeating(seating) as { message: string }).message, t.seating)}</p> : null}
        <h3>{t.seating.unassigned}</h3>
        <p className="edu-muted">{t.seating.moveHint}</p>
        {present
          .filter((s) => !used.has(s.id))
          .map((s) => (
            <button
              key={s.id}
              className="edu-chip"
              type="button"
              draggable
              data-selected={assign === s.id}
              onDragStart={(event) => {
                event.dataTransfer.setData("text/plain", s.id);
                setAssign(s.id);
              }}
              onClick={() => setAssign(s.id)}
            >
              {s.name}
            </button>
          ))}
        {selectedDesk ? (
          <div className="edu-row">
            <button className="edu-btn" type="button" onClick={() => nudgeDesk(-16, 0)}>{t.seating.moveLeft}</button>
            <button className="edu-btn" type="button" onClick={() => nudgeDesk(16, 0)}>{t.seating.moveRight}</button>
            <button className="edu-btn" type="button" onClick={() => nudgeDesk(0, -16)}>{t.seating.moveUp}</button>
            <button className="edu-btn" type="button" onClick={() => nudgeDesk(0, 16)}>{t.seating.moveDown}</button>
            {seating.desks.find((desk) => desk.id === selectedDesk)?.studentId && !locked.has(selectedDesk) ? (
              <button
                className="edu-btn"
                type="button"
                onClick={() => {
                  save({ desks: seating.desks.map((d) => (d.id === selectedDesk ? { ...d, studentId: null } : d)) });
                  setAssign(null);
                }}
              >
                {t.seating.unseat}
              </button>
            ) : null}
          </div>
        ) : null}
        <button className="edu-btn" type="button" onClick={() => window.print()}>
          {t.print}
        </button>
        <a className="edu-btn" href={typeof window === "undefined" ? "#" : window.location.pathname.replace(/pladsplan\/?$/, "tavle/")}>
          {t.seating.showBoard}
        </a>
      </aside>
    </ToolSplit>
    </div>
  );
}
