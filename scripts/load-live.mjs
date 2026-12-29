const base = process.env.EDUARS_BASE || "http://127.0.0.1:4177";

async function openRoom(kind, title) {
  const res = await fetch(`${base}/api/live/open`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ kind, payload: { title } }),
  });
  const json = await res.json();
  if (!json.ok) throw new Error(`open-failed ${kind} ${res.status}`);
  return json;
}

async function join(code, name) {
  const started = Date.now();
  const res = await fetch(`${base}/api/live/join`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code, name }),
  });
  const json = await res.json();
  return { ok: Boolean(json.ok), status: res.status, ms: Date.now() - started };
}

async function poll(room) {
  // Only the teacher's key gives the whole class.
  const res = await fetch(`${base}/api/live/poll?code=${encodeURIComponent(room.code)}`, {
    headers: { "x-eduars-teacher-token": room.teacherToken },
  });
  return res.json();
}

const roomA = await openRoom("quiz", "klasse-a");
const roomB = await openRoom("wall", "klasse-b");
const t0 = Date.now();
const joinsA = await Promise.all(Array.from({ length: 35 }, (_, i) => join(roomA.code, `Elev A${i + 1}`)));
const joinsB = await Promise.all(Array.from({ length: 12 }, (_, i) => join(roomB.code, `Elev B${i + 1}`)));
const elapsedMs = Date.now() - t0;
const polledA = await poll(roomA);
const polledB = await poll(roomB);
const failed = [...joinsA, ...joinsB].filter((j) => !j.ok).length;
const times = [...joinsA, ...joinsB].map((j) => j.ms).sort((a, b) => a - b);
const p95 = times[Math.min(times.length - 1, Math.floor(times.length * 0.95))];
const report = {
  base,
  roomA: roomA.code,
  roomB: roomB.code,
  studentsA: polledA.room?.students?.length ?? 0,
  studentsB: polledB.room?.students?.length ?? 0,
  failed,
  elapsedMs,
  joinP95Ms: p95,
  joinMaxMs: times[times.length - 1],
};
console.log(JSON.stringify(report));
if (report.studentsA !== 35 || report.studentsB !== 12 || failed) process.exit(1);
