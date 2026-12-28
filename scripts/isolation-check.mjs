import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4177";
const stamp = Date.now();
const password = `Iso-${randomBytes(9).toString("hex")}-Aa1`;

function cookieFrom(res) {
  const raw = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  const fallback = res.headers.get("set-cookie");
  const list = raw.length ? raw : fallback ? [fallback] : [];
  return list.map((c) => c.split(";")[0]).join("; ");
}

async function signUp(email, name) {
  const res = await fetch(`${base}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: base },
    body: JSON.stringify({ email, password, name }),
  });
  const cookie = cookieFrom(res);
  if (!res.ok || !cookie) {
    const text = await res.text();
    throw new Error(`signup-failed ${email} ${res.status} ${text.slice(0, 180)}`);
  }
  return cookie;
}

async function workspace(cookie) {
  const res = await fetch(`${base}/api/workspace`, { headers: { cookie } });
  const json = await res.json();
  return { status: res.status, json };
}

async function saveClass(cookie, className) {
  const loaded = await fetch(`${base}/api/workspace`, { headers: { cookie, origin: base } });
  if (loaded.status !== 200) throw new Error(`load-failed ${loaded.status}`);
  const current = await loaded.json();
  const full = await fetch(`${base}/api/workspace`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: base },
    body: JSON.stringify({
      revision: current.revision,
      state: {
        version: 1,
        classes: [{ id: `cls_${className}_${stamp}`, name: className, students: [{ id: `s_${className}_${stamp}`, name: "Syntetisk Elev" }] }],
        activeClassId: `cls_${className}_${stamp}`,
        theme: "studio",
        uiLang: "da",
        mode: "studio",
        favorites: [],
        absent: {},
        books: {},
        bookGoal: {},
        seating: {},
        quizzes: [],
        boards: [],
        lessons: [],
        activeLessonId: null,
        weekPlan: { man: null, tir: null, ons: null, tor: null, fre: null },
        writing: { prompt: "", text: "", checks: { title: false, start: false, middle: false, end: false } },
        wallApproved: [],
        groups: {},
        teaching: null,
        numio: {},
      },
    }),
  });
  const json = await full.json();
  return { status: full.status, json };
}

const emailA = `iso.a.${stamp}@example.test`;
const emailB = `iso.b.${stamp}@example.test`;
const cookieA = await signUp(emailA, "Isolation A");
const cookieB = await signUp(emailB, "Isolation B");
const savedA = await saveClass(cookieA, "8.A-ISO");
const savedB = await saveClass(cookieB, "9.B-ISO");
  const viewA = await workspace(cookieA);
  const viewB = await workspace(cookieB);
  if (savedB.status !== 200) console.error("saveB", savedB.status, savedB.json);
const guest = await workspace("");
const report = {
  savedA: savedA.status,
  savedB: savedB.status,
  aSees: viewA.json.classNames,
  bSees: viewB.json.classNames,
  guestStatus: guest.status,
  isolated: viewA.json.classNames?.includes("8.A-ISO") && !viewA.json.classNames?.includes("9.B-ISO") && viewB.json.classNames?.includes("9.B-ISO") && !viewB.json.classNames?.includes("8.A-ISO"),
};
mkdirSync(".data", { recursive: true });
writeFileSync(".data/isolation-last.json", JSON.stringify({ emailA, emailB, report }, null, 2));
console.log(JSON.stringify(report));
if (!report.isolated || guest.status !== 401) process.exit(1);
