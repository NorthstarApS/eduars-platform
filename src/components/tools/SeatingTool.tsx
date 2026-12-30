import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EduIcons } from "../ui/EduIcons";
import { uid } from "../../lib/classroom/id";
import {
  assignWithRules,
  evaluateSeating,
  gridSizeForCount,
  normalizeSeating,
  placeOrSwapStudent,
  seatingFloorFit,
  seatingFloorSize,
  seatingUsesNarrowPan,
  toggleDeskLock,
  unseatStudent,
} from "../../lib/classroom/seating";
import { dndMessages } from "../../lib/classroom/dnd-i18n";
import type { Desk, SeatingState, Student } from "../../lib/classroom/storage";
import { useClassroom } from "../classroom/state";
import { ToolSplit } from "../classroom/ToolSplit";
import { computeMoveSnap, useUndoRedo, type DropEvent, type SnapGuide } from "../../lib/dnd";
import { DndProvider, DragHandle, SnapGuidesOverlay, useDnd, useDraggable, useDroppable } from "../dnd";

const DESK_W = 132;
const DESK_H = 84;
const FLOOR_MIN_W = 820;
const FLOOR_MIN_H = 620;

function shownSeatingMessage(message: string, seating: Record<string, string>) {
  if (message === "Reglen kræver, at de to elever sidder ved naboborde.") return seating.failTogether;
  if (message === "Reglen kræver, at de to elever ikke sidder ved naboborde.") return seating.failApart;
  if (message === "Der er ikke borde nok til alle elever.") return seating.failDesks;
  if (message === "Reglerne kan ikke opfyldes med de ledige borde.") return seating.failRules;
  return message;
}

export function SeatingTool({ presentation = false }: { presentation?: boolean }) {
  const dropHandlerRef = useRef<((ev: DropEvent) => void) | null>(null);
  return (
    <DndProvider
      onDrop={(ev) => dropHandlerRef.current?.(ev)}
      renderOverlay={(item) => (
        <span className="edu-dnd-overlay-pill">{item.label ?? item.id}</span>
      )}
    >
      <SeatingToolInner presentation={presentation} dropHandlerRef={dropHandlerRef} />
    </DndProvider>
  );
}

