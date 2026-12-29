export const CLASSROOM_SYNC = "eduars.classroom.sync";
export const PRESENT_BUS = "eduars.present.v1";
const QUIZ_KEY = "eduars.present.quiz";

export type QuizPresentMessage = {
  type: "quiz";
  title: string;
  prompt: string;
  options: string[];
  reveal: boolean;
  correct: number | null;
  qIndex: number;
  total: number;
};

export type PresentMessage = QuizPresentMessage | { type: "quiz-end" };

export function isPresentationPath(pathname = typeof location === "undefined" ? "" : location.pathname) {
  return /\/klasse\/vis\/?$/.test(pathname);
}

export function isTeacherRemotePath(pathname = typeof location === "undefined" ? "" : location.pathname) {
  return /\/klasse\/fjern\/?$/.test(pathname);
}

export function publishClassroomSync() {
  try {
    const channel = new BroadcastChannel(CLASSROOM_SYNC);
    channel.postMessage({ type: "state", at: Date.now() });
    channel.close();
  } catch {
    /* BroadcastChannel unavailable */
  }
}

export function publishPresent(message: PresentMessage) {
  try {
    localStorage.setItem(QUIZ_KEY, JSON.stringify(message));
  } catch {
    /* private mode */
  }
  try {
    const channel = new BroadcastChannel(PRESENT_BUS);
    channel.postMessage(message);
    channel.close();
  } catch {
    /* BroadcastChannel unavailable */
  }
}

export function readPresentQuiz(): PresentMessage | null {
  try {
    const raw = localStorage.getItem(QUIZ_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PresentMessage;
  } catch {
    return null;
  }
}
