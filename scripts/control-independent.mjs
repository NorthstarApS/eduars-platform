import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4188";
const stamp = Date.now();
const password = `Control-${stamp}-Aa1`;
const email = `control.${stamp}@example.test`;
const shotDir = "docs/screenshots";
mkdirSync(shotDir, { recursive: true });

const report = {
  stamp,
  email,
  base,
  checks: {},
};

function rec(id, status, evidence) {
  report.checks[id] = { status, evidence };
}

async function registerVerifyLogin(page) {
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Opret konto" }).click();
  await page.getByLabel("Navn").fill("Kontrol Lærer");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  await page.getByText("Bekræft e-mailen").waitFor({ timeout: 15000 });
  const preview = await page.request.get(`${base}/api/mail/preview?email=${encodeURIComponent(email)}`);
  const body = await preview.json();
  if (!body.verifyUrl) throw new Error("missing-verify-url");
  await page.goto(body.verifyUrl, { waitUntil: "networkidle" });
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Log ind" }).click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  for (let i = 0; i < 10; i++) {
    if (await page.getByText(`Logget ind som ${email}`).count()) break;
    if (await page.getByText("Too many requests").count()) {
      await page.waitForTimeout(15000);
      await page.getByRole("button", { name: "Fortsæt" }).click();
    } else {
      await page.waitForTimeout(500);
    }
  }
  await page.getByText(`Logget ind som ${email}`).waitFor({ timeout: 15000 });
}

async function login(page) {
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  if (await page.getByText(`Logget ind som ${email}`).count()) return;
  await page.getByRole("button", { name: "Log ind" }).click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  for (let i = 0; i < 10; i++) {
    if (await page.getByText(`Logget ind som ${email}`).count()) break;
    if (await page.getByText("Too many requests").count()) {
      await page.waitForTimeout(15000);
      await page.getByRole("button", { name: "Fortsæt" }).click();
    } else {
      await page.waitForTimeout(500);
    }
  }
  await page.getByText(`Logget ind som ${email}`).waitFor({ timeout: 15000 });
}

async function createClass(page) {
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Min klasse" }).or(page.getByRole("button", { name: "8.K" })).first().click();
  await page.getByLabel("Klassenavn").fill("8.K");
  await page.getByLabel(/Elever/).fill("Asta\nBo\nCille\nDina\nEmil");
  await page.getByRole("button", { name: "Gem" }).click();
  await page.getByRole("button", { name: "8.K", exact: true }).waitFor({ timeout: 10000 });
}

