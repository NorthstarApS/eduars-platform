#!/usr/bin/env node
// Eduars Phase 2 section 11 realtime load harness.
// Uses the real live-room API: REST /api/live/open|join|poll and the TanStack server
// functions used by the browser clients (pollLiveRoom, joinLiveRoom, postLiveEvent, patchLiveRoom).
// Synthetic teachers and students only. Never prints secrets or teacher tokens.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { toJSONAsync } from "seroval";

const BASE = process.env.LOAD_BASE || "http://127.0.0.1:4888";
if (!/^http:\/\/127\.0\.0\.1:4888$/.test(BASE)) throw new Error("refusing non-test base");
const DB = "eduars_load_p2";
const OUT = process.env.LOAD_OUT || "/mnt/ai-data2/eduars/load-p2/results";
const APP_PID_FILE = "/mnt/ai-data2/eduars/load-p2/server.pid";
const LABEL = process.env.LOAD_LABEL || "limits-on";
// distinct-ip: each synthetic class (teacher + its students) sends its own X-Forwarded-For.
// Only meaningful when the test instance runs with EDUARS_TRUST_PROXY=1. Rate limits stay enabled.
const DISTINCT_IP = process.env.LOAD_IP_MODE === "distinct";
const PACED_RETRY = process.env.LOAD_PACED_RETRY === "1";
const JOIN_PHASE_CAP_MS = Number(process.env.LOAD_JOIN_CAP_MS || 20000);
function ipFor(ci, si = 0) {
  if (!DISTINCT_IP) return null;
  return "10.77." + (Math.floor(ci / 250) + 1) + "." + ((ci % 250) + 1);
}
function ipHeader(ip) { return ip ? { "x-forwarded-for": ip } : {}; }
const STAGE_SECONDS = Number(process.env.LOAD_STAGE_SECONDS || 60);
const STUDENTS = 35;
const POLL_MS = 900;
const FN = {
  open: "000b756cd1964f0fc0bc512b8eb3943c6ef77930360f90c4eebe22e19e028968",
  join: "8ba95783dff4edaf05c277900312e52ed33c5ae5515a3b1fa86f1b205086922d",
  poll: "145c828b6102fc6e5cd1e9c95622db7efa122842cb2b7bb1d7c784a32e36de26",
  event: "f0f9860e65be25c4012d8c5efc3d6bb5835ca7fd19882c931bf894979ef976a8",
  patch: "2a9e3fecc68b5695cab4272c0390cf5ce194b938cbf79448781ee839cc8cd2c4",
};

fs.mkdirSync(OUT, { recursive: true });

function decode(node) {
  if (node == null || typeof node !== "object") return node;
  switch (node.t) {
    case 0: return node.s;
    case 1: return node.s;
    case 2: return node.s === 2 ? true : node.s === 3 ? false : null;
    case 9: return (node.a || []).map(decode);
    case 10:
    case 11: {
      const o = {};
      const k = node.p?.k || [];
      const v = node.p?.v || [];
      k.forEach((key, i) => { o[key] = decode(v[i]); });
      return o;
    }
    default: return node.s ?? null;
  }
}

const samples = [];
function pct(arr, p) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  return Math.round(s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))] * 10) / 10;
}
function summarize(list) {
  const lat = list.map((x) => x.ms);
  const by = {};
  for (const x of list) {
    const k = x.kind;
    by[k] ??= { n: 0, s429: 0, errors: 0, lat: [] };
    by[k].n++;
    by[k].lat.push(x.ms);
    if (x.status === 429) by[k].s429++;
    else if (!x.ok) by[k].errors++;
  }
  const out = {};
  for (const [k, v] of Object.entries(by)) {
    out[k] = {
      requests: v.n,
      status429: v.s429,
      errors: v.errors,
      errorRatePct: Math.round((v.errors / v.n) * 10000) / 100,
      rate429Pct: Math.round((v.s429 / v.n) * 10000) / 100,
      p50: pct(v.lat, 50), p95: pct(v.lat, 95), p99: pct(v.lat, 99),
    };
  }
  const n = list.length;
  const s429 = list.filter((x) => x.status === 429).length;
  const errors = list.filter((x) => x.status !== 429 && !x.ok).length;
  return {
    requests: n, status429: s429, errors,
    errorRatePct: n ? Math.round((errors / n) * 10000) / 100 : 0,
    rate429Pct: n ? Math.round((s429 / n) * 10000) / 100 : 0,
    p50: pct(lat, 50), p95: pct(lat, 95), p99: pct(lat, 99),
    byKind: out,
  };
}

