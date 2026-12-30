import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { patchLiveRoom } from "../../lib/classroom/room-api";
import type { JsonValue, PublicRoom } from "../../lib/classroom/rooms";
import type { ToolId } from "../../lib/classroom/registry";
import { RoomLobby } from "./RoomLobby";
import { useClassroom } from "./state";

export type LessonLiveHandle = { code: string; teacherToken: string };

export type LessonLiveValue = {
  room: PublicRoom | null;
  handle: LessonLiveHandle | null;
  className: string;
  lessonTitle: string;
  activity: string;
};

const LessonLiveContext = createContext<LessonLiveValue | null>(null);

export function useLessonLive() {
  return useContext(LessonLiveContext);
}

export function activityForTool(toolId: ToolId | string | undefined): string {
  if (toolId === "klassequiz") return "quiz";
  if (toolId === "exitticket") return "exit";
  if (toolId === "afstemning") return "poll";
  if (toolId === "ordsky") return "cloud";
  if (toolId === "klassevaeg") return "wall";
  if (toolId === "skriveraes") return "typing";
  return "wait";
}

export function LessonLiveProvider({
  lessonTitle,
  className,
  toolId,
  children,
}: {
  lessonTitle: string;
  className: string;
  toolId?: ToolId | string;
  children: ReactNode;
}) {
  const { t } = useClassroom();
  const activity = activityForTool(toolId);
  const [room, setRoom] = useState<PublicRoom | null>(null);
  const [handle, setHandle] = useState<LessonLiveHandle | null>(null);
  const payload = useMemo(
    () => ({ title: lessonTitle, className, activity }) as Record<string, JsonValue>,
    [activity, className, lessonTitle],
  );

  useEffect(() => {
    if (!handle) return;
    // These tools publish their own lesson payload, including quiz questions,
    // poll options, cloud prompt and exit prompt. A generic overwrite would
    // drop the fields students need in order to answer.
    if (activity === "quiz" || activity === "exit" || activity === "poll" || activity === "cloud" || activity === "wall" || activity === "typing") return;
    void patchLiveRoom({
      data: {
        code: handle.code,
        teacherToken: handle.teacherToken,
        payload,
      },
    });
  }, [activity, handle, payload]);

  const connected = (room?.students ?? []).filter((s) => s.connected !== false).length;
  const total = room?.students.length ?? 0;
  const disconnected = (room?.students ?? []).filter((s) => s.connected === false);

  return (
    <LessonLiveContext.Provider value={{ room, handle, className, lessonTitle, activity }}>
      <div className="edu-lesson-live" data-lesson-activity={activity}>
        <section className="edu-lesson-live-room keep" aria-label={t.live.lessonRoom}>
          <div className="edu-lesson-live-meta">
            <strong>
              {t.live.lessonRoom}
              {className ? ` · ${className}` : ""}
            </strong>
            <span>
              {t.live.studentsHere} ({total}
              {connected !== total ? ` · ${connected} forbundet` : ""}
              {disconnected.length
                ? ` · ${disconnected.map((student) => student.name).join(", ")} ${t.live.disconnected}`
                : ""}
              )
            </span>
          </div>
          {handle ? (
            <p className="edu-join-code edu-lesson-live-code" aria-label={t.joinCode}>
              {handle.code}
            </p>
          ) : null}
          <RoomLobby
            kind="lesson"
            compact
            autoStart
            payload={payload}
            onRoom={(next, nextHandle) => {
              setRoom(next);
              setHandle(nextHandle);
            }}
          />
        </section>
        {children}
      </div>
    </LessonLiveContext.Provider>
  );
}
