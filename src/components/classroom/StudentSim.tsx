import { useState } from "react";
import { joinLiveRoom, joinManyLiveRoom, leaveLiveRoom, pollLiveRoom, simulateLiveAnswers } from "../../lib/classroom/room-api";
import { simTexts } from "../../lib/classroom/status-texts";
import { useClassroom } from "./state";

export function StudentSim({ code, teacherToken }: { code: string; teacherToken: string }) {
  const { t, state } = useClassroom();
  const s = simTexts(state.uiLang);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");
  const names = ["Asta", "Bo", "Cille"];

  async function joinMany(count: number) {
    const result = await joinManyLiveRoom({ data: { code, teacherToken, count } });
    const joined = result.ok ? result.students.length : 0;
    setStatus(s.joined(joined));
    return result.ok ? result.students.map((s) => s.id) : [];
  }

  async function participate() {
    const posted = await simulateLiveAnswers({ data: { code, teacherToken } });
    const sent = posted.ok ? posted.accepted : 0;
    setStatus(sent ? s.answered(sent) : s.nothingToAnswer);
  }

  async function disconnectOne() {
    const polled = await pollLiveRoom({ data: { code, teacherToken } });
    const first = polled.ok ? polled.room.students[0] : null;
    if (!first) {
      setStatus(s.noneToDisconnect);
      return;
    }
    const left = await leaveLiveRoom({ data: { code, studentId: first.id } });
    setStatus(left.ok ? s.disconnected(first.name) : s.disconnectFailed);
  }

  async function reconnectOne() {
    const polled = await pollLiveRoom({ data: { code, teacherToken } });
    const first = polled.ok ? polled.room.students[0] : null;
    if (!first) {
      setStatus(s.noneToReconnect);
      return;
    }
    const again = await joinLiveRoom({ data: { code, name: first.name, studentId: first.id } });
    setStatus(again.ok ? s.reconnected(first.name) : s.reconnectFailed);
  }

  return (
    <div className="edu-sim">
      <button className="edu-btn" type="button" onClick={() => setOpen((v) => !v)}>
        {t.live.simulate}
      </button>
      {open ? (
        <div className="edu-sim-overlay" role="dialog" aria-label={t.live.simulate}>
          <div className="edu-sim-overlay-bar">
            <strong>{t.live.simulate}</strong>
            <button className="edu-btn" type="button" onClick={() => setOpen(false)}>
              ×
            </button>
          </div>
          <div className="edu-row">
            <button className="edu-btn edu-btn-primary" type="button" onClick={() => void joinMany(35)}>
              {t.live.joinThirtyFive}
            </button>
            <button className="edu-btn" type="button" onClick={() => void participate()}>
              {t.live.participate}
            </button>
            <button className="edu-btn" type="button" onClick={() => void disconnectOne()}>
              {t.live.disconnect}
            </button>
            <button className="edu-btn" type="button" onClick={() => void reconnectOne()}>
              {t.live.reconnect}
            </button>
          </div>
          {status ? <p role="status">{status}</p> : null}
          <p className="edu-muted">{s.examples}</p>
          <div className="edu-sim-grid">
            {names.map((name, i) => (
              <iframe
                key={name}
                title={name}
                src={`/deltag/${code}/?sim=${i + 1}&navn=${encodeURIComponent(name)}&lang=${state.uiLang}`}
                className="edu-sim-frame"
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