async function call(kind, url, init, ip = null) {
  const t0 = performance.now();
  let status = 0, body = null, ok = false;
  try {
    const res = await fetch(BASE + url, { ...init, headers: { origin: BASE, ...ipHeader(ip), ...(init?.headers || {}) } });
    status = res.status;
    const text = await res.text();
    try { body = JSON.parse(text); } catch { body = null; }
    ok = res.ok && (body?.ok !== false) ;
  } catch (e) {
    status = 0;
  }
  const rec = { kind, status, ok, ms: performance.now() - t0, at: Date.now() };
  samples.push(rec);
  return { ...rec, body };
}
const rest = (kind, p, data, ip = null) => call(kind, p, data === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) }, ip);
async function serverFn(kind, id, data, ip = null) {
  const payload = await toJSONAsync({ data });
  const r = await call(kind, "/_serverFn/" + id, { method: "POST", headers: { "content-type": "application/json", "x-tsr-serverFn": "true" }, body: JSON.stringify(payload) }, ip);
  const decoded = r.body ? decode(r.body) : null;
  const result = decoded?.result ?? decoded;
  if (r.ok && result && result.ok === false) r.ok = false;
  return { ...r, result };
}

// ---------- system metrics ----------
const CLK = 100;
function procTicks(pid) {
  try {
    const s = fs.readFileSync("/proc/" + pid + "/stat", "utf8");
    const parts = s.slice(s.lastIndexOf(")") + 2).split(" ");
    return Number(parts[11]) + Number(parts[12]);
  } catch { return null; }
}
function rssMb(pid) {
  try { return Math.round(Number(fs.readFileSync("/proc/" + pid + "/status", "utf8").match(/VmRSS:\s+(\d+)/)[1]) / 1024); } catch { return null; }
}
function pgPids() {
  try {
    return sql("select pid from pg_stat_activity where datname = '" + DB + "'").split("\n").map((x) => x.trim()).filter(Boolean);
  } catch { return []; }
}
function sql(q) {
  return execFileSync("sudo", ["-u", "postgres", "psql", "-d", DB, "-Atc", q], { encoding: "utf8" }).trim();
}
function dbStats() {
  const [xact, blks, tup] = sql("select xact_commit + xact_rollback, blks_read + blks_hit, tup_returned from pg_stat_database where datname = '" + DB + "'").split("|");
  const conns = sql("select count(*) from pg_stat_activity where datname = '" + DB + "'");
  const active = sql("select count(*) from pg_stat_activity where datname = '" + DB + "' and state = 'active'");
  const allConns = sql("select count(*) from pg_stat_activity");
  return { xact: Number(xact), blks: Number(blks), tup: Number(tup), conns: Number(conns), active: Number(active), allConns: Number(allConns) };
}
function sysSnap() {
  const appPid = fs.readFileSync(APP_PID_FILE, "utf8").trim();
  const pg = pgPids();
  return {
    t: Date.now(),
    appPid,
    appTicks: procTicks(appPid),
    appRssMb: rssMb(appPid),
    pgTickMap: Object.fromEntries(pg.map((p) => [p, procTicks(p)])),
    pgRssMb: pg.reduce((a, p) => a + (rssMb(p) || 0), 0),
    pgBackends: pg.length,
    load1: Number(fs.readFileSync("/proc/loadavg", "utf8").split(" ")[0]),
    memAvailMb: Math.round(Number(fs.readFileSync("/proc/meminfo", "utf8").match(/MemAvailable:\s+(\d+)/)[1]) / 1024),
    db: dbStats(),
  };
}
function pgCpuDelta(a, b, dt) {
  // Sum tick deltas per backend pid; a backend first seen during the window counts its ticks since start (upper bound).
  let ticks = 0;
  for (const [pid, t1] of Object.entries(b)) {
    if (t1 == null) continue;
    const t0 = a[pid];
    ticks += t0 == null ? 0 : Math.max(0, t1 - t0);
  }
  return Math.round((ticks / CLK / dt) * 1000) / 10;
}
function sysDelta(a, b) {
  const dt = (b.t - a.t) / 1000;
  return {
    seconds: Math.round(dt),
    appCpuPctOfOneCore: a.appTicks == null || b.appTicks == null ? null : Math.round(((b.appTicks - a.appTicks) / CLK / dt) * 1000) / 10,
    pgCpuPctOfOneCore: pgCpuDelta(a.pgTickMap || {}, b.pgTickMap || {}, dt),
    appRssMbMax: Math.max(a.appRssMb || 0, b.appRssMb || 0),
    pgRssMbBackends: b.pgRssMb,
    load1Start: a.load1, load1End: b.load1,
    memAvailMbMin: Math.min(a.memAvailMb, b.memAvailMb),
    dbTransactions: b.db.xact - a.db.xact,
    dbTransactionsPerSec: Math.round(((b.db.xact - a.db.xact) / dt) * 10) / 10,
    dbBlockAccesses: b.db.blks - a.db.blks,
    dbConnectionsMax: Math.max(a.db.conns, b.db.conns),
    dbConnectionsAllDbsEnd: b.db.allConns,
  };
}
function unsafe() {
  const load1 = Number(fs.readFileSync("/proc/loadavg", "utf8").split(" ")[0]);
  const mem = Number(fs.readFileSync("/proc/meminfo", "utf8").match(/MemAvailable:\s+(\d+)/)[1]) / 1024;
  const conns = Number(sql("select count(*) from pg_stat_activity"));
  if (load1 > 24) return "load1 " + load1;
  if (mem < 4096) return "memAvailable " + Math.round(mem) + " MB";
  if (conns > 80) return "pg connections " + conns;
  return null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- teachers ----------
async function signupTeacher(i) {
  const email = "load-teacher-" + Date.now() + "-" + i + "@example.test";
  const password = "Load-" + Math.random().toString(36).slice(2) + "-2026!";
  for (let attempt = 0; attempt < 8; attempt++) {
    const r = await rest("auth.signup", "/api/auth/sign-up/email", { email, name: "Load Lærer " + i, password });
    if (r.status === 429) { await sleep(15000); continue; }
    break;
  }
  // verify via local outbox (read-only)
  let link = null;
  for (let k = 0; k < 10 && !link; k++) {
    const body = sql("select body from mail_outbox where to_email = '" + email + "' and template = 'email_verification' order by created_at desc limit 1");
    const m = body.match(/https?:\/\/\S+/);
    if (m) link = m[0]; else await sleep(300);
  }
  if (link) {
    const u = new URL(link);
    await call("auth.verify", u.pathname + u.search, { redirect: "manual" });
  }
  for (let attempt = 0; attempt < 8; attempt++) {
    const t0 = performance.now();
    const res = await fetch(BASE + "/api/auth/sign-in/email", { method: "POST", headers: { origin: BASE, "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
    samples.push({ kind: "auth.signin", status: res.status, ok: res.ok, ms: performance.now() - t0 });
    if (res.status === 429) { await sleep(15000); continue; }
    const cookie = (res.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
    return { email, cookie, ok: res.ok };
  }
  return { email, cookie: "", ok: false };
}

async function openRoom(teacher, marker, ip = null) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const r = await call("live.open", "/api/live/open", { method: "POST", headers: { "content-type": "application/json", cookie: teacher.cookie }, body: JSON.stringify({ kind: "poll", payload: { title: marker, activity: "poll", marker } }) }, ip);
    if (r.status === 429) { await sleep(Number(r.body?.retryAfterSec || 10) * 1000 + 500); continue; }
    if (!r.ok || !r.body?.code) throw new Error("open failed " + r.status);
    return { code: r.body.code, teacherToken: r.body.teacherToken, marker };
  }
  throw new Error("open rate limited repeatedly");
}

async function joinRest(code, name, studentId, ip = null) {
  const r = await rest("live.join", "/api/live/join", { code, name, ...(studentId ? { studentId } : {}) }, ip);
  return { ...r, student: r.body?.student ?? null };
}

// ---------- stage ----------
async function runStage(classes, teachers, opts = {}) {
  const stageStart = Date.now();
  const rooms = [];
  for (let i = 0; i < classes; i++) rooms.push(await openRoom(teachers[i % teachers.length], "LOAD-" + LABEL + "-" + classes + "-C" + i, ipFor(i)));
  const openDone = Date.now();
  const setup = { roomsOpened: rooms.length };

  // Simultaneous joins: all students of all classes at once (shared IP = "direct")
  samples.length = 0;
  const joinStart = Date.now();
  const joins = await Promise.all(rooms.flatMap((room, ci) => Array.from({ length: STUDENTS }, (_, si) => joinRest(room.code, "Elev-" + ci + "-" + si, undefined, ipFor(ci, si)).then((r) => ({ ...r, ci, si })))));
  const joinMs = Date.now() - joinStart;
  const simultaneous = { ...summarize(samples), wallMs: joinMs, joined: joins.filter((j) => j.ok).length, attempted: joins.length };
  const students = joins.filter((j) => j.ok && j.student).map((j) => ({ ci: j.ci, si: j.si, id: j.student.id, code: rooms[j.ci].code }));

  // Paced joins for those rejected by 429 (documents recovery by retry; keeps stage measurable)
  let paced = null;
  const missing = joins.filter((j) => !j.ok);
  if (missing.length && PACED_RETRY) {
    samples.length = 0;
    const t0 = Date.now();
    let joinedPaced = 0, failedPaced = 0;
    for (const j of missing) {
      let done = false;
      for (let a = 0; a < 6 && !done; a++) {
        const r = await joinRest(rooms[j.ci].code, "Elev-" + j.ci + "-" + j.si, undefined, ipFor(j.ci, j.si));
        if (r.status === 429) { await sleep(400); continue; }
        done = true;
        if (r.ok && r.student) { joinedPaced++; students.push({ ci: j.ci, si: j.si, id: r.student.id, code: rooms[j.ci].code }); } else failedPaced++;
      }
      await sleep(340); // <= ~175 joins/min, under 180/min limit
    }
    paced = { ...summarize(samples), joinedPaced, failedPaced, wallMs: Date.now() - t0 };
  }

  // Steady state: students + teachers poll every 900 ms via pollLiveRoom server fn (as browsers do)
  samples.length = 0;
  const sys0 = sysSnap();
  const steadyStart = Date.now();
  const deadline = steadyStart + STAGE_SECONDS * 1000;
  let stop = false;
  const delivery = []; // teacher action -> student sees it
  const posted = []; // {code, marker, studentId}
  const seenIsolation = { violations: 0, pollsChecked: 0 };
  const pollObservations = new Map();

  function checkIsolation(room, ci, res) {
    const r = res.result?.room;
    if (!r) return;
    seenIsolation.pollsChecked++;
    if (r.code !== room.code) seenIsolation.violations++;
    if (r.payload?.marker && r.payload.marker !== room.marker) seenIsolation.violations++;
    for (const s of r.students || []) if (!String(s.name).startsWith("Elev-" + ci + "-")) seenIsolation.violations++;
    for (const e of r.events || []) if (e.body?.marker && e.body.marker !== room.marker) seenIsolation.violations++;
  }

  async function studentLoop(st) {
    await sleep(Math.random() * POLL_MS);
    let answered = false;
    const answerAt = steadyStart + 5000 + Math.random() * 10000;
    while (!stop && Date.now() < deadline) {
      const t = Date.now();
      if (!answered && t >= answerAt) {
        answered = true;
        const marker = rooms[st.ci].marker;
        const r = await serverFn("fn.postLiveEvent", FN.event, { code: st.code, type: "vote", studentId: st.id, body: { option: st.si % 2, marker, nonce: st.ci + "-" + st.si } }, ipFor(st.ci, st.si));
        if (r.ok) posted.push({ code: st.code, studentId: st.id, nonce: st.ci + "-" + st.si });
      }
      const res = await serverFn("fn.pollLiveRoom(student)", FN.poll, { code: st.code }, ipFor(st.ci, st.si));
      if (res.ok) {
        checkIsolation(rooms[st.ci], st.ci, res);
        const seq = res.result?.room?.payload?.seq;
        if (seq != null) {
          const key = st.ci + ":" + seq;
          const sent = teacherActions.get(key);
          if (sent && !sent.seen.has(st.id)) { sent.seen.add(st.id); delivery.push({ ci: st.ci, seq, ms: Date.now() - sent.at }); }
        }
      }
      const elapsed = Date.now() - t;
      await sleep(Math.max(0, POLL_MS - elapsed));
    }
  }
  const teacherActions = new Map();
  async function teacherLoop(room, ci) {
    let seq = 0;
    let nextAction = steadyStart + 8000;
    while (!stop && Date.now() < deadline) {
      const t = Date.now();
      if (t >= nextAction) {
        seq++;
        const r = await serverFn("fn.patchLiveRoom(teacher)", FN.patch, { code: room.code, teacherToken: room.teacherToken, payload: { title: room.marker, activity: "poll", marker: room.marker, seq, question: "Spørgsmål " + seq } }, ipFor(ci));
        if (r.ok) teacherActions.set(ci + ":" + seq, { at: Date.now(), seen: new Set() });
        nextAction = t + 10000;
      }
      const res = await serverFn("fn.pollLiveRoom(teacher)", FN.poll, { code: room.code }, ipFor(ci));
      if (res.ok) checkIsolation(room, ci, res);
      await sleep(Math.max(0, POLL_MS - (Date.now() - t)));
    }
  }
  const loops = [
    ...students.map((st) => studentLoop(st)),
    ...rooms.map((room, ci) => teacherLoop(room, ci)),
  ];
  // safety monitor
  let safetyStop = null;
  const monitor = (async () => { while (!stop && Date.now() < deadline) { await sleep(2000); const u = unsafe(); if (u) { safetyStop = u; stop = true; } } })();
  await Promise.all(loops);
  stop = true;
  await monitor;
  const sys1 = sysSnap();
  const steady = summarize(samples);
  const steadySeconds = (Date.now() - steadyStart) / 1000;
  steady.requestsPerSec = Math.round((steady.requests / steadySeconds) * 10) / 10;

  // Lost/duplicate student events: check DB and final poll
  await sleep(500);
  let lost = 0, duplicates = 0, dbEvents = 0;
  const perRoom = [];
  for (const room of rooms) {
    const rows = sql("select body::text from live_session_events where session_code = '" + room.code + "' and type = 'vote'");
    const nonces = rows ? rows.split("\n").map((b) => { try { return JSON.parse(b).nonce; } catch { return null; } }) : [];
    const expected = posted.filter((p) => p.code === room.code).map((p) => p.nonce);
    const counts = new Map();
    for (const n of nonces) counts.set(n, (counts.get(n) || 0) + 1);
    const l = expected.filter((n) => !counts.has(n)).length;
    const d = [...counts.values()].filter((c) => c > 1).length;
    lost += l; duplicates += d; dbEvents += nonces.length;
    const stu = Number(sql("select count(*) from live_session_students where session_code = '" + room.code + "'"));
    perRoom.push({ code: room.code, studentsInDb: stu, votesInDb: nonces.length, lost: l, duplicates: d });
  }

  // Reconnect: every student rejoins with its studentId (as sessionStorage resume does)
  samples.length = 0;
  const before = rooms.map((r) => Number(sql("select count(*) from live_session_students where session_code = '" + r.code + "'")));
  const rec = [];
  const reconnectStart = Date.now();
  const recResults = await Promise.all(students.map((st) => joinRest(st.code, "Elev-" + st.ci + "-" + st.si, st.id, ipFor(st.ci, st.si))));
  rec.push(...recResults);
  const reconnectMs = Date.now() - reconnectStart;
  const after = rooms.map((r) => Number(sql("select count(*) from live_session_students where session_code = '" + r.code + "'")));
  const reconnect = {
    ...summarize(samples),
    attempted: students.length,
    sameStudentId: rec.filter((r, i) => r.student?.id === students[i].id).length,
    studentsBefore: before.reduce((a, b) => a + b, 0),
    studentsAfter: after.reduce((a, b) => a + b, 0),
    duplicatedStudents: after.reduce((a, b) => a + b, 0) - before.reduce((a, b) => a + b, 0),
  };

  const result = {
    label: LABEL,
    ipMode: DISTINCT_IP ? "distinct-ip-per-class (X-Forwarded-For, trust proxy on test instance)" : "shared-ip (all clients one bucket)",
    pacedRetryEnabled: PACED_RETRY,
    classes,
    studentsPerClass: STUDENTS,
    stageSeconds: STAGE_SECONDS,
    startedAt: new Date(stageStart).toISOString(),
    setup: { ...setup, openRoomsMs: openDone - stageStart, joinPhaseMs: Date.now() - joinStart > 0 ? joinMs + (paced ? paced.wallMs : 0) : null, joinPhaseCapMs: JOIN_PHASE_CAP_MS },
    durationsMs: { openRooms: openDone - stageStart, simultaneousJoinBurst: joinMs, pacedJoinRetry: paced ? paced.wallMs : 0, steadyState: Math.round(steadySeconds * 1000), reconnect: reconnectMs, total: Date.now() - stageStart },
    studentsJoinedTotal: students.length,
    simultaneousJoins: simultaneous,
    pacedJoinRetry: paced,
    steadyState: steady,
    system: sysDelta(sys0, sys1),
    deliveryTeacherToStudent: { observations: delivery.length, bySeq: Object.fromEntries([...new Set(delivery.map((d) => d.seq))].sort((a, b) => a - b).map((q) => { const xs = delivery.filter((d) => d.seq === q).map((d) => d.ms); return [q, { n: xs.length, p50: pct(xs, 50), p95: pct(xs, 95) }]; })), byClass: Object.fromEntries([...new Set(delivery.map((d) => d.ci))].sort((a, b) => a - b).map((c) => { const xs = delivery.filter((d) => d.ci === c).map((d) => d.ms); return [c, { n: xs.length, p50: pct(xs, 50), p95: pct(xs, 95) }]; })), p50: pct(delivery.map((d) => d.ms), 50), p95: pct(delivery.map((d) => d.ms), 95), p99: pct(delivery.map((d) => d.ms), 99), max: delivery.length ? Math.max(...delivery.map((d) => d.ms)) : null, teacherActions: teacherActions.size },
    events: { posted: posted.length, dbVoteEvents: dbEvents, lost, duplicates },
    isolation: seenIsolation,
    reconnect,
    perRoom,
    safetyStop,
    wallMs: Date.now() - stageStart,
  };
  fs.writeFileSync(path.join(OUT, "stage-" + LABEL + "-" + classes + "x" + STUDENTS + ".json"), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ classes, students: students.length, simJoin429: simultaneous.status429, simJoined: simultaneous.joined, rps: steady.requestsPerSec, p50: steady.p50, p95: steady.p95, p99: steady.p99, err: steady.errors, s429: steady.status429, appCpu: result.system.appCpuPctOfOneCore, pgCpu: result.system.pgCpuPctOfOneCore, lost, duplicates, isolationViolations: seenIsolation.violations, deliveryP95: result.deliveryTeacherToStudent.p95, safetyStop }));
  return result;
}

const stages = (process.env.LOAD_STAGES || "1,2,10,25,50").split(",").map(Number);
const teacherCount = Number(process.env.LOAD_TEACHERS || 2);
const teachers = [];
for (let i = 0; i < teacherCount; i++) teachers.push(await signupTeacher(i));
console.log("teachers ready:", teachers.filter((t) => t.ok).length, "/", teacherCount);
const all = [];
for (const c of stages) {
  const u = unsafe();
  if (u) { all.push({ classes: c, blocked: u }); console.log("BLOCKED", c, u); break; }
  try {
    const r = await runStage(c, teachers.filter((t) => t.ok));
    all.push(r);
    if (r.safetyStop) { console.log("SAFETY STOP", r.safetyStop); break; }
    const errPct = r.steadyState.errorRatePct;
    if (errPct > 5) { console.log("ERROR SPIKE", errPct); break; }
  } catch (e) {
    all.push({ classes: c, error: String(e).slice(0, 300) });
    console.log("STAGE ERROR", c, String(e).slice(0, 300));
    break;
  }
  await sleep(5000);
}
fs.writeFileSync(path.join(OUT, "stages-" + LABEL + ".json"), JSON.stringify(all, null, 2));
