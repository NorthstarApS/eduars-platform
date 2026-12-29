import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import type { Locale } from "../../lib/site";
import { localePath } from "../../lib/site";
import type { RemoteView } from "../../lib/classroom/teacher-remote";
import { useClassroom } from "./state";

type RemoteState = {
  ok: boolean;
  revision: number;
  seq: number;
  view: RemoteView;
};

export function TeacherRemote({ locale }: { locale: Locale }) {
  const { t, userEmail, ready } = useClassroom();
  const copy = t.remote;
  const [remote, setRemote] = useState<RemoteState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/remote/state", { credentials: "include" });
    if (res.status === 401) {
      setError(copy.needLogin);
      setRemote(null);
      return;
    }
    if (!res.ok) {
      setError(copy.loadFailed);
      return;
    }
    setError(null);
    setRemote((await res.json()) as RemoteState);
  }, [copy.loadFailed, copy.needLogin]);

  useEffect(() => {
    if (!ready) return;
    void refresh();
    const id = window.setInterval(() => void refresh(), 1000);
    return () => window.clearInterval(id);
  }, [ready, refresh]);

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch("/api/remote/command", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.status === 400) {
        setError(copy.invalid);
        return;
      }
      if (res.status === 401) {
        setError(copy.needLogin);
        return;
      }
      if (!res.ok) {
        setError(copy.commandFailed);
        return;
      }
      setError(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const view = remote?.view;

  return (
    <div className="edu-main edu-remote" data-teacher-remote="1">
      <h1>{copy.title}</h1>
      <p className="edu-muted">{copy.lead}</p>
      {!userEmail ? (
        <p>
          {copy.needLogin}{" "}
          <Link to={localePath(locale, "/konto/")}>{t.login}</Link>
        </p>
      ) : null}
      {error ? (
        <p role="status" className="edu-remote-error">
          {error}
        </p>
      ) : null}
      <section className="edu-panel edu-remote-status" aria-live="polite">
        <p>
          {copy.board}: {view?.boardTitle ?? copy.noBoard}
        </p>
        <p>
          {copy.page}: {view?.page ?? 0} / {view?.pageCount ?? 0}
        </p>
        <p>
          {copy.timer}: {view?.timerRunning ? copy.running : copy.paused}
          {view?.timerMs != null ? ` · ${Math.ceil(view.timerMs / 1000)} s` : ""}
        </p>
        <p>
          {copy.traffic}: {view?.traffic ?? "—"}
        </p>
        <p>
          {copy.dice}: {view?.dice?.join(" · ") ?? "—"}
        </p>
        <p>
          {copy.wheel}: {view?.wheelPick ?? "—"}
        </p>
        <p className="edu-muted">
          {copy.seq}: {remote?.seq ?? 0} · {copy.revision}: {remote?.revision ?? 0}
        </p>
      </section>
      <div className="edu-remote-grid">
        <button className="edu-btn" type="button" disabled={busy || !userEmail} onClick={() => void send({ type: "board.prevPage" })}>
          {copy.prevPage}
        </button>
        <button className="edu-btn" type="button" disabled={busy || !userEmail} onClick={() => void send({ type: "board.nextPage" })}>
          {copy.nextPage}
        </button>
        <button className="edu-btn edu-btn-primary" type="button" disabled={busy || !userEmail} onClick={() => void send({ type: "timer.start" })}>
          {t.start}
        </button>
        <button className="edu-btn" type="button" disabled={busy || !userEmail} onClick={() => void send({ type: "timer.pause" })}>
          {t.pause}
        </button>
        <button className="edu-btn" type="button" disabled={busy || !userEmail} onClick={() => void send({ type: "timer.reset" })}>
          {t.reset}
        </button>
        <button className="edu-btn" type="button" disabled={busy || !userEmail} onClick={() => void send({ type: "traffic.set", level: "quiet" })}>
          {t.board.quiet}
        </button>
        <button className="edu-btn" type="button" disabled={busy || !userEmail} onClick={() => void send({ type: "traffic.set", level: "whisper" })}>
          {t.board.whisper}
        </button>
        <button className="edu-btn" type="button" disabled={busy || !userEmail} onClick={() => void send({ type: "traffic.set", level: "talk" })}>
          {t.board.talk}
        </button>
        <button className="edu-btn" type="button" disabled={busy || !userEmail} onClick={() => void send({ type: "dice.roll" })}>
          {copy.rollDice}
        </button>
        <button className="edu-btn" type="button" disabled={busy || !userEmail} onClick={() => void send({ type: "wheel.spin" })}>
          {t.wheel.spin}
        </button>
      </div>
      <p>
        <Link className="edu-btn" to={localePath(locale, "/klasse/tavle/")}>
          {copy.openBoard}
        </Link>
      </p>
    </div>
  );
}