async function waitSaved(page) {
  await page.getByText("Gemt").waitFor({ timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
}

async function roomCode(page) {
  const text = await page.locator(".edu-join-code, .edu-live-play, aside, .edu-panel").first().innerText().catch(() => "");
  const all = await page.locator("body").innerText();
  const match = all.match(/\b[A-Z0-9]{6}\b/);
  return match?.[0] ?? null;
}

async function studentJoinAndAct(browser, code, name, act) {
  const ctx = await browser.newContext({ viewport: { width: 900, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(`${base}/deltag/${code}/`, { waitUntil: "networkidle" });
  await page.getByLabel("Kaldenavn").fill(name);
  await page.getByRole("button", { name: "Deltag" }).click();
  await page.waitForTimeout(800);
  await act(page);
  await page.waitForTimeout(1200);
  const body = await page.locator("body").innerText();
  await ctx.close();
  return body;
}

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
});

try {
  const teacherCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    permissions: ["microphone"],
  });
  const teacher = await teacherCtx.newPage();
  const audioRequests = [];
  teacher.on("request", (req) => {
    const url = req.url();
    const type = req.resourceType();
    if (/audio|wav|webm|ogg|mp3|media|upload|blob/i.test(url) || type === "media") {
      audioRequests.push({ url, method: req.method(), type });
    }
  });

  await registerVerifyLogin(teacher);
  await createClass(teacher);
  await waitSaved(teacher);

  // Visual pages
  await teacher.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await teacher.screenshot({ path: `${shotDir}/control-dashboard.png`, fullPage: true });
  await teacher.goto(`${base}/da-dk/klasse/bibliotek/`, { waitUntil: "networkidle" });
  await teacher.screenshot({ path: `${shotDir}/control-hub.png`, fullPage: true });
  await teacher.goto(`${base}/da-dk/klasse/tavle/`, { waitUntil: "networkidle" });
  await teacher.screenshot({ path: `${shotDir}/control-tavle.png`, fullPage: true });

  // Name wheel
  await teacher.goto(`${base}/da-dk/klasse/navnehjul/`, { waitUntil: "networkidle" });
  const beforeSpin = await teacher.locator(".edu-stage h2").innerText();
  await teacher.getByRole("button", { name: "Drej" }).click();
  await teacher.waitForTimeout(4500);
  const afterSpin = await teacher.locator(".edu-stage h2").innerText();
  const drawnCount = await teacher.locator(".edu-stage p").first().innerText();
  await teacher.screenshot({ path: `${shotDir}/control-navnehjul.png`, fullPage: true });
  const names = ["Asta", "Bo", "Cille", "Dina", "Emil"];
  rec("navnehjul", names.includes(afterSpin.trim()) && afterSpin.trim() !== "—" ? "passed" : "failed", {
    beforeSpin,
    afterSpin,
    drawnCount,
    screenshot: "docs/screenshots/control-navnehjul.png",
  });

  // Quiz with real student
  await teacher.goto(`${base}/da-dk/klasse/klassequiz/`, { waitUntil: "networkidle" });
  await teacher.getByRole("button", { name: "Spil" }).first().click();
  await teacher.waitForTimeout(1500);
  const quizCode = await roomCode(teacher);
  const quizStudentsBefore = await teacher.locator("body").innerText();
  let quizStudentBody = "";
  if (quizCode) {
    quizStudentBody = await studentJoinAndAct(browser, quizCode, "ElevQuiz", async (page) => {
      const option = page.locator("button.edu-toolcard").first();
      await option.waitFor({ timeout: 10000 });
      await option.click();
      await page.getByText("Dit svar er sendt").or(page.getByText(/sendt/i)).waitFor({ timeout: 8000 }).catch(() => {});
    });
  }
  await teacher.waitForTimeout(2000);
  const quizTeacherAfter = await teacher.locator("body").innerText();
  await teacher.screenshot({ path: `${shotDir}/control-klassequiz.png`, fullPage: true });
  rec("klassequiz", quizCode && /ElevQuiz/.test(quizTeacherAfter) && /Svar:\s*[1-9]/.test(quizTeacherAfter) ? "passed" : "failed", {
    quizCode,
    teacherSawStudent: /ElevQuiz/.test(quizTeacherAfter),
    teacherSawAnswerCount: /Svar:\s*[1-9]/.test(quizTeacherAfter),
    studentsBeforeHasZero: /Elever i rummet \(0\)/.test(quizStudentsBefore),
    studentBodySnippet: quizStudentBody.slice(0, 400),
    teacherSnippet: quizTeacherAfter.slice(0, 800),
    screenshot: "docs/screenshots/control-klassequiz.png",
  });

  // Wall
  await teacher.goto(`${base}/da-dk/klasse/klassevaeg/`, { waitUntil: "networkidle" });
  await teacher.waitForTimeout(1500);
  const wallCode = await roomCode(teacher);
  if (wallCode) {
    await studentJoinAndAct(browser, wallCode, "ElevVaeg", async (page) => {
      await page.getByLabel("Skriv en seddel").fill("Kontrolseddel fra elev");
      await page.getByRole("button", { name: "Send til læreren" }).click();
    });
  }
  await teacher.waitForTimeout(2500);
  const wallTeacher = await teacher.locator("body").innerText();
  await teacher.screenshot({ path: `${shotDir}/control-klassevaeg.png`, fullPage: true });
  rec("klassevaeg", wallCode && /Kontrolseddel fra elev/.test(wallTeacher) && /ElevVaeg/.test(wallTeacher) ? "passed" : "failed", {
    wallCode,
    teacherSawNote: /Kontrolseddel fra elev/.test(wallTeacher),
    teacherSawStudent: /ElevVaeg/.test(wallTeacher),
    teacherSnippet: wallTeacher.slice(0, 900),
    screenshot: "docs/screenshots/control-klassevaeg.png",
  });

  // Poll
  await teacher.goto(`${base}/da-dk/klasse/afstemning/`, { waitUntil: "networkidle" });
  await teacher.getByLabel("Spørgsmål").fill("Hvad skal vi læse?");
  await teacher.getByLabel("Svarmulighed 1").fill("Eventyr");
  await teacher.getByLabel("Svarmulighed 2").fill("Fagtekst");
  await teacher.getByRole("button", { name: "Åbn afstemning" }).click();
  await teacher.waitForTimeout(1500);
  const pollCode = await roomCode(teacher);
  if (pollCode) {
    await studentJoinAndAct(browser, pollCode, "ElevPoll", async (page) => {
      await page.getByRole("button", { name: "Eventyr" }).click();
    });
  }
  await teacher.waitForTimeout(2500);
  const pollTeacher = await teacher.locator("body").innerText();
  await teacher.screenshot({ path: `${shotDir}/control-afstemning.png`, fullPage: true });
  rec("afstemning", pollCode && /Stemmer:\s*1/.test(pollTeacher) && /ElevPoll/.test(pollTeacher) ? "passed" : "failed", {
    pollCode,
    teacherSawVote: /Stemmer:\s*1/.test(pollTeacher),
    teacherSawStudent: /ElevPoll/.test(pollTeacher),
    teacherSnippet: pollTeacher.slice(0, 800),
    screenshot: "docs/screenshots/control-afstemning.png",
  });

  // Word cloud
  await teacher.goto(`${base}/da-dk/klasse/ordsky/`, { waitUntil: "networkidle" });
  await teacher.waitForTimeout(1500);
  const cloudCode = await roomCode(teacher);
  if (cloudCode) {
    await studentJoinAndAct(browser, cloudCode, "ElevSky", async (page) => {
      await page.getByLabel("Skriv ét ord eller en kort sætning").fill("modigt");
      await page.getByRole("button", { name: "Send ord" }).click();
    });
  }
  await teacher.waitForTimeout(2500);
  const cloudTeacher = await teacher.locator("body").innerText();
  await teacher.screenshot({ path: `${shotDir}/control-ordsky.png`, fullPage: true });
  rec("ordsky", cloudCode && /modigt/.test(cloudTeacher) && /ElevSky/.test(cloudTeacher) ? "passed" : "failed", {
    cloudCode,
    teacherSawWord: /modigt/.test(cloudTeacher),
    teacherSawStudent: /ElevSky/.test(cloudTeacher),
    teacherSnippet: cloudTeacher.slice(0, 800),
    screenshot: "docs/screenshots/control-ordsky.png",
  });

  // Exit ticket
  await teacher.goto(`${base}/da-dk/klasse/exitticket/`, { waitUntil: "networkidle" });
  await teacher.waitForTimeout(1500);
  const exitCode = await roomCode(teacher);
  if (exitCode) {
    await studentJoinAndAct(browser, exitCode, "ElevExit", async (page) => {
      await page.locator("textarea").fill("Jeg lærte at tjekke evidens");
      await page.getByRole("button", { name: "Send svar" }).click();
    });
  }
  await teacher.waitForTimeout(2500);
  const exitTeacher = await teacher.locator("body").innerText();
  await teacher.screenshot({ path: `${shotDir}/control-exitticket.png`, fullPage: true });
  rec("exitticket", exitCode && /Jeg lærte at tjekke evidens/.test(exitTeacher) ? "passed" : "failed", {
    exitCode,
    teacherSawAnswer: /Jeg lærte at tjekke evidens/.test(exitTeacher),
    teacherSawStudent: /ElevExit/.test(exitTeacher),
    teacherSnippet: exitTeacher.slice(0, 800),
    screenshot: "docs/screenshots/control-exitticket.png",
  });

  // Numio real tool
  await teacher.goto(`${base}/numio/`, { waitUntil: "networkidle" });
  await teacher.locator("#calcBtn").click();
  await teacher.locator("#calcPanel").waitFor({ timeout: 8000 });
  const calcVisible = await teacher.locator("#calcPanel").isVisible();
  await teacher.locator("#calcExpr").fill("12+8");
  await teacher.locator("#calcExpr").press("Enter");
  await teacher.waitForTimeout(500);
  const calcOut = await teacher.locator("#calcOut").innerText().catch(() => "");
  await teacher.locator('[data-tool="pen"]').click();
  const penPressed = await teacher.locator('[data-tool="pen"]').getAttribute("aria-pressed");
  await teacher.screenshot({ path: `${shotDir}/control-numio.png`, fullPage: true });
  rec("numio", calcVisible && /20/.test(calcOut) ? "passed" : calcVisible ? "partial" : "failed", {
    calcVisible,
    calcOut,
    penPressed,
    screenshot: "docs/screenshots/control-numio.png",
  });

  // Noise meter
  await teacher.goto(`${base}/da-dk/klasse/lydmaaler/`, { waitUntil: "networkidle" });
  const beforeMeasure = await teacher.locator("body").innerText();
  await teacher.getByRole("button", { name: "Start måling" }).click();
  await teacher.waitForTimeout(2000);
  const duringMeasure = await teacher.locator("body").innerText();
  const stopVisible = await teacher.getByRole("button", { name: "Stop måling" }).count();
  const storageAfter = await teacher.evaluate(() => ({
    local: Object.keys(localStorage),
    session: Object.keys(sessionStorage),
    idb: typeof indexedDB !== "undefined",
  }));
  await teacher.screenshot({ path: `${shotDir}/control-lydmaaler.png`, fullPage: true });
  rec("lydmaaler", stopVisible > 0 && !/nægtet|denied|ikke tilladt/i.test(duringMeasure) ? "passed" : "failed", {
    started: stopVisible > 0,
    duringSnippet: duringMeasure.slice(0, 500),
    beforeSnippet: beforeMeasure.slice(0, 200),
    audioRequests,
    storageAfter,
    screenshot: "docs/screenshots/control-lydmaaler.png",
  });

  // Persistence setup
  await teacher.goto(`${base}/da-dk/klasse/grupper/`, { waitUntil: "networkidle" });
  await teacher.getByRole("button", { name: "Bland grupper" }).click();
  await teacher.waitForTimeout(500);
  const groupsBefore = await teacher.locator(".edu-groups").innerText();
  await waitSaved(teacher);

  await teacher.goto(`${base}/da-dk/klasse/tjekliste/`, { waitUntil: "networkidle" });
  await teacher.getByPlaceholder(/punkt|tilføj|skriv/i).or(teacher.locator("form input")).first().fill("Kontrolpunkt huskes");
  await teacher.getByRole("button", { name: "Tilføj" }).click();
  await teacher.getByText("Kontrolpunkt huskes").waitFor({ timeout: 5000 });

  await teacher.goto(`${base}/da-dk/klasse/brainbreak/`, { waitUntil: "networkidle" });
  await teacher.getByRole("button", { name: "Drej" }).click();
  await teacher.waitForTimeout(4000);
  const brainTitle = await teacher.locator(".edu-stage h2").innerText().catch(() => "");
  await teacher.locator("button.edu-star").click();
  const favPressed = await teacher.locator("button.edu-star").getAttribute("aria-pressed");

  await teacher.goto(`${base}/da-dk/klasse/videovisning/`, { waitUntil: "networkidle" });
  await teacher.getByRole("button", { name: "Opsætning" }).click();
  await teacher.getByLabel("Titel").fill("Kontrolfilm 8.K");
  await teacher.getByLabel("YouTube-link").fill("https://www.youtube.com/watch?v=dQw4w9wgGcQ");
  await teacher.getByRole("button", { name: "Vis video" }).click().catch(() => {});
  await teacher.waitForTimeout(500);
  await waitSaved(teacher);

  const storageSnapshot = await teacher.evaluate(() => ({
    classroom: Boolean(localStorage.getItem("eduars.classroom.v1")),
    groups: Object.keys(localStorage).filter((k) => k.startsWith("eduars.groups.")),
    checklist: localStorage.getItem("eduars.checklist"),
    brain: localStorage.getItem("eduars.brain.fav"),
    video: localStorage.getItem("eduars.video"),
  }));

  // Clear storage and login again in a fresh context
  await teacher.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await teacher.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  const logoutBtn = teacher.getByRole("button", { name: "Log ud på denne enhed" });
  if (await logoutBtn.count()) await logoutBtn.click();
  await teacherCtx.close();

  const fresh = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await fresh.newPage();
  await login(page);
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "8.K", exact: true }).waitFor({ timeout: 15000 });
  const classRestored = true;

  await page.goto(`${base}/da-dk/klasse/grupper/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  const groupsAfter = await page.locator(".edu-groups").innerText().catch(() => "");
  await page.screenshot({ path: `${shotDir}/control-persist-grupper.png`, fullPage: true });

  await page.goto(`${base}/da-dk/klasse/tjekliste/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  const checklistAfter = await page.locator("body").innerText();
  await page.screenshot({ path: `${shotDir}/control-persist-tjekliste.png`, fullPage: true });

  await page.goto(`${base}/da-dk/klasse/brainbreak/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Se liste/ }).click();
  const favOnly = page.getByRole("button", { name: /favorit/i });
  const brainAfterList = await page.locator("body").innerText();
  await page.screenshot({ path: `${shotDir}/control-persist-brain.png`, fullPage: true });

  await page.goto(`${base}/da-dk/klasse/videovisning/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Opsætning" }).click();
  const videoTitleAfter = await page.getByLabel("Titel").inputValue().catch(() => "");
  const videoLinkAfter = await page.getByLabel("YouTube-link").inputValue().catch(() => "");
  await page.screenshot({ path: `${shotDir}/control-persist-video.png`, fullPage: true });

  rec("persistens", "observed", {
    classRestored,
    groupsBefore: groupsBefore.slice(0, 400),
    groupsAfter: groupsAfter.slice(0, 400),
    groupsSurvived: groupsAfter.includes("Gruppe") && groupsBefore.length > 0 && groupsAfter.length > 0,
    checklistSurvived: /Kontrolpunkt huskes/.test(checklistAfter),
    brainTitle,
    favPressed,
    brainAfterHasTitle: brainTitle ? brainAfterList.includes(brainTitle) : false,
    videoTitleAfter,
    videoLinkAfter,
    videoSurvived: videoTitleAfter === "Kontrolfilm 8.K",
    storageSnapshot,
    screenshots: [
      "docs/screenshots/control-persist-grupper.png",
      "docs/screenshots/control-persist-tjekliste.png",
      "docs/screenshots/control-persist-brain.png",
      "docs/screenshots/control-persist-video.png",
    ],
  });

  rec("visual", "observed", {
    dashboard: "docs/screenshots/control-dashboard.png",
    hub: "docs/screenshots/control-hub.png",
    tavle: "docs/screenshots/control-tavle.png",
  });

  await fresh.close();
} catch (error) {
  report.error = error instanceof Error ? error.stack : String(error);
} finally {
  await browser.close();
  writeFileSync("docs/control-independent.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}
