import { useEffect, useState } from "react";
import { uid } from "../../lib/classroom/id";
import { patchLiveRoom } from "../../lib/classroom/room-api";
import type { JsonValue, PublicRoom } from "../../lib/classroom/rooms";
import type { ClassroomState, WallNote } from "../../lib/classroom/storage";
import { studentCountText } from "../../lib/classroom/status-texts";
import { useLessonLive } from "../classroom/LessonLive";
import { RoomLobby } from "../classroom/RoomLobby";
import { useClassroom } from "../classroom/state";

const COLORS = ["#fde68a", "#bbf7d0", "#bfdbfe", "#fbcfe8", "#ddd6fe"];

function knownNoteIds(state: ClassroomState) {
  return new Set(
    [...(state.wallPending ?? []), ...(state.wallApproved ?? []), ...(state.wallRejected ?? [])].map((note) => note.id),
  );
}

function noteFromEvent(ev: PublicRoom["events"][number]): WallNote | null {
  if (ev.type !== "note") return null;
  const text = String(ev.body.text ?? "").trim();
  if (!text) return null;
  const id = String(ev.body.id ?? `${ev.at}-${ev.body.studentId ?? ""}-${text}`);
  return {
    id,
    text,
    color: String(ev.body.color ?? COLORS[0]),
    author: String(ev.body.author ?? ""),
    status: "pending",
    createdAt: ev.at,
  };
}

function approvedPayload(notes: WallNote[]): JsonValue[] {
  return notes
    .filter((note) => note.status === "approved")
    .map((note) => ({
      id: note.id,
      text: note.text,
      color: note.color,
      author: note.author,
    }));
}