function SeatingToolInner({
  presentation,
  dropHandlerRef,
}: {
  presentation: boolean;
  dropHandlerRef: { current: ((ev: DropEvent) => void) | null };
}) {
  const { t, cls, present, state, setState, ready } = useClassroom();
  const dnd = dndMessages(state.uiLang);
  const { announce, pickedItem, pickWithKeyboard, dropPickedOn, cancelDrag } = useDnd();

  const [selectedDesk, setSelectedDesk] = useState<string | null>(null);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [localClassroomView, setLocalClassroomView] = useState(false);
  const [ruleA, setRuleA] = useState("");
  const [ruleB, setRuleB] = useState("");
  const [ruleKind, setRuleKind] = useState<"together" | "apart">("together");
  const [note, setNote] = useState<string | null>(null);
  const [assign, setAssign] = useState<string | null>(null);
  const [deskDraft, setDeskDraft] = useState<{ id: string; x: number; y: number } | null>(null);
  const floorRef = useRef<HTMLElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  const [narrowPan, setNarrowPan] = useState(false);
  const [guides, setGuides] = useState<SnapGuide[]>([]);

  const isClassroomView = presentation || state.mode === "classroom" || localClassroomView;
  const classId = cls?.id ?? "";
  const seating = useMemo(() => normalizeSeating(classId ? state.seating[classId] : undefined), [classId, state.seating]);

  const applySeating = useCallback(
    (next: SeatingState) => {
      if (!classId) return;
      setState((s) => ({ ...s, seating: { ...s.seating, [classId]: next } }));
    },
    [classId, setState],
  );

  const history = useUndoRedo<SeatingState>({
    current: seating,
    onApply: applySeating,
    enabled: !isClassroomView && Boolean(cls),
    resetKey: classId || "none",
  });

  const commitSeating = useCallback(
    (next: SeatingState, announcement?: string) => {
      history.commit(next);
      if (announcement) announce(announcement);
    },
    [announce, history],
  );

  const savePartial = useCallback(
    (patch: Partial<SeatingState>, announcement?: string) => {
      commitSeating({ ...seating, ...patch }, announcement);
    },
    [commitSeating, seating],
  );

  const locked = useMemo(() => new Set(seating.lockedDeskIds ?? []), [seating.lockedDeskIds]);

  const effectiveDesks = useMemo(() => {
    if (!deskDraft) return seating.desks;
    return seating.desks.map((d) => (d.id === deskDraft.id ? { ...d, x: deskDraft.x, y: deskDraft.y } : d));
  }, [deskDraft, seating.desks]);

  const floorBounds = useMemo(() => {
    const maxX = effectiveDesks.reduce((m, d) => Math.max(m, d.x + DESK_W + 40), FLOOR_MIN_W);
    const maxY = effectiveDesks.reduce((m, d) => Math.max(m, d.y + DESK_H + 40), FLOOR_MIN_H);
    return { w: maxX, h: maxY };
  }, [effectiveDesks]);

  const handleStudentDrop = useCallback(
    (studentId: string, target: DropEvent["target"]) => {
      if (!target) return;
      if (target.id === "seating-unplaced") {
        const res = unseatStudent(seating, studentId);
        if (!res.ok) {
          if (res.reason === "locked") {
            setNote(dnd.seatingSeatLockedNotice);
            announce(dnd.seatingSeatLockedNotice, "assertive");
          }
          return;
        }
        setNote(null);
        commitSeating(res.seating, dnd.seatingStudentUnplaced);
        return;
      }
      if (target.containerId === "seating-desk") {
        const deskId = String((target.data as { deskId?: string } | undefined)?.deskId ?? "");
        if (!deskId) return;
        const res = placeOrSwapStudent(seating, studentId, deskId);
        if (!res.ok) {
          if (res.reason === "locked") {
            setNote(dnd.seatingSeatLockedNotice);
            announce(dnd.seatingSeatLockedNotice, "assertive");
          }
          return;
        }
        if (res.kind === "noop") return;
        setNote(null);
        commitSeating(
          res.seating,
          res.kind === "swapped" ? dnd.seatingStudentSwapped : dnd.seatingStudentPlaced,
        );
      }
    },
    [
      announce,
      commitSeating,
      dnd.seatingSeatLockedNotice,
      dnd.seatingStudentPlaced,
      dnd.seatingStudentSwapped,
      dnd.seatingStudentUnplaced,
      seating,
    ],
  );

  dropHandlerRef.current = (ev: DropEvent) => {
    if (ev.item.type !== "seating-student") return;
    const studentId = String((ev.item.data as { studentId?: string } | undefined)?.studentId ?? "");
    if (!studentId) return;
    handleStudentDrop(studentId, ev.target);
  };

  // Keyboard desk movement (Arrow keys nudge selected unlocked desk)
  useEffect(() => {
    if (isClassroomView || !cls || !selectedDesk) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) {
        return;
      }
      if (locked.has(selectedDesk)) return;
      const step = event.shiftKey ? 4 : 16;
      const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
      const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
      if (!dx && !dy) return;
      event.preventDefault();
      savePartial(
        {
          desks: seating.desks.map((d) =>
            d.id === selectedDesk ? { ...d, x: Math.max(8, d.x + dx), y: Math.max(72, d.y + dy) } : d,
          ),
        },
        dnd.seatingDeskMoved,
      );
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cls, dnd.seatingDeskMoved, isClassroomView, locked, savePartial, seating.desks, selectedDesk]);

  useEffect(() => {
    const update = () => {
      setNarrowPan(seatingUsesNarrowPan(window.innerWidth));
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  const seatingForFit = cls ? normalizeSeating(state.seating[cls.id]) : null;
  const floorSize = seatingFloorSize(seatingForFit?.desks ?? []);
  const floorWidth = floorSize.width;
  const floorHeight = floorSize.height;
  useEffect(() => {
    const el = floorRef.current;
    if (!el) return;
    const update = () => {
      const availW = Math.max(240, el.clientWidth - 12);
      const availH = Math.max(280, el.clientHeight - 12);
      const sample = el.querySelector(".edu-desk-top, .edu-desk-student-btn");
      const nameCssPx = sample ? Number.parseFloat(getComputedStyle(sample).fontSize) || undefined : undefined;
      setFit(seatingFloorFit({ availW, availH, floorW: floorWidth, floorH: floorHeight, nameCssPx, minVisualPx: 12.25 }));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [floorWidth, floorHeight, cls?.id, ready, narrowPan]);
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
          <img src="/illustrations/v2/pladsplan.svg" alt="" width={140} height={140} />
          <h1>{t.tools.pladsplan.name}</h1>
          <p>{t.dash.emptyGroups}</p>
        </section>
      </div>
    );
  }

  const used = new Set(seating.desks.map((d) => d.studentId).filter(Boolean) as string[]);
  const unplacedStudents = present.filter((s) => !used.has(s.id));
  const placedCount = seating.desks.filter((d) => Boolean(d.studentId)).length;
  const studentName = (id: string | null) =>
    id ? present.find((s) => s.id === id)?.name ?? cls.students.find((s) => s.id === id)?.name ?? "—" : null;

  function nudgeDesk(dx: number, dy: number) {
    if (!selectedDesk || locked.has(selectedDesk)) return;
    savePartial(
      {
        desks: seating.desks.map((d) =>
          d.id === selectedDesk ? { ...d, x: Math.max(8, d.x + dx), y: Math.max(72, d.y + dy) } : d,
        ),
      },
      dnd.seatingDeskMoved,
    );
  }

  function makeGrid() {
    const fitted = seating.cols * seating.rows >= neededSeats ? { cols: seating.cols, rows: seating.rows } : gridSizeForCount(neededSeats);
    const desks: Desk[] = [];
    for (let r = 0; r < fitted.rows; r++) {
      for (let c = 0; c < fitted.cols; c++) {
        desks.push({ id: uid("desk"), x: 16 + c * 128, y: 78 + r * 118, studentId: null });
      }
    }
    savePartial({ cols: fitted.cols, rows: fitted.rows, desks, lockedDeskIds: [] });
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
    commitSeating({ ...current, desks: result.desks }, dnd.seatingStudentPlaced);
  }

  const floorSection = (
    <section
      ref={floorRef}
      className="edu-stage edu-seating-floor edu-seating-floor-v2"
      data-classroom-view={isClassroomView ? "true" : "false"}
      data-seating-floor="1"
      data-seating-fit={fit.toFixed(3)}
      data-seating-mobile-reflow="0"
      data-seating-spatial="1"
      data-seating-narrow-pan={narrowPan ? "1" : "0"}
      aria-label={t.tools.pladsplan.name}
    >
      <h1 className="edu-print-title">
        {cls.name} · {t.tools.pladsplan.name}
      </h1>
      {narrowPan ? <p className="edu-seating-mobile-hint">{t.seating.mobileHint}</p> : null}
      <div className="edu-seating-scale-slot" style={{ width: floorWidth * fit, height: floorHeight * fit }}>
      <div
        className="edu-seating-canvas edu-seating-scale"
        style={{ width: Math.max(floorBounds.w, floorWidth), height: Math.max(floorBounds.h, floorHeight), transform: `scale(${fit})`, transformOrigin: "top left" }}
      >
        <div className="edu-seating-board" aria-hidden="true">
          {t.tools.tavle.name}
        </div>
        <div className="edu-teacher-desk" aria-hidden="true">
          {t.seating.teacherDesk}
        </div>
        <SnapGuidesOverlay guides={guides} width={floorBounds.w} height={floorBounds.h} />
        {effectiveDesks.length === 0 ? (
          <div className="edu-empty-clay">
            <img src="/illustrations/v2/pladsplan.svg" alt="" width={140} height={140} />
            <p>{t.dash.emptyFloor}</p>
            {!isClassroomView ? (
              <button className="edu-btn edu-btn-primary" type="button" onClick={makeGrid}>
                {t.seating.grid}
              </button>
            ) : null}
          </div>
        ) : null}
        {effectiveDesks.map((desk) => {
          const isLocked = locked.has(desk.id);
          const name = studentName(desk.studentId);
          return (
            <SeatingDeskCard
              key={desk.id}
              desk={desk}
              studentName={name}
              isLocked={isLocked}
              isSelected={!isClassroomView && selectedDesk === desk.id}
              readOnly={isClassroomView}
              snapEnabled={snapEnabled}
              floorBounds={floorBounds}
              peers={seating.desks
                .filter((d) => d.id !== desk.id)
                .map((d) => ({ id: d.id, x: d.x, y: d.y, w: DESK_W, h: DESK_H }))}
              dnd={dnd}
              lockedLabel={t.seating.locked}
              onSelect={() => setSelectedDesk(desk.id)}
              onToggleLock={() => {
                const next = toggleDeskLock(seating, desk.id);
                commitSeating(next, isLocked ? dnd.seatingUnlockSeat : dnd.seatingLockSeat);
              }}
              onDeskDraft={(draftPos, nextGuides) => {
                setDeskDraft(draftPos);
                setGuides(nextGuides);
              }}
              onDeskCommit={(finalPos) => {
                setDeskDraft(null);
                setGuides([]);
                const orig = seating.desks.find((d) => d.id === desk.id);
                if (!orig || (orig.x === finalPos.x && orig.y === finalPos.y)) return;
                savePartial(
                  {
                    desks: seating.desks.map((d) => (d.id === desk.id ? { ...d, x: finalPos.x, y: finalPos.y } : d)),
                  },
                  dnd.seatingDeskMoved,
                );
              }}
              onDeskClick={() => {
                if (isClassroomView) return;
                setSelectedDesk(desk.id);
                if (pickedItem && pickedItem.type === "seating-student") {
                  if (isLocked) {
                    setNote(dnd.seatingSeatLockedNotice);
                    announce(dnd.seatingSeatLockedNotice, "assertive");
                    return;
                  }
                  dropPickedOn("desk-" + desk.id);
                  return;
                }
                if (assign) {
                  if (isLocked) {
                    setNote(dnd.seatingSeatLockedNotice);
                    announce(dnd.seatingSeatLockedNotice, "assertive");
                    return;
                  }
                  handleStudentDrop(assign, { id: "desk-" + desk.id, containerId: "seating-desk", accepts: ["seating-student"], data: { deskId: desk.id } });
                  setAssign(null);
                  return;
                }
                if (desk.studentId && !isLocked) {
                  pickWithKeyboard(
                    {
                      id: "student-" + desk.studentId,
                      type: "seating-student",
                      sourceContainerId: "seating-desk",
                      label: name ?? desk.studentId,
                      data: { studentId: desk.studentId },
                    },
                    dnd.seatingPickedStudent,
                  );
                }
              }}
            />
          );
        })}
      </div>
      </div>
      {seating.desks.some((desk) => desk.studentId) ? (
        <ol className="edu-seating-namelist" data-seating-name-list="1">
          {[...seating.desks]
            .filter((desk) => desk.studentId)
            .sort((a, b) => a.y - b.y || a.x - b.x)
            .map((desk) => {
              const name = studentName(desk.studentId) ?? "";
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
  );

  // Clean Classroom Mode / Presentation View
  if (isClassroomView) {
    return (
      <div className="edu-main edu-seating-present-wrap">
        <div className="edu-seating-present-header">
          <div>
            <h1>
              {cls.name} · {t.tools.pladsplan.name}
            </h1>
            <div className="edu-seating-stats" style={{ marginTop: 6 }}>
              <span className="edu-seating-stat-pill">
                {placedCount} / {present.length} {dnd.seatingPlacedCount}
              </span>
              {locked.size > 0 ? (
                <span className="edu-seating-stat-pill">
                  <EduIcons.Lock size={13} aria-hidden="true" />
                  {locked.size} {dnd.seatingLockedCount}
                </span>
              ) : null}
            </div>
          </div>
          {!presentation ? (
            <button
              type="button"
              className="edu-btn edu-btn-primary"
              onClick={() => {
                setLocalClassroomView(false);
                if (state.mode === "classroom") {
                  setState((s) => ({ ...s, mode: "studio" }));
                }
              }}
            >
              <EduIcons.Pencil size={15} aria-hidden="true" /> {dnd.seatingEditMode}
            </button>
          ) : null}
        </div>
        {floorSection}
      </div>
    );
  }

  const ruleEval = evaluateSeating(seating);

  return (
    <div ref={pageRef} className="edu-seating-shell" data-seating-board-first="1">
    <ToolSplit className="edu-main edu-seating-page">
      <aside className="edu-panel">
        <div className="edu-seating-header">
          <div className="edu-seating-stats">
            <span className="edu-seating-stat-pill">
              {placedCount}/{present.length} {dnd.seatingPlacedCount}
            </span>
            <span className="edu-seating-stat-pill">
              <EduIcons.Lock size={12} aria-hidden="true" /> {locked.size}
            </span>
          </div>
        </div>

        <div className="edu-dnd-bar" style={{ marginBottom: 10 }}>
          <button
            type="button"
            className="edu-dnd-tool-btn"
            disabled={!history.canUndo}
            onClick={() => {
              if (history.undo()) announce(dnd.boardUndoApplied);
            }}
            aria-label={dnd.undo}
            title={dnd.undo + " (Ctrl+Z)"}
          >
            <EduIcons.Undo2 size={15} aria-hidden="true" />
            <span>{dnd.undo}</span>
          </button>
          <button
            type="button"
            className="edu-dnd-tool-btn"
            disabled={!history.canRedo}
            onClick={() => {
              if (history.redo()) announce(dnd.boardRedoApplied);
            }}
            aria-label={dnd.redo}
            title={dnd.redo + " (Ctrl+Shift+Z)"}
          >
            <EduIcons.Redo2 size={15} aria-hidden="true" />
            <span>{dnd.redo}</span>
          </button>
          <button
            type="button"
            className="edu-dnd-tool-btn"
            aria-pressed={snapEnabled}
            aria-label={dnd.snapToggle}
            onClick={() => setSnapEnabled((v) => !v)}
          >
            <EduIcons.Magnet size={15} aria-hidden="true" />
            <span>{snapEnabled ? dnd.snapOn : dnd.snapOff}</span>
          </button>
          <button
            type="button"
            className="edu-dnd-tool-btn"
            onClick={() => setLocalClassroomView(true)}
          >
            <EduIcons.Monitor size={15} aria-hidden="true" />
            <span>{dnd.seatingClassroomMode}</span>
          </button>
        </div>

        <UnplacedDropZone
          students={unplacedStudents}
          pickedItem={pickedItem}
          dnd={dnd}
          title={t.seating.unassigned}
          onPickStudent={(student) => {
            if (pickedItem?.id === "student-" + student.id) {
              cancelDrag();
              return;
            }
            pickWithKeyboard(
              {
                id: "student-" + student.id,
                type: "seating-student",
                sourceContainerId: "seating-unplaced",
                label: student.name,
                data: { studentId: student.id },
              },
              dnd.seatingPickedStudent,
            );
          }}
          onDropPickedHere={() => dropPickedOn("seating-unplaced")}
          onCancelPick={() => cancelDrag()}
        />

        {note ? (
          <p role="status" className="edu-muted" style={{ marginTop: 8, fontWeight: 600 }}>
            {note}
          </p>
        ) : null}
        {!ruleEval.ok ? (
          <p role="status" style={{ marginTop: 6, color: "var(--edu-danger, #9b1c3a)", fontWeight: 600 }}>
            {shownSeatingMessage(ruleEval.message, t.seating)}
          </p>
        ) : null}

        <div className="edu-row" style={{ marginTop: 12 }}>
          <label className="edu-field" style={{ flex: 1 }}>
            {t.seating.cols}
            <input type="number" min={1} max={10} value={seating.cols} onChange={(e) => savePartial({ cols: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })} />
          </label>
          <label className="edu-field" style={{ flex: 1 }}>
            {t.seating.rows}
            <input type="number" min={1} max={10} value={seating.rows} onChange={(e) => savePartial({ rows: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })} />
          </label>
        </div>

        <button className="edu-btn edu-btn-primary" type="button" onClick={makeGrid}>
          {t.seating.grid}
        </button>
        <button
          className="edu-btn"
          type="button"
          onClick={() => savePartial({ desks: [...seating.desks, { id: uid("desk"), x: 48, y: 96, studentId: null }] })}
        >
          {t.seating.addDesk}
        </button>
        <button
          className="edu-btn"
          type="button"
          onClick={() =>
            savePartial({
              desks: seating.desks.map((d) => (locked.has(d.id) ? d : { ...d, studentId: null })),
            })
          }
        >
          {t.seating.clear}
        </button>
        <button
          className="edu-btn"
          type="button"
          onClick={assignClass}
        >
          {t.seating.assignRules}
        </button>

        {selectedDesk ? (
          <div style={{ marginTop: 10 }}>
            <div className="edu-row">
              <button className="edu-btn" type="button" onClick={() => nudgeDesk(-16, 0)}>{t.seating.moveLeft}</button>
              <button className="edu-btn" type="button" onClick={() => nudgeDesk(16, 0)}>{t.seating.moveRight}</button>
              <button className="edu-btn" type="button" onClick={() => nudgeDesk(0, -16)}>{t.seating.moveUp}</button>
              <button className="edu-btn" type="button" onClick={() => nudgeDesk(0, 16)}>{t.seating.moveDown}</button>
            </div>
            {!locked.has(selectedDesk) ? (
              <button
                className="edu-btn"
                type="button"
                style={{ marginTop: 6 }}
                onClick={() => {
                  savePartial({ desks: seating.desks.filter((d) => d.id !== selectedDesk) });
                  setSelectedDesk(null);
                }}
              >
                <EduIcons.Trash2 size={14} aria-hidden="true" /> {dnd.seatingRemoveSelected}
              </button>
            ) : null}
          </div>
        ) : null}

        <button
          className="edu-btn"
          type="button"
          style={{ marginTop: 8 }}
          onClick={() => {
            const id = uid("lay");
            savePartial({
              layouts: [...(seating.layouts ?? []), { id, name: `Layout ${(seating.layouts?.length ?? 0) + 1}`, desks: seating.desks }],
              activeLayoutId: id,
            });
          }}
        >
          {t.seating.saveLayout}
        </button>
        {(seating.layouts ?? []).map((layout) => (
          <button key={layout.id} className="edu-btn" type="button" onClick={() => savePartial({ desks: layout.desks, activeLayoutId: layout.id })}>
            {layout.name}
          </button>
        ))}

        <h3>{t.seating.rules}</h3>
        <select value={ruleA} onChange={(e) => setRuleA(e.target.value)} aria-label={t.seating.studentA}>
          <option value="">{t.seating.studentA}</option>
          {present.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select value={ruleB} onChange={(e) => setRuleB(e.target.value)} aria-label={t.seating.studentB}>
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
            savePartial({ rules: [...(seating.rules ?? []), { a: ruleA, b: ruleB, kind: ruleKind }] });
          }}
        >
          {t.seating.addRule}
        </button>
        {(seating.rules ?? []).map((rule, idx) => (
          <div key={`${rule.a}-${rule.b}-${idx}`} className="edu-seating-rule-row">
            <span>
              {studentName(rule.a) ?? "?"} &amp; {studentName(rule.b) ?? "?"} ({rule.kind === "together" ? t.seating.together : t.seating.apart})
            </span>
            <button
              type="button"
              className="edu-widget-chrome-btn"
              aria-label={dnd.seatingDeleteRule}
              onClick={() => savePartial({ rules: (seating.rules ?? []).filter((_, i) => i !== idx) })}
            >
              ×
            </button>
          </div>
        ))}

        <div className="edu-row" style={{ marginTop: 12 }}>
          <button className="edu-btn" type="button" onClick={() => window.print()}>
            {t.print}
          </button>
          <button
            className="edu-btn"
            type="button"
            onClick={() => {
              const locale = window.location.pathname.split("/").filter(Boolean)[0] || "da-dk";
              const url = `/${locale}/klasse/vis/?pladsplan=1`;
              const opened = window.open(url, "eduars-present");
              if (!opened) window.location.assign(url);
            }}
          >
            {dnd.seatingPresentScreen}
          </button>
        </div>
        <p className="edu-muted" style={{ fontSize: "0.8rem", marginTop: 8 }}>
          {dnd.seatingKeyboardHint}
        </p>
      </aside>
      {floorSection}
    </ToolSplit>
    </div>
  );
}

function UnplacedDropZone({
  students,
  pickedItem,
  dnd,
  title,
  onPickStudent,
  onDropPickedHere,
  onCancelPick,
}: {
  students: Student[];
  pickedItem: { id: string; type: string; label?: string; sourceContainerId?: string } | null;
  dnd: ReturnType<typeof dndMessages>;
  title: string;
  onPickStudent: (student: Student) => void;
  onDropPickedHere: () => void;
  onCancelPick: () => void;
}) {
  const { setRef, isOver, canDrop } = useDroppable({
    id: "seating-unplaced",
    containerId: "seating-unplaced",
    accepts: ["seating-student"],
  });

  const canUnseatPicked = Boolean(pickedItem && pickedItem.type === "seating-student" && pickedItem.sourceContainerId === "seating-desk");

  return (
    <div
      ref={setRef}
      className="edu-seating-unplaced-zone"
      data-drop-zone="unplaced"
      data-can-drop={canDrop ? "true" : "false"}
      data-drop-over={isOver ? "true" : "false"}
    >
      <div className="edu-row" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <h3 style={{ margin: 0 }}>{title} ({students.length})</h3>
        {pickedItem ? (
          <button type="button" className="edu-dnd-tool-btn" onClick={onCancelPick}>
            {dnd.seatingCancelPick}
          </button>
        ) : null}
      </div>
      <p className="edu-muted" style={{ margin: "4px 0 0", fontSize: "0.82rem" }}>
        {isOver ? dnd.seatingDropUnplaced : dnd.seatingUnplacedDropHint}
      </p>
      {canUnseatPicked ? (
        <button type="button" className="edu-btn" style={{ marginTop: 8 }} onClick={onDropPickedHere}>
          {dnd.seatingDropUnplaced} ({pickedItem?.label})
        </button>
      ) : null}
      {students.length === 0 ? (
        <p className="edu-muted" style={{ margin: "8px 0 0", fontSize: "0.84rem" }}>
          {dnd.seatingAllPlaced}
        </p>
      ) : (
        <div className="edu-seating-chips">
          {students.map((student) => (
            <UnplacedStudentChip
              key={student.id}
              student={student}
              isPicked={pickedItem?.id === "student-" + student.id}
              onPick={() => onPickStudent(student)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function UnplacedStudentChip({
  student,
  isPicked,
  onPick,
}: {
  student: Student;
  isPicked: boolean;
  onPick: () => void;
}) {
  const { dragProps } = useDraggable({
    id: "student-" + student.id,
    type: "seating-student",
    sourceContainerId: "seating-unplaced",
    label: student.name,
    data: { studentId: student.id },
    threshold: 6,
  });

  const movedRef = useRef(false);

  return (
    <button
      type="button"
      className="edu-student-chip"
      data-student-id={student.id}
      data-picked={isPicked ? "true" : "false"}
      aria-pressed={isPicked}
      {...dragProps}
      onPointerDown={(e) => {
        movedRef.current = false;
        const sx = e.clientX;
        const sy = e.clientY;
        const track = (ev: PointerEvent) => {
          if (Math.hypot(ev.clientX - sx, ev.clientY - sy) >= 6) movedRef.current = true;
        };
        const end = () => {
          window.removeEventListener("pointermove", track);
          window.removeEventListener("pointerup", end);
          window.removeEventListener("pointercancel", end);
        };
        window.addEventListener("pointermove", track);
        window.addEventListener("pointerup", end);
        window.addEventListener("pointercancel", end);
        dragProps.onPointerDown(e);
      }}
      onClick={() => {
        if (movedRef.current) {
          movedRef.current = false;
          return;
        }
        onPick();
      }}
    >
      {student.name}
    </button>
  );
}

function SeatingDeskCard({
  desk,
  studentName,
  isLocked,
  isSelected,
  readOnly,
  snapEnabled,
  floorBounds,
  peers,
  dnd,
  lockedLabel,
  onSelect,
  onToggleLock,
  onDeskDraft,
  onDeskCommit,
  onDeskClick,
}: {
  desk: Desk;
  studentName: string | null;
  isLocked: boolean;
  isSelected: boolean;
  readOnly: boolean;
  snapEnabled: boolean;
  floorBounds: { w: number; h: number };
  peers: Array<{ id: string; x: number; y: number; w: number; h: number }>;
  dnd: ReturnType<typeof dndMessages>;
  lockedLabel: string;
  onSelect: () => void;
  onToggleLock: () => void;
  onDeskDraft: (pos: { id: string; x: number; y: number } | null, guides: SnapGuide[]) => void;
  onDeskCommit: (pos: { id: string; x: number; y: number }) => void;
  onDeskClick: () => void;
}) {
  const [draggingDesk, setDraggingDesk] = useState(false);

  const { setRef: setDropRef, isOver, canDrop } = useDroppable({
    id: "desk-" + desk.id,
    containerId: "seating-desk",
    accepts: ["seating-student"],
    disabled: readOnly || isLocked,
    data: { deskId: desk.id },
  });

  const { dragProps: studentDragProps } = useDraggable({
    id: "student-" + (desk.studentId ?? "empty-" + desk.id),
    type: "seating-student",
    sourceContainerId: "seating-desk",
    label: studentName ?? "",
    data: { studentId: desk.studentId ?? "" },
    disabled: readOnly || isLocked || !desk.studentId,
    threshold: 6,
  });

  const studentMovedRef = useRef(false);

  const startDeskDrag = (e: React.PointerEvent) => {
    if (readOnly || isLocked) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.stopPropagation();
    onSelect();
    const pointerId = e.pointerId;
    const originX = e.clientX;
    const originY = e.clientY;
    const startX = desk.x;
    const startY = desk.y;
    let moved = false;
    let latest = { id: desk.id, x: desk.x, y: desk.y };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      if (!moved && Math.hypot(ev.clientX - originX, ev.clientY - originY) < 4) return;
      if (!moved) {
        moved = true;
        setDraggingDesk(true);
      }
      const rawX = Math.max(8, startX + (ev.clientX - originX));
      const rawY = Math.max(72, startY + (ev.clientY - originY));
      const snapped = computeMoveSnap(
        { id: desk.id, x: rawX, y: rawY, w: DESK_W, h: DESK_H },
        peers,
        floorBounds,
        { snapToGrid: snapEnabled, snapToPeers: snapEnabled, grid: 16, padding: 8 },
      );
      latest = { id: desk.id, x: Math.max(8, snapped.x), y: Math.max(72, snapped.y) };
      onDeskDraft(latest, snapped.guides);
    };

    const finish = (ev: PointerEvent, cancelled: boolean) => {
      if (ev.pointerId !== pointerId) return;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      setDraggingDesk(false);
      if (cancelled || !moved) {
        onDeskDraft(null, []);
        return;
      }
      onDeskCommit(latest);
    };

    const onUp = (ev: PointerEvent) => finish(ev, false);
    const onCancel = (ev: PointerEvent) => finish(ev, true);

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  };

  return (
    <div
      ref={setDropRef}
      className="edu-desk-card"
      data-desk-id={desk.id}
      data-locked={isLocked ? "true" : "false"}
      data-selected={isSelected ? "true" : "false"}
      data-occupied={desk.studentId ? "true" : "false"}
      data-can-drop={canDrop ? "true" : "false"}
      data-drop-over={isOver ? "true" : "false"}
      data-dragging-desk={draggingDesk ? "true" : "false"}
      style={{
        left: desk.x,
        top: desk.y,
        zIndex: draggingDesk ? 90 : isSelected ? 40 : desk.studentId ? 20 : 10,
      }}
      onClick={() => {
        if (!readOnly) onSelect();
      }}
      onDoubleClick={() => {
        if (!readOnly) onToggleLock();
      }}
      onPointerDown={(e) => {
        const target = e.target as HTMLElement;
        if (target.closest("button")) return;
        startDeskDrag(e);
      }}
    >
      {readOnly && isLocked ? <span className="edu-desk-lock-badge" title={lockedLabel} aria-label={lockedLabel}><EduIcons.Lock size={13} aria-hidden="true" /></span> : null}
      {!readOnly ? (
        <div className="edu-desk-head">
          <DragHandle
            label={dnd.dragHandle}
            size={13}
            disabled={isLocked}
            onPointerDown={startDeskDrag}
          />
          <button
            type="button"
            className="edu-desk-lock-btn"
            aria-pressed={isLocked}
            aria-label={isLocked ? dnd.seatingUnlockSeat : dnd.seatingLockSeat}
            title={isLocked ? dnd.seatingUnlockSeat : dnd.seatingLockSeat}
            onClick={(e) => {
              e.stopPropagation();
              onToggleLock();
            }}
          >
            {isLocked ? <EduIcons.Lock size={13} aria-hidden="true" /> : <EduIcons.Unlock size={13} aria-hidden="true" />}
          </button>
        </div>
      ) : null}

      <button
        type="button"
        className="edu-desk-student-btn edu-desk-top"
        data-student-id={desk.studentId ?? ""}
        {...(desk.studentId && !isLocked && !readOnly ? studentDragProps : {})}
        onPointerDown={(e) => {
          if (readOnly || isLocked || !desk.studentId) return;
          e.stopPropagation();
          studentMovedRef.current = false;
          const sx = e.clientX;
          const sy = e.clientY;
          const track = (ev: PointerEvent) => {
            if (Math.hypot(ev.clientX - sx, ev.clientY - sy) >= 6) studentMovedRef.current = true;
          };
          const end = () => {
            window.removeEventListener("pointermove", track);
            window.removeEventListener("pointerup", end);
            window.removeEventListener("pointercancel", end);
          };
          window.addEventListener("pointermove", track);
          window.addEventListener("pointerup", end);
          window.addEventListener("pointercancel", end);
          studentDragProps.onPointerDown(e);
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (studentMovedRef.current) {
            studentMovedRef.current = false;
            return;
          }
          onDeskClick();
        }}
      >
        {studentName ?? "—"}
        
      </button>
    </div>
  );
}
