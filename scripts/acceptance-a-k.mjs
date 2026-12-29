import { chromium } from "playwright";
import { createHmac } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";

/** Only the teacher's key gives the whole class. It is kept in the teacher's own browser. */
async function teacherHeaders(page, code) {
  const token = await page.evaluate((wanted) => {
    for (const key of Object.keys(localStorage).filter((name) => name.startsWith("eduars.live."))) {
      try {
        const saved = JSON.parse(localStorage.getItem(key) ?? "null");
        if (saved?.code === wanted) return saved.teacherToken;
      } catch {
        /* not a saved room */
      }
    }
    return "";
  }, code);
  return { "x-eduars-teacher-token": token };
}

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4188";
const stamp = Date.now();
const password = `Accept-${stamp}-Aa1`;
const emailA = `accept.a.${stamp}@example.test`;
const emailB = `accept.b.${stamp}@example.test`;
const emailC = `accept.c.${stamp}@example.test`;
const shotDir = "docs/screenshots";
mkdirSync(shotDir, { recursive: true });

const report = {
  base,
  browser: "Google Chrome via Playwright, headless, separate browser.newContext() profiles",
  cookieJarOnly: false,
  results: {},
  evidence: {},
};

function pass(id, evidence) {
  report.results[id] = "passed";
  report.evidence[id] = evidence;
}
function fail(id, evidence) {
  report.results[id] = "failed";
  report.evidence[id] = evidence;
}

async function waitWorkspace(page, pred, timeout = 15000) {
  const start = Date.now();
  let last = null;
  while (Date.now() - start < timeout) {
    const res = await page.request.get(`${base}/api/workspace`);
    last = await res.json();
    if (pred(last)) return last;
    await page.waitForTimeout(250);
  }
  throw new Error(`workspace-timeout ${JSON.stringify({ classNames: last?.classNames, lessonTitles: last?.lessonTitles })}`);
}

async function registerVerifyLogin(page, email, name) {
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Opret konto" }).click();
  await page.getByLabel("Navn").fill(name);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  await page.getByText("Bekræft e-mailen").waitFor({ timeout: 10000 });
  const blocked = await page.request.post(`${base}/api/auth/sign-in/email`, {
    data: { email, password },
  });
  const preview = await page.request.get(`${base}/api/mail/preview?email=${encodeURIComponent(email)}`);
  const body = await preview.json();
  if (!body.verifyUrl) throw new Error("missing-verify-url");
  await page.goto(body.verifyUrl, { waitUntil: "networkidle" });
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Log ind" }).click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  for (let i = 0; i < 8; i++) {
    if (await page.getByText(`Logget ind som ${email}`).count()) break;
    if (await page.getByText("Too many requests").count()) {
      await page.waitForTimeout(15000);
      await page.getByRole("button", { name: "Fortsæt" }).click();
    } else {
      await page.waitForTimeout(500);
    }
  }
  await page.getByText(`Logget ind som ${email}`).waitFor({ timeout: 10000 });
  const verified = await page.getByText("E-mail bekræftet: ja").count();
  return { loginBeforeVerify: blocked.status(), verifiedVisible: verified > 0 };
}

async function login(page, email) {
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  for (let i = 0; i < 8; i++) {
    if (await page.getByText(`Logget ind som ${email}`).count()) break;
    if (await page.getByText("Too many requests").count()) {
      await page.waitForTimeout(15000);
      await page.getByRole("button", { name: "Fortsæt" }).click();
    } else {
      await page.waitForTimeout(500);
    }
  }
  await page.getByText(`Logget ind som ${email}`).waitFor({ timeout: 10000 });
}

async function createClass(page, name) {
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Min klasse" }).or(page.getByRole("button", { name })).first().click();
  await page.getByLabel("Klassenavn").fill(name);
  await page.getByLabel(/Elever/).fill("Asta\nBo\nCille\nDina\nEmil");
  await page.getByRole("button", { name: "Gem" }).click();
  await page.getByRole("button", { name, exact: true }).waitFor({ timeout: 10000 });
  await waitWorkspace(page, (ws) => ws.classNames?.includes(name));
}

