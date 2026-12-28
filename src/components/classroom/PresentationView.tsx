import { useEffect, useState } from "react";
import type { Locale } from "../../lib/site";
import { BoardTool } from "../tools/BoardTool";
import { GroupsTool } from "../tools/GroupsTool";
import { SeatingTool } from "../tools/SeatingTool";
import { PRESENT_BUS, readPresentQuiz, type PresentMessage } from "../../lib/classroom/present-sync";
import { useClassroom } from "./state";

export function PresentationView({ locale }: { locale: Locale }) {
  void locale;
  const { t, state, cls } = useClassroom();
  const [fullscreen, setFullscreen] = useState(false);
  const [quiz, setQuiz] = useState<PresentMessage | null>(() => readPresentQuiz());

  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
    document.documentElement.dataset.mode = "classroom";
    document.documentElement.dataset.present = "1";
    return () => {
      delete document.documentElement.dataset.present;
      document.documentElement.dataset.mode = state.mode;
    };
  }, [state.mode, state.theme]);

  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    sync();
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  useEffect(() => {
    const apply = (message: PresentMessage) => setQuiz(message);
    const onStorage = (event: StorageEvent) => {
      if (event.key === "eduars.present.quiz") setQuiz(readPresentQuiz());
    };
    window.addEventListener("storage", onStorage);
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel(PRESENT_BUS);
      channel.onmessage = (event: MessageEvent<PresentMessage>) => apply(event.data);
    } catch {
      channel = null;
    }
    return () => {
      window.removeEventListener("storage", onStorage);
      channel?.close();
    };
  }, []);

  const liveQuiz = quiz && quiz.type === "quiz" ? quiz : null;
  const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const showGroups = params?.get("grupper") === "1";
  const showSeating = params?.get("pladsplan") === "1";

  return (
    <div className="edu-app" data-theme={state.theme} data-mode="classroom" data-present="1">
      <div className="edu-present-bar">
        <strong>
          {showSeating ? t.tools.pladsplan.name : t.board.presentTitle}
          {cls?.name ? ` · ${cls.name}` : ""}
        </strong>
        <div className="edu-row">
          {fullscreen ? (
            <button className="edu-btn" type="button" onClick={() => void document.exitFullscreen?.()}>
              {t.board.exitFullscreen}
            </button>
          ) : (
            <button className="edu-btn edu-btn-primary" type="button" onClick={() => void document.documentElement.requestFullscreen?.()}>
              {t.fullscreen}
            </button>
          )}
          <button className="edu-btn" type="button" onClick={() => window.close()}>
            {t.board.closePresent}
          </button>
        </div>
      </div>
      {liveQuiz ? (
        <section className="edu-main edu-stage edu-quiz-stage">
          <p>
            {liveQuiz.qIndex + 1} / {liveQuiz.total}
          </p>
          <h1>{liveQuiz.prompt}</h1>
          <div className="edu-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
            {liveQuiz.options.map((opt, i) => (
              <div
                key={`${opt}-${i}`}
                className="edu-quiz-option"
                data-reveal={liveQuiz.reveal ? (i === liveQuiz.correct ? "ok" : "no") : "idle"}
              >
                <strong>{opt}</strong>
              </div>
            ))}
          </div>
        </section>
      ) : showGroups ? (
        <GroupsTool presentation />
      ) : showSeating ? (
        <SeatingTool presentation />
      ) : (
        <BoardTool presentation />
      )}
    </div>
  );
}
