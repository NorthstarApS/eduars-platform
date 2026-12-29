import type { RoomEvent, PublicRoom } from "./rooms";
import type { TypingResult, WallNote } from "./storage";

/** Notes from the room that the teacher has not seen yet. Approved and rejected notes never come back as new. */
export function newWallNotes(events: RoomEvent[], known: Iterable<string>, fallbackColor: string): WallNote[] {
  const seen = new Set(known);
  const notes: WallNote[] = [];
  for (const event of events) {
    if (event.type !== "note") continue;
    const id = String(event.body.id ?? `${event.at}-${event.body.studentId ?? ""}-${event.body.text ?? ""}`);
    const text = String(event.body.text ?? "");
    if (seen.has(id) || !text) continue;
    seen.add(id);
    notes.push({ id, text, color: String(event.body.color ?? fallbackColor), author: String(event.body.author ?? ""), status: "pending", createdAt: event.at });
  }
  return notes;
}

/** Only the id is kept, so the note stays away without its text or the student's name being stored. */
export function rejectedNote(note: WallNote): WallNote {
  return { ...note, text: "", author: "", status: "rejected" };
}

/** Students who have finished the race and are not in the saved results yet. */
export function finishedRaces(room: Pick<PublicRoom, "students" | "events">, saved: TypingResult[]): TypingResult[] {
  const results: TypingResult[] = [];
  for (const event of room.events) {
    if (event.type !== "progress" || event.body.done !== true) continue;
    const name = room.students.find((student) => student.id === event.body.studentId)?.name;
    const wpm = Number(event.body.wpm);
    const acc = Number(event.body.acc);
    if (!name || !Number.isFinite(wpm) || !Number.isFinite(acc)) continue;
    const same = (row: TypingResult) => row.name === name && row.wpm === wpm && row.acc === acc;
    if (!saved.some(same) && !results.some(same)) results.push({ name, wpm, acc });
  }
  return results;
}

/** After a reload the clock continues from the speed already sent, so nobody gets a record by reloading. */
export function resumedStart(correctChars: number, sentWpm: number, now: number): number | null {
  return correctChars > 0 && sentWpm > 0 ? now - (correctChars / 5 / sentWpm) * 60_000 : null;
}

/**
 * Sends one thing at a time and skips to the newest, so a slow line neither piles up nor delivers in the wrong order.
 */
export function latestOnly<T>(send: (value: T) => Promise<unknown>) {
  let next: { value: T } | null = null;
  let busy = false;
  const run = async () => {
    if (busy) return;
    busy = true;
    while (next) {
      const { value } = next;
      next = null;
      await send(value).catch(() => undefined);
    }
    busy = false;
  };
  return (value: T) => {
    next = { value };
    void run();
  };
}