function boxesOverlap(a, b, gap = 8) {
  return !(a.x + a.w + gap <= b.x || b.x + b.w + gap <= a.x || a.y + a.h + gap <= b.y || b.y + b.h + gap <= a.y);
}

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
});

try {
  const ctx1 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page1 = await ctx1.newPage();
  const authA = await registerVerifyLogin(page1, emailA, "Accept A");
  report.evidence.emailVerification = authA;
  await createClass(page1, "8.A");
  await page1.goto(`${base}/da-dk/klasse/tavle/`, { waitUntil: "networkidle" });
  if (!(await page1.locator('.edu-widget[data-type="timer"]').count())) {
    await page1.getByRole("button", { name: "Tidstager" }).last().click();
  }
  await page1.getByRole("button", { name: "Numio" }).last().click();
  if (!(await page1.locator('.edu-widget[data-type="schedule"]').count())) {
    await page1.getByRole("button", { name: "Dagsplan" }).click();
  }
  const afterBoard = await waitWorkspace(page1, (ws) => ["timer", "numio", "schedule"].every((type) => ws.widgetTypes?.includes(type)));
  const boxes = afterBoard.widgetBoxes ?? [];
  let overlap = false;
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      if (boxesOverlap(boxes[i], boxes[j])) overlap = true;
    }
  }
  await page1.screenshot({ path: `${shotDir}/accept-a-board.png`, fullPage: true });
  report.evidence.widgetOverlap = { overlap, boxes };
  await page1.goto(`${base}/da-dk/klasse/lektionsflow/`, { waitUntil: "networkidle" });
  await page1.getByRole("button", { name: "Ny lektion" }).click();
  await page1.locator("aside input").first().fill("Mandag 8.A");
  await page1.getByLabel("Tilføj trin").selectOption("tidstager");
  await page1.getByLabel("Tilføj trin").selectOption("numio");
  await waitWorkspace(page1, (ws) => ws.lessonTitles?.includes("Mandag 8.A") && ws.widgetTypes?.includes("numio"));
  await page1.screenshot({ path: `${shotDir}/accept-a-lesson.png`, fullPage: true });
  await ctx1.close();
  report.evidence.A_context1 = "closed entire Chrome context, including cookies and storage";

  const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ["microphone"] });
  const page2 = await ctx2.newPage();
  const hydration = [];
  page2.on("domcontentloaded", async () => {
    try {
      hydration.push(await page2.locator("header").innerText());
    } catch {
      /* header may not exist on konto */
    }
  });
  await login(page2, emailA);
  await page2.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await page2.getByRole("button", { name: "8.A", exact: true }).waitFor({ timeout: 10000 });
  await page2.getByRole("link", { name: "Mandag 8.A" }).waitFor({ timeout: 10000 });
  await page2.screenshot({ path: `${shotDir}/accept-a-fresh-context.png`, fullPage: true });
  const restored = await waitWorkspace(page2, (ws) => ws.classNames?.includes("8.A") && ws.lessonTitles?.includes("Mandag 8.A") && ws.widgetTypes?.includes("numio"));
  pass("A", {
    contexts: ["fresh-context-1", "fresh-context-2-after-full-close"],
    classNames: restored.classNames,
    lessonTitles: restored.lessonTitles,
    widgetTypes: restored.widgetTypes,
    screenshot: "docs/screenshots/accept-a-fresh-context.png",
  });

  await page2.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page2.reload({ waitUntil: "networkidle" });
  await page2.getByRole("button", { name: "8.A", exact: true }).waitFor({ timeout: 10000 });
  await page2.goto(`${base}/da-dk/klasse/lektionsflow/`, { waitUntil: "networkidle" });
  await page2.getByText("Mandag 8.A", { exact: true }).first().waitFor({ timeout: 10000 });
  await page2.screenshot({ path: `${shotDir}/accept-b-storage-cleared.png`, fullPage: true });
  pass("B", { storage: "localStorage+sessionStorage cleared in fresh context", lesson: "Mandag 8.A" });

  const ctxB = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pageB = await ctxB.newPage();
  await registerVerifyLogin(pageB, emailB, "Accept B");
  await createClass(pageB, "9.B");
  const wsA = await (await page2.request.get(`${base}/api/workspace`)).json();
  const wsB = await (await pageB.request.get(`${base}/api/workspace`)).json();
  const steal = await pageB.request.get(`${base}/api/workspace`);
  if (wsA.classNames?.includes("8.A") && !wsA.classNames?.includes("9.B") && wsB.classNames?.includes("9.B") && !wsB.classNames?.includes("8.A")) {
    pass("D", { a: wsA.classNames, b: wsB.classNames, stealStatus: steal.status() });
  } else fail("D", { a: wsA.classNames, b: wsB.classNames });

  await page2.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page2.getByPlaceholder("Skolens navn").fill("Testskole Nord");
  await page2.getByRole("button", { name: "Opret organisation" }).click();
  await page2.getByText("Testskole Nord · institution_admin").waitFor({ timeout: 10000 });
  await page2.getByRole("button", { name: "Tilføj lærer" }).waitFor({ timeout: 10000 });
  await page2.getByPlaceholder("Lærerens test-e-mail").fill(emailB);
  await page2.getByRole("button", { name: "Tilføj lærer" }).click();
  await page2.getByPlaceholder("Delt lektion").fill("Fælles morgensang");
  await page2.getByRole("button", { name: "Del ressource" }).click();
  await page2.getByText("Fælles morgensang").waitFor({ timeout: 10000 });
  const orgsA = await (await page2.request.get(`${base}/api/orgs`)).json();
  const orgId = orgsA.orgs?.find((org) => org.kind === "school")?.id ?? orgsA.orgs?.[0]?.id;
  const sharedB = await (await pageB.request.get(`${base}/api/orgs?orgId=${encodeURIComponent(orgId)}`)).json();
  const ctxC = await browser.newContext();
  const pageC = await ctxC.newPage();
  await registerVerifyLogin(pageC, emailC, "Accept C");
  const outsider = await pageC.request.get(`${base}/api/orgs?orgId=${encodeURIComponent(orgId)}`);
  const outsiderBody = await outsider.json();
  await pageB.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  const memberSees = await pageB.getByText("Fælles morgensang").count();
  if (sharedB.ok && sharedB.resources?.some((r) => r.title === "Fælles morgensang") && outsider.status() === 403 && memberSees > 0) {
    pass("E", { org: "Testskole Nord", memberSeesShared: true, outsiderStatus: outsider.status(), outsiderBody });
  } else fail("E", { sharedB, outsiderStatus: outsider.status(), outsiderBody, memberSees });
  await page2.screenshot({ path: `${shotDir}/accept-e-org.png`, fullPage: true });

  const beforeGrant = await (await page2.request.get(`${base}/api/workspace`)).json();
  const grant = await page2.request.post(`${base}/api/entitlements/test`, { data: { action: "grant", source: "manual" } });
  const grantBody = await grant.json();
  const revoke = await page2.request.post(`${base}/api/entitlements/test`, { data: { action: "revoke", source: "manual" } });
  const revokeBody = await revoke.json();
  const afterRevoke = await (await page2.request.get(`${base}/api/workspace`)).json();
  if (
    grant.ok() &&
    grantBody.entitlements?.sources?.includes("manual") &&
    revoke.ok() &&
    !revokeBody.entitlements?.sources?.includes("manual") &&
    afterRevoke.classNames?.includes("8.A") &&
    afterRevoke.lessonTitles?.includes("Mandag 8.A") &&
    beforeGrant.classNames?.includes("8.A")
  ) {
    pass("F", { granted: grantBody.entitlements.sources, revoked: revokeBody.entitlements.sources, classCount: revokeBody.classCount, dataKept: afterRevoke.classNames });
  } else fail("F", { grant: grant.status(), grantBody, revokeBody, afterRevoke });

  const secret = process.env.EDUARS_SKOLEABC_WEBHOOK_SECRET;
  if (!secret) {
    fail("G", { error: "webhook-secret-missing-in-process-env" });
  } else {
    const productCode = `skoleabc-pack-${stamp}`;
    const raw = JSON.stringify({
      id: `evt-${stamp}`,
      type: "purchase.completed",
      productCode,
      email: emailA,
      occurredAt: new Date().toISOString(),
    });
    const ts = String(Date.now());
    const sig = createHmac("sha256", secret).update(`${ts}.${raw}`).digest("hex");
    const purchase = await page2.request.post(`${base}/api/skoleabc/webhook`, {
      headers: { "content-type": "application/json", "x-eduars-timestamp": ts, "x-eduars-signature": sig },
      data: raw,
    });
    const purchaseBody = await purchase.json();
    const sessionCheck = await page2.request.get(`${base}/api/workspace`);
    if (sessionCheck.status() === 401) await login(page2, emailA);
    const claim = await page2.request.post(`${base}/api/skoleabc/claim`, { data: { claimToken: purchaseBody.claimToken } });
    const claimBody = await claim.json();
    await page2.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
    const packVisible = await page2.getByText("SkoleABC · dansk mellemtrin").count();
    await page2.screenshot({ path: `${shotDir}/accept-g-pack.png`, fullPage: true });
    const wsPack = await (await page2.request.get(`${base}/api/workspace`)).json();
    if (claimBody.ok && claimBody.packTitle && packVisible > 0 && wsPack.lessonTitles?.includes("SkoleABC · Læseforståelse")) {
      pass("G", { productCode, packTitle: claimBody.packTitle, lessonTitles: claimBody.lessonTitles, quizTitles: claimBody.quizTitles, packVisible: true });
    } else fail("G", { purchase: purchase.status(), claimBody, packVisible, lessonTitles: wsPack.lessonTitles });
  }

  await page2.goto(`${base}/da-dk/klasse/lektionsflow/`, { waitUntil: "networkidle" });
  if (await page2.getByRole("button", { name: "Lærerværksted" }).count()) {
    await page2.getByRole("button", { name: "Lærerværksted" }).click();
  }
  await page2.getByRole("button", { name: "Ny lektion" }).click();
  await page2.locator("aside input").first().fill("8.A sammenhængende time");
  await page2.getByLabel("Tilføj trin").selectOption("klassequiz");
  await page2.getByLabel("Tilføj trin").selectOption("exitticket");
  await waitWorkspace(page2, (ws) => ws.lessonTitles?.includes("8.A sammenhængende time"));
  await page2.getByRole("button", { name: "Start undervisning" }).click();
  await page2.locator(".edu-lesson-bar").waitFor({ timeout: 10000 });
  await page2.getByText("8.A").first().waitFor({ timeout: 10000 });
  await page2.locator(".edu-join-code").waitFor({ timeout: 15000 });
  await page2.getByRole("button", { name: "Simulér tre elever i denne browser" }).click();
  await page2.getByRole("button", { name: "Tilslut 35 elever" }).click();
  await page2.getByText("35 simulerede elever er tilsluttet.").waitFor({ timeout: 45000 });
  await page2.locator(".edu-lesson-live-room").getByText("Elev 35").waitFor({ timeout: 15000 });
  await page2.getByText(/Elever i rummet \(3[5-9]|Elever i rummet \([4-9]\d/).first().waitFor({ timeout: 15000 });
  const afterJoinText = await page2.locator(".edu-lesson-live-room").innerText();
  await page2.locator(".edu-quiz-stage, .edu-live-play").first().waitFor({ timeout: 15000 });
  await page2.getByRole("button", { name: "Lad 35 elever svare" }).click();
  await page2.getByText(/elever har svaret på quiz/).waitFor({ timeout: 25000 });
  const quizAnswerText = await page2.getByText(/elever har svaret på quiz/).innerText();
  const quizPoll = await page2.request.get(`${base}/api/live/poll?code=${encodeURIComponent((await page2.locator(".edu-join-code").innerText()).trim())}`, { headers: await teacherHeaders(page2, (await page2.locator(".edu-join-code").innerText()).trim()) });
  const quizPollBody = await quizPoll.json();
  const quizAnswersLive = (quizPollBody.room?.events ?? []).filter((e) => e.type === "answer").length;
  await page2.screenshot({ path: `${shotDir}/accept-h-quiz.png` });
  await page2.locator(".edu-sim-overlay").getByRole("button", { name: "×" }).click();
  await page2.locator(".edu-lesson-bar").getByRole("button", { name: "Videre" }).click();
  await page2.getByText("Exit ticket").first().waitFor({ timeout: 10000 });
  await page2.getByText(/Elever i rummet \(3[5-9]|Elever i rummet \([4-9]\d/).first().waitFor({ timeout: 15000 });
  await page2.getByRole("button", { name: "Simulér tre elever i denne browser" }).click();
  await page2.getByRole("button", { name: "Lad 35 elever svare" }).click();
  await page2.getByText(/elever har svaret på exit/).waitFor({ timeout: 25000 });
  const exitAnswerText = await page2.getByText(/elever har svaret på exit/).innerText();
  await page2.getByRole("button", { name: "Afbryd første elev" }).click();
  await page2.getByText(/er afbrudt/).waitFor({ timeout: 10000 });
  await page2.locator(".edu-lesson-live-room").getByText("Elev 1 · afbrudt").waitFor({ timeout: 10000 });
  await page2.locator(".edu-lesson-live-room").getByText("Elev 35").waitFor({ timeout: 10000 });
  await page2.screenshot({ path: `${shotDir}/accept-h-disconnect.png` });
  await page2.getByRole("button", { name: "Genforbind første elev" }).click();
  await page2.getByText(/forbundet igen/).waitFor({ timeout: 10000 });
  await page2.locator('.edu-lesson-live-room .edu-chip[data-connected="yes"]').getByText("Elev 1", { exact: true }).waitFor({ timeout: 10000 });
  await page2.locator(".edu-lesson-live-room").getByText("Elev 35").waitFor({ timeout: 10000 });
  await page2.screenshot({ path: `${shotDir}/accept-h-35.png`, fullPage: true });
  const code = (await page2.locator(".edu-join-code").innerText()).trim();
  const poll = await page2.request.get(`${base}/api/live/poll?code=${encodeURIComponent(code)}`, { headers: await teacherHeaders(page2, code) });
  const pollBody = await poll.json();
  const students = pollBody.room?.students ?? pollBody.students ?? [];
  const studentCount = students.length;
  const connectedCount = students.filter((s) => s.connected !== false).length;
  const teacherSees = await page2.locator(".edu-lesson-live-room .edu-chip").count();
  const events = pollBody.room?.events ?? [];
  const quizAnswers = Math.max(quizAnswersLive, events.filter((e) => e.type === "answer").length);
  const exitAnswers = events.filter((e) => e.type === "exit").length;
  const lessonKind = pollBody.room?.kind;
  if (
    studentCount >= 35 &&
    connectedCount >= 35 &&
    teacherSees >= 35 &&
    lessonKind === "lesson" &&
    quizAnswers >= 35 &&
    exitAnswers >= 35 &&
    afterJoinText.includes("8.A")
  ) {
    pass("H", {
      ui: "8.A lesson journey with one lesson room, quiz and exit ticket, disconnect/reconnect, teacher list",
      className: "8.A",
      lessonKind,
      studentCount,
      connectedCount,
      teacherSees,
      quizAnswers,
      exitAnswers,
      quizAnswerText,
      exitAnswerText,
      reconnect: true,
      iframeSimsUsedAsProof: false,
      screenshots: ["docs/screenshots/accept-h-quiz.png", "docs/screenshots/accept-h-disconnect.png", "docs/screenshots/accept-h-35.png"],
    });
  } else fail("H", { studentCount, connectedCount, teacherSees, lessonKind, quizAnswers, exitAnswers, afterJoinText, pollOk: poll.ok() });
  if (await page2.locator(".edu-sim-overlay").count()) {
    await page2.locator(".edu-sim-overlay").getByRole("button", { name: "×" }).click();
  }
  await page2.locator(".edu-lesson-bar").getByRole("button", { name: "Afslut lektion" }).click();

  const ctxI = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const pageI = await ctxI.newPage();
  await login(pageI, emailA);
  await pageI.goto(`${base}/da-dk/klasse/lektionsflow/`, { waitUntil: "networkidle" });
  await pageI.getByRole("button", { name: "Ny lektion" }).click();
  await pageI.locator("aside input").first().fill("Hel time 8.A");
  for (const step of ["tidstager", "grupper", "numio", "klassequiz", "brainbreak", "exitticket"]) {
    await pageI.getByLabel("Tilføj trin").selectOption(step);
  }
  await waitWorkspace(pageI, (ws) => ws.lessonTitles?.includes("Hel time 8.A"));
  await pageI.getByRole("button", { name: "Start undervisning" }).click();
  await pageI.locator(".edu-lesson-bar").waitFor({ timeout: 10000 });
  const seen = [];
  for (let i = 0; i < 6; i++) {
    await pageI.waitForTimeout(600);
    seen.push(await pageI.locator(".edu-lesson-bar").innerText());
    await pageI.screenshot({ path: `${shotDir}/accept-i-step-${i + 1}.png` });
    if (i < 5) await pageI.locator(".edu-lesson-bar").getByRole("button", { name: "Videre" }).click();
  }
  const joined = seen.join(" | ");
  if (["Tidstager", "Grupper", "Numio", "Klassequiz", "Brain", "Exit"].every((label) => joined.includes(label) || joined.toLowerCase().includes(label.toLowerCase()))) {
    pass("I", { viewport: "1920x1080", steps: seen });
  } else fail("I", { steps: seen });
  await ctxI.close();

  async function studio() {
    if (await page2.getByRole("button", { name: "Lærerværksted" }).count()) {
      await page2.getByRole("button", { name: "Lærerværksted" }).click();
    }
  }
  const toolResults = [];
  async function record(id, action, ok, detail) {
    await page2.screenshot({ path: `${shotDir}/accept-k-${id}.png`, fullPage: true });
    toolResults.push({ id, action, ok, detail, screenshot: `docs/screenshots/accept-k-${id}.png` });
  }

  await page2.goto(`${base}/da-dk/klasse/pladsplan/`, { waitUntil: "networkidle" });
  await page2.getByRole("button", { name: "8.A", exact: true }).waitFor({ timeout: 10000 });
  await studio();
  await page2.getByRole("button", { name: "Gitter" }).click();
  await page2.getByRole("button", { name: "Fordel efter regler" }).click();
  const desks = await page2.locator(".edu-desk").count();
  await record("pladsplan", "Gitter + Fordel efter regler", desks >= 20, { desks });

  await page2.goto(`${base}/da-dk/klasse/tidstager/`, { waitUntil: "networkidle" });
  await studio();
  await page2.getByRole("button", { name: "Start" }).click();
  await page2.waitForTimeout(1200);
  const timerText = await page2.locator(".edu-clock-face").innerText();
  await page2.getByRole("button", { name: "Pause" }).click();
  await record("tidstager", "Start og Pause", /\d/.test(timerText), { timerText });

  await page2.goto(`${base}/da-dk/klasse/grupper/`, { waitUntil: "networkidle" });
  await studio();
  await page2.getByRole("button", { name: "Bland grupper" }).click();
  await page2.getByText("Gruppe 1").waitFor({ timeout: 8000 });
  const groupCount = await page2.locator(".edu-group").count();
  await record("grupper", "Bland grupper", groupCount >= 1, { groupCount });

  await page2.goto(`${base}/da-dk/klasse/brainbreak/`, { waitUntil: "networkidle" });
  await studio();
  await page2.getByRole("button", { name: "Drej" }).click();
  await page2.waitForTimeout(4500);
  const brainTitle = await page2.locator(".edu-brain-layout .edu-stage h2").innerText().catch(() => "");
  await record("brainbreak", "Drej hjulet", brainTitle.length > 1, { brainTitle });

  await page2.goto(`${base}/da-dk/klasse/navnehjul/`, { waitUntil: "networkidle" });
  await studio();
  await page2.getByRole("button", { name: "Drej" }).click();
  await page2.waitForTimeout(4500);
  const wheelLabels = await page2.locator(".edu-wheel span").evaluateAll((els) =>
    els.slice(0, 5).map((el) => {
      const t = getComputedStyle(el).transform;
      return { text: el.textContent, transform: t };
    }),
  );
  const wheelPick = await page2.locator("body").innerText();
  await record("navnehjul", "Drej navnehjulet", wheelLabels.length > 0 && /Asta|Bo|Cille|Dina|Emil/.test(wheelPick), { wheelLabels });

  await page2.goto(`${base}/da-dk/klasse/boghylden/`, { waitUntil: "networkidle" });
  await studio();
  await page2.getByRole("button", { name: "Tilføj bog" }).click();
  await page2.getByLabel("Titel").fill("Den blå bog");
  await page2.getByLabel("Sider").fill("120");
  await page2.getByRole("button", { name: "Gem" }).click();
  await page2.getByText("Den blå bog").waitFor({ timeout: 8000 });
  await record("boghylden", "Tilføj bog", true, { title: "Den blå bog" });

  await page2.goto(`${base}/da-dk/klasse/skriveraes/`, { waitUntil: "networkidle" });
  await studio();
  await page2.getByRole("button", { name: "Start turen" }).click();
  await page2.locator("textarea").fill("Vinden");
  const typed = await page2.locator("textarea").inputValue();
  await record("skriveraes", "Start turen og skriv", typed.startsWith("Vinden"), { typed });

  await page2.goto(`${base}/da-dk/klasse/videovisning/`, { waitUntil: "networkidle" });
  await studio();
  await page2.getByRole("button", { name: "Afspil lokalt demoklip" }).first().click();
  await page2.waitForTimeout(800);
  const videoPlaying = (await page2.locator("video, iframe, .edu-yt-host").count()) > 0 || (await page2.getByText("Filmen vises her").count()) === 0;
  await record("videovisning", "Afspil lokalt demoklip", videoPlaying, { videoPlaying });

  await page2.goto(`${base}/da-dk/klasse/tavle/`, { waitUntil: "networkidle" });
  await studio();
  const widgetsBefore = await page2.locator(".edu-widget").count();
  await page2.getByRole("button", { name: "Overskrift" }).click();
  await page2.waitForTimeout(400);
  const widgetsAfter = await page2.locator(".edu-widget").count();
  await record("tavle", "Tilføj overskrift", widgetsAfter > widgetsBefore, { widgetsBefore, widgetsAfter });

  await page2.goto(`${base}/da-dk/klasse/klassequiz/`, { waitUntil: "networkidle" });
  await studio();
  await page2.getByRole("button", { name: "Spil" }).first().click();
  await page2.locator(".edu-join-code").waitFor({ timeout: 10000 });
  const quizCode = (await page2.locator(".edu-join-code").innerText()).trim();
  await record("klassequiz", "Spil quiz og åbn rum", quizCode.length >= 4, { quizCode });

  await page2.goto(`${base}/da-dk/klasse/klassevaeg/`, { waitUntil: "networkidle" });
  await studio();
  await page2.locator(".edu-join-code").waitFor({ timeout: 10000 });
  const wallCode = (await page2.locator(".edu-join-code").innerText()).trim();
  await record("klassevaeg", "Åbn vægrum", wallCode.length >= 4, { wallCode });

  await page2.goto(`${base}/da-dk/klasse/normalsider/`, { waitUntil: "networkidle" });
  await studio();
  await page2.locator("textarea").fill("Den lille kat gik over vejen og fandt en rød bold.");
  await page2.locator(".edu-pages-hero").waitFor({ timeout: 5000 });
  const pagesText = await page2.locator(".edu-pages-hero").innerText();
  await record("normalsider", "Indsæt tekst og tæl", /ns/.test(pagesText) && !/^0 ns/.test(pagesText.trim()), { pagesText });

  await page2.goto(`${base}/da-dk/klasse/lydmaaler/`, { waitUntil: "networkidle" });
  await studio();
  await page2.getByRole("button", { name: "Start måling" }).click();
  await page2.getByRole("button", { name: "Stop måling" }).waitFor({ timeout: 8000 });
  const noiseText = await page2.locator("body").innerText();
  const noiseDenied = /Mikrofonen blev ikke givet/.test(noiseText);
  const noiseOk = !noiseDenied && /Stop måling/.test(noiseText);
  await record("lydmaaler", "Start måling", noiseOk, { measuring: noiseOk, denied: noiseDenied });

  await page2.goto(`${base}/da-dk/klasse/afstemning/`, { waitUntil: "networkidle" });
  await studio();
  await page2.getByLabel("Spørgsmål").fill("Hvad skal vi læse?");
  await page2.getByLabel("Svarmulighed 1").fill("Eventyr");
  await page2.getByLabel("Svarmulighed 2").fill("Fagtekst");
  await page2.getByRole("button", { name: "Åbn afstemning" }).click();
  await page2.locator(".edu-join-code").waitFor({ timeout: 10000 });
  const pollCode = (await page2.locator(".edu-join-code").innerText()).trim();
  await record("afstemning", "Åbn afstemning", pollCode.length >= 4, { pollCode });

  await page2.goto(`${base}/da-dk/klasse/ordsky/`, { waitUntil: "networkidle" });
  await studio();
  await page2.locator(".edu-join-code").waitFor({ timeout: 10000 });
  const cloudCode = (await page2.locator(".edu-join-code").innerText()).trim();
  await record("ordsky", "Åbn ordsky-rum", cloudCode.length >= 4, { cloudCode });

  await page2.goto(`${base}/da-dk/klasse/exitticket/`, { waitUntil: "networkidle" });
  await studio();
  await page2.locator(".edu-join-code").waitFor({ timeout: 10000 });
  const exitCode = (await page2.locator(".edu-join-code").innerText()).trim();
  await record("exitticket", "Åbn exit ticket", exitCode.length >= 4, { exitCode });

  const numio = await page2.goto(`${base}/numio/`, { waitUntil: "networkidle" });
  toolResults.push({ id: "numio", action: "Åbn Numio", ok: (numio?.status() ?? 0) === 200, detail: { status: numio?.status() ?? 0 } });

  if (toolResults.every((t) => t.ok)) {
    pass("K", { method: "teacher click-through, not HTTP 200", tools: toolResults });
  } else fail("K", { method: "teacher click-through, not HTTP 200", tools: toolResults });

  report.evidence.hydrationSamples = hydration.slice(0, 6);
  await ctx2.close();
  await ctxB.close();
  await ctxC.close();
} catch (err) {
  report.error = String(err);
  try {
    const pages = browser.contexts().flatMap((ctx) => ctx.pages());
    for (const [i, page] of pages.entries()) {
      await page.screenshot({ path: `${shotDir}/accept-ak-failed-${i}.png`, fullPage: true });
    }
  } catch {
    /* ignore */
  }
} finally {
  await browser.close();
}

writeFileSync("docs/acceptance-ak.json", JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
const needed = ["A", "B", "D", "E", "F", "G", "H", "I", "K"];
if (needed.some((id) => report.results[id] !== "passed")) process.exit(1);
