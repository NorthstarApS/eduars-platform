import { createRoom, joinStudent, publicRoom } from "../src/lib/classroom/rooms.ts";

const room = createRoom("quiz", { title: "scale" });
const started = Date.now();
for (let i = 1; i <= 35; i++) {
  const result = joinStudent(room.code, `Elev ${i}`);
  if (!result.ok) {
    console.error("join-failed", i, result);
    process.exit(1);
  }
}
const elapsed = Date.now() - started;
const pub = publicRoom(room);
console.log(JSON.stringify({ code: room.code, students: pub.students.length, elapsedMs: elapsed }));
if (pub.students.length !== 35) process.exit(1);