export function WallTool() {
  const { t, state, setState } = useClassroom();
  const lesson = useLessonLive();
  const [text, setText] = useState("");
  const [color, setColor] = useState(COLORS[0]);
  const [standalone, setStandalone] = useState<{ code: string; teacherToken: string } | null>(null);
  const pending = state.wallPending ?? [];
  const rejected = state.wallRejected ?? [];
  const approved = (state.wallApproved ?? []).filter((n) => n.status === "approved");

  function ingest(room: PublicRoom | null) {
    if (!room) return;
    setState((s) => {
      const known = knownNoteIds(s);
      const incoming: WallNote[] = [];
      for (const ev of room.events) {
        const note = noteFromEvent(ev);
        if (!note || known.has(note.id)) continue;
        known.add(note.id);
        incoming.push(note);
      }
      if (!incoming.length) return s;
      return { ...s, wallPending: [...(s.wallPending ?? []), ...incoming] };
    });
  }

  useEffect(() => {
    if (lesson?.room) ingest(lesson.room);
  }, [lesson?.room]);

  useEffect(() => {
    if (!lesson) return;
    const resetOverlay = () => {
      const overlay = document.querySelector(".edu-board-overlay-body");
      if (overlay instanceof HTMLElement) overlay.scrollTop = 0;
    };
    resetOverlay();
    const id = window.requestAnimationFrame(resetOverlay);
    return () => window.cancelAnimationFrame(id);
  }, [lesson, pending.length, approved.length]);

  const liveHandle = lesson?.handle ?? standalone;

  useEffect(() => {
    if (!liveHandle) return;
    void patchLiveRoom({
      data: {
        code: liveHandle.code,
        teacherToken: liveHandle.teacherToken,
        payload: {
          activity: "wall",
          title: lesson?.lessonTitle ?? "",
          className: lesson?.className ?? "",
          approvedNotes: approvedPayload(approved),
          hiddenIds: rejected.map((note) => note.id),
        },
      },
    });
  }, [approved, rejected, liveHandle, lesson?.className, lesson?.lessonTitle]);

  function approve(id: string) {
    setState((s) => {
      const note = (s.wallPending ?? []).find((item) => item.id === id);
      if (!note) return s;
      return {
        ...s,
        wallPending: (s.wallPending ?? []).filter((item) => item.id !== id),
        wallApproved: [...(s.wallApproved ?? []).filter((item) => item.id !== id), { ...note, status: "approved" }],
        wallRejected: (s.wallRejected ?? []).filter((item) => item.id !== id),
      };
    });
  }

  function rejectPending(id: string) {
    setState((s) => {
      const note = (s.wallPending ?? []).find((item) => item.id === id);
      if (!note) return s;
      return {
        ...s,
        wallPending: (s.wallPending ?? []).filter((item) => item.id !== id),
        wallApproved: (s.wallApproved ?? []).filter((item) => item.id !== id),
        wallRejected: [...(s.wallRejected ?? []).filter((item) => item.id !== id), { ...note, status: "rejected" }],
      };
    });
  }

  function hideApproved(id: string) {
    setState((s) => {
      const note = (s.wallApproved ?? []).find((item) => item.id === id);
      if (!note) return s;
      return {
        ...s,
        wallApproved: (s.wallApproved ?? []).filter((item) => item.id !== id),
        wallPending: (s.wallPending ?? []).filter((item) => item.id !== id),
        wallRejected: [...(s.wallRejected ?? []).filter((item) => item.id !== id), { ...note, status: "rejected" }],
      };
    });
  }

  return (
    <div className="edu-main edu-live-play" data-wall-tool="1">
      <aside>
        {lesson ? (
          <section className="edu-panel keep">
            <p>
              {studentCountText(lesson.room?.students ?? [], t.live, state.uiLang)}
            </p>
          </section>
        ) : (
          <RoomLobby
            kind="wall"
            compact
            autoStart
            payload={{ activity: "wall", approvedNotes: approvedPayload(approved), hiddenIds: rejected.map((note) => note.id) }}
            onRoom={(room, handle) => {
              ingest(room);
              setStandalone(handle);
            }}
          />
        )}
        <div className="edu-panel keep" data-wall-pending="1">
          <h3>{t.wall.pending}</h3>
          {pending.map((n) => (
            <div key={n.id} className="edu-note" data-wall-note={n.id} data-wall-status="pending" style={{ background: n.color }}>
              <p className="edu-wall-note-text">{n.text}</p>
              <p className="edu-muted">{n.author}</p>
              <div className="edu-row edu-wall-actions">
                <button className="edu-btn" type="button" data-wall-approve={n.id} onClick={() => approve(n.id)}>
                  {t.wall.approve}
                </button>
                <button className="edu-btn" type="button" data-wall-reject={n.id} onClick={() => rejectPending(n.id)}>
                  {t.wall.reject}
                </button>
              </div>
            </div>
          ))}
          <label className="edu-field">
            {t.wall.prompt}
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} />
          </label>
          <div className="edu-row">
            {COLORS.map((c) => (
              <button key={c} type="button" className="edu-iconbtn" style={{ background: c }} aria-pressed={color === c} onClick={() => setColor(c)} />
            ))}
          </div>
          <button
            className="edu-btn edu-btn-primary"
            type="button"
            onClick={() => {
              if (!text.trim()) return;
              const note: WallNote = { id: uid("note"), text: text.trim(), color, author: "lærer", status: "pending", createdAt: Date.now() };
              setState((s) => ({ ...s, wallPending: [...(s.wallPending ?? []), note] }));
              setText("");
            }}
          >
            {t.add}
          </button>
        </div>
      </aside>
      <section className="edu-stage edu-wall edu-cork edu-wall-stage" data-wall-stage="1">
        {approved.length === 0 ? (
          <div className="edu-empty-clay">
            <img src="/illustrations/wall.jpg" alt="" width={140} height={140} />
            <p className="edu-muted">{t.wall.empty}</p>
          </div>
        ) : null}
        {approved.map((n) => (
          <article key={n.id} className="edu-note" data-wall-note={n.id} data-wall-status="approved" style={{ background: n.color }}>
            <p className="edu-wall-note-text">{n.text}</p>
            <p className="edu-muted">{n.author}</p>
            <div className="edu-row edu-wall-actions">
              <button className="edu-btn" type="button" data-wall-hide={n.id} onClick={() => hideApproved(n.id)}>
                {t.wall.hide}
              </button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
