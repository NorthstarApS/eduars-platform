import type { LessonRecord, QuizRecord } from "./classroom/storage";

export const SKOLEABC_PACK_ID = "skoleabc-dansk-mellemtrin";
export const SKOLEABC_PACK_TITLE = "SkoleABC · dansk mellemtrin";

export const SKOLEABC_PACK_LESSONS: LessonRecord[] = [
  {
    id: "pack-skoleabc-læs",
    title: "SkoleABC · Læseforståelse",
    steps: [
      { id: "pack-s1", toolId: "tidstager", title: "Opstart", minutes: 5 },
      { id: "pack-s2", toolId: "dansk", title: "Dansk", minutes: 15 },
      { id: "pack-s3", toolId: "exitticket", title: "Exit ticket", minutes: 5 },
    ],
  },
];

export const SKOLEABC_PACK_QUIZZES: QuizRecord[] = [
  {
    id: "pack-skoleabc-ordklasser",
    title: "SkoleABC · Ordklasser",
    questions: [
      {
        id: "pack-q1",
        prompt: "Hvilket ord er et navneord?",
        options: ["løber", "hus", "smuk", "hurtigt"],
        correct: 1,
        seconds: 20,
      },
      {
        id: "pack-q2",
        prompt: "Hvilket ord er et udsagnsord?",
        options: ["blå", "pige", "synger", "under"],
        correct: 2,
        seconds: 20,
      },
    ],
  },
];
