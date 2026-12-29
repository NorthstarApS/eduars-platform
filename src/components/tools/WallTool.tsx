import { useEffect, useRef, useState } from "react";
import { uid } from "../../lib/classroom/id";
import type { PublicRoom } from "../../lib/classroom/rooms";
import type { WallNote } from "../../lib/classroom/storage";
import { studentCountText } from "../../lib/classroom/status-texts";
import { useLessonLive } from "../classroom/LessonLive";
import { RoomLobby } from "../classroom/RoomLobby";
import { useClassroom } from "../classroom/state";

const COLORS = ["#fde68a", "#bbf7d0", "#bfdbfe", "#fbcfe8", "#ddd6fe"];

export function WallTool() {
  const { t, state, setState } = useClassroom();
  const lesson = useLessonLive();
  const [text, setText] = useState("");
  const [color, setColor] = useState(COLORS[0]);
  const pending = state.wallPending ?? [];
  const seen = useRef(new Set<string>((state.wallPending ?? []).map((n) => n.id)));

  function ingest(room: PublicRoom | null) {
    if (!room) return;
    const incoming: WallNote[] = [];
    for (const ev of room.events) {
      if (ev.type !== "note") continue;
      const id = String(ev.body.id ?? `${ev.at}-${ev.body.studentId ?? ""}-${ev.body.text ?? ""}`);
      if (seen.current.has(id)) continue;
      seen.current.add(id);
      incoming.push({
        id,
        text: String(ev.body.text ?? ""),
        color: String(ev.body.color ?? COLORS[0]),
        author: String(ev.body.author ?? ""),
        status: "pending",
        createdAt: ev.at,
      });
    }
    if (!incoming.length) return;
    setState((s) => ({ ...s, wallPending: [...(s.wallPending ?? []), ...incoming.filter((n) => n.text)] }));
  }

  useEffect(() => {
    if (lesson?.room) ingest(lesson.room);
  }, [lesson?.room]);

  const approved = state.wallApproved.filter((n) => n.status === "approved");

  return (
    <div className="edu-main edu-live-play">
      <aside>
        {lesson ? (
          <section className="edu-panel keep">
            <p>
              {studentCountText(lesson.room?.students ?? [], t.live, state.uiLang)}
            </p>
          </section>
        ) : (
          <RoomLobby kind="wall" compact autoStart payload={{}} onRoom={ingest} />
        )}
        <div className="edu-panel keep">
          <label className="edu-field">
            {t.wall.prompt}
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} />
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
          <h3>{t.wall.pending}</h3>
          {pending.map((n) => (
            <div key={n.id} className="edu-note" style={{ background: n.color }}>
              <p>{n.text}</p>
              <p className="edu-muted">{n.author}</p>
              <div className="edu-row">
                <button
                  className="edu-btn"
                  type="button"
                  onClick={() => {
                    setState((s) => ({
                      ...s,
                      wallApproved: [...s.wallApproved, { ...n, status: "approved" }],
                      wallPending: (s.wallPending ?? []).filter((x) => x.id !== n.id),
                    }));
                  }}
                >
                  {t.wall.approve}
                </button>
                <button className="edu-btn" type="button" onClick={() => setState((s) => ({ ...s, wallPending: (s.wallPending ?? []).filter((x) => x.id !== n.id) }))}>
                  {t.wall.reject}
                </button>
              </div>
            </div>
          ))}
        </div>
      </aside>
      <section className="edu-stage edu-wall edu-cork">
        {approved.length === 0 ? (
          <div className="edu-empty-clay">
            <img src="/illustrations/wall.jpg" alt="" width={140} height={140} />
            <p className="edu-muted">{t.wall.empty}</p>
          </div>
        ) : null}
        {approved.map((n) => (
          <article key={n.id} className="edu-note" style={{ background: n.color }}>
            {n.text}
          </article>
        ))}
      </section>
    </div>
  );
}
