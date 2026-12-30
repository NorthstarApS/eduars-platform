import { useEffect, useRef, useState, type ReactNode } from "react";
import { closeLiveRoom, openLiveRoom, patchLiveRoom, pollLiveRoom, resumeLiveRoom } from "../../lib/classroom/room-api";
import type { JsonValue, PublicRoom, RoomKind } from "../../lib/classroom/rooms";
import { useClassroom } from "./state";
import { QrCode } from "./QrCode";
import { reconnectingText, studentCountText } from "../../lib/classroom/status-texts";
import { StudentSim } from "./StudentSim";

type LiveHandle = { code: string; teacherToken: string };

export function RoomLobby({
  kind,
  payload,
  onRoom,
  children,
  autoStart,
  compact,
}: {
  kind: RoomKind;
  payload: Record<string, JsonValue>;
  onRoom?: (room: PublicRoom | null, handle: LiveHandle | null) => void;
  children?: ReactNode;
  autoStart?: boolean;
  compact?: boolean;
}) {
  const { t, state } = useClassroom();
  const [handle, setHandle] = useState<LiveHandle | null>(null);
  const [room, setRoom] = useState<PublicRoom | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [openError, setOpenError] = useState<string | null>(null);
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const joinUrl = handle ? `${origin}/deltag/${handle.code}/?lang=${state.uiLang}` : "";
  const onRoomRef = useRef(onRoom);
  onRoomRef.current = onRoom;
  const payloadRef = useRef(payload);
  payloadRef.current = payload;
  const startedRef = useRef(false);
  const closedByUserRef = useRef(false);
  const storageKey = `eduars.live.${kind}`;

  async function publishCurrentQuiz(next: LiveHandle, current: PublicRoom): Promise<PublicRoom> {
    if (kind !== "quiz") return current;
    try {
      const patched = await patchLiveRoom({
        data: { code: next.code, teacherToken: next.teacherToken, payload: payloadRef.current },
      });
      if (patched.ok) return patched.room;
    } catch {
      /* keep the resumed room if the replacement publish fails */
    }
    return current;
  }

  function remember(next: LiveHandle | null) {
    try {
      if (next) {
        localStorage.setItem(storageKey, JSON.stringify(next));
        sessionStorage.setItem(storageKey, JSON.stringify(next));
      } else {
        localStorage.removeItem(storageKey);
        sessionStorage.removeItem(storageKey);
      }
    } catch {
      /* private mode */
    }
  }

  function readSaved(): LiveHandle | null {
    try {
      const raw = localStorage.getItem(storageKey) ?? sessionStorage.getItem(storageKey);
      if (!raw) return null;
      const saved = JSON.parse(raw) as LiveHandle;
      if (!saved?.code || !saved?.teacherToken) return null;
      return saved;
    } catch {
      return null;
    }
  }

  useEffect(() => {
    if (handle || startedRef.current || closedByUserRef.current) return;
    startedRef.current = true;
    let cancelled = false;
    (async () => {
      const saved = readSaved();
      if (saved) {
        const polled = await pollLiveRoom({ data: { code: saved.code, teacherToken: saved.teacherToken } });
        // A saved key that no longer opens the room would show it without students. Fetch a new one below instead.
        if (!cancelled && polled.ok && polled.role === "teacher") {
          const published = await publishCurrentQuiz(saved, polled.room);
          if (cancelled) return;
          remember(saved);
          setHandle(saved);
          setRoom(published);
          onRoomRef.current?.(published, saved);
          return;
        }
        remember(null);
      }
      try {
        const remote = await resumeLiveRoom({ data: { kind } });
        if (!cancelled && remote.ok) {
          const next = { code: remote.code, teacherToken: remote.teacherToken };
          const published = await publishCurrentQuiz(next, remote.room);
          if (cancelled) return;
          remember(next);
          setHandle(next);
          setRoom(published);
          onRoomRef.current?.(published, next);
          return;
        }
      } catch {
        /* local server resume is optional */
      }
      if (!autoStart || cancelled) return;
      setBusy(true);
      try {
        const res = await openLiveRoom({ data: { kind, payload: payloadRef.current } });
        if (cancelled) return;
        if (!res.ok) {
          setOpenError(res.error === "session-limit" ? t.live.sessionLimit : t.live.openRoom);
          return;
        }
        setOpenError(null);
        const next = { code: res.code, teacherToken: res.teacherToken };
        remember(next);
        setHandle(next);
        setRoom(res.room);
        onRoomRef.current?.(res.room, next);
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();
    return () => {
      cancelled = true;
      startedRef.current = false;
    };
  }, [autoStart, handle, kind, storageKey]);

  useEffect(() => {
    if (!handle) return;
    // Lesson rooms are published by LessonLive and the active lesson tool.
    // A lobby patch of title/class/activity would overwrite poll options and votes context.
    if (kind === "lesson") return;
    const nextPayload = payloadRef.current;
    void patchLiveRoom({
      data: { code: handle.code, teacherToken: handle.teacherToken, payload: nextPayload },
    }).then((patched) => {
      if (!patched.ok) return;
      setRoom(patched.room);
      onRoomRef.current?.(patched.room, handle);
    });
  }, [handle, JSON.stringify(payload), kind]);

  useEffect(() => {
    if (!handle) return;
    let stop = false;
    let timer: number | null = null;
    let delay = 900;
    const schedule = (ms: number) => {
      if (stop) return;
      timer = window.setTimeout(() => void tick(), ms);
    };
    const tick = async () => {
      try {
        const res = await pollLiveRoom({ data: { code: handle.code, teacherToken: handle.teacherToken } });
        if (stop) return;
        if (res.ok && res.role !== "teacher") {
          remember(null);
          setHandle(null);
        } else if (res.ok) {
          delay = 900;
          setReconnecting(false);
          setRoom(res.room);
          onRoomRef.current?.(res.room, handle);
          schedule(delay);
        } else {
          setReconnecting(false);
          setRoom(null);
          onRoomRef.current?.(null, null);
        }
      } catch {
        if (stop) return;
        setReconnecting(true);
        delay = Math.min(delay * 2, 10_000);
        schedule(delay);
      }
    };
    void tick();
    return () => {
      stop = true;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [handle]);

  return (
    <div className={`edu-panel edu-live-lobby${compact ? " edu-live-lobby-compact" : ""}`}>
      {openError ? (
        <p role="status" className="edu-remote-error">
          {openError}
        </p>
      ) : null}
      {!handle ? (
        <button
          className="edu-btn edu-btn-primary"
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              closedByUserRef.current = false;
              const res = await openLiveRoom({ data: { kind, payload } });
              if (!res.ok) {
                setOpenError(res.error === "session-limit" ? t.live.sessionLimit : t.live.openRoom);
                return;
              }
              setOpenError(null);
              const next = { code: res.code, teacherToken: res.teacherToken };
              remember(next);
              setHandle(next);
              setRoom(res.room);
              onRoom?.(res.room, next);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t.live.openRoom}
        </button>
      ) : (
        <>
          <p className="edu-join-code" aria-label={t.joinCode}>
            {handle.code}
          </p>
          <QrCode text={joinUrl} label={`${t.live.showQr} ${handle.code}`} />
          <p className="edu-muted edu-join-url">{joinUrl}</p>
          <p className="edu-muted">{t.live.persistHint}</p>
          {reconnecting ? <p className="edu-muted" role="status">{reconnectingText(state.uiLang)}</p> : null}
          <div className="edu-row">
            <button
              className="edu-btn"
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(joinUrl);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? t.live.copied : t.live.copyLink}
            </button>
            <button
              className="edu-btn"
              type="button"
              onClick={async () => {
                closedByUserRef.current = true;
                await closeLiveRoom({ data: { code: handle.code, teacherToken: handle.teacherToken } });
                remember(null);
                setHandle(null);
                setRoom(null);
                onRoom?.(null, null);
              }}
            >
              {t.live.closeRoom}
            </button>
          </div>
          <h3>
            {studentCountText(room?.students ?? [], t.live, state.uiLang)}
          </h3>
          <ul className="edu-student-list">
            {(room?.students ?? []).map((s) => (
              <li key={s.id} className="edu-chip" data-connected={s.connected === false ? "no" : "yes"}>
                {s.name}
                {s.connected === false ? ` · ${t.live.disconnected}` : ""}
              </li>
            ))}
          </ul>
          <StudentSim code={handle.code} teacherToken={handle.teacherToken} />
          {children}
        </>
      )}
    </div>
  );
}
