import { chromium } from "playwright";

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

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4177";
const stamp = Date.now();
const password = `Accept-${stamp}-Aa1`;
const email = `smoke.h.${stamp}@example.test`;

async function registerVerifyLogin(page) {
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Opret konto" }).click();
  await page.getByLabel("Navn").fill("Smoke H");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  await page.getByText("Bekræft e-mailen").waitFor({ timeout: 10000 });
  const preview = await page.request.get(`${base}/api/mail/preview?email=${encodeURIComponent(email)}`);
  const body = await preview.json();
  await page.goto(body.verifyUrl, { waitUntil: "networkidle" });
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Log ind" }).click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  await page.getByText(`Logget ind som ${email}`).waitFor({ timeout: 10000 });
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
try {
  await registerVerifyLogin(page);
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Min klasse" }).click();
  await page.getByLabel("Klassenavn").fill("8.A");
  await page.getByLabel(/Elever/).fill("Asta\nBo\nCille\nDina\nEmil");
  await page.getByRole("button", { name: "Gem" }).click();
  await page.getByRole("button", { name: "8.A", exact: true }).waitFor({ timeout: 10000 });
  await page.goto(`${base}/da-dk/klasse/lektionsflow/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Ny lektion" }).click();
  await page.locator("aside input").first().fill("8.A sammenhængende time");
  await page.getByLabel("Tilføj trin").selectOption("klassequiz");
  await page.getByLabel("Tilføj trin").selectOption("exitticket");
  await page.getByRole("button", { name: "Start undervisning" }).click();
  await page.locator(".edu-lesson-bar").waitFor({ timeout: 10000 });
  await page.locator(".edu-join-code").waitFor({ timeout: 15000 });
  const code = (await page.locator(".edu-join-code").innerText()).trim();
  await page.getByRole("button", { name: "Simulér tre elever i denne browser" }).click();
  await page.getByRole("button", { name: "Tilslut 35 elever" }).click();
  await page.getByText("35 simulerede elever er tilsluttet.").waitFor({ timeout: 20000 });
  await page.locator(".edu-quiz-stage, .edu-live-play").first().waitFor({ timeout: 15000 });
  await page.getByRole("button", { name: "Lad 35 elever svare" }).click();
  await page.getByText(/elever har svaret på quiz/).waitFor({ timeout: 20000 });
  const quizText = await page.getByText(/elever har svaret på quiz/).innerText();
  await page.locator(".edu-sim-overlay").getByRole("button", { name: "×" }).click();
  await page.locator(".edu-lesson-bar").getByRole("button", { name: "Videre" }).click();
  await page.getByText("Exit ticket").first().waitFor({ timeout: 10000 });
  await page.getByRole("button", { name: "Simulér tre elever i denne browser" }).click();
  await page.getByRole("button", { name: "Lad 35 elever svare" }).click();
  await page.getByText(/elever har svaret på exit/).waitFor({ timeout: 20000 });
  const exitText = await page.getByText(/elever har svaret på exit/).innerText();
  await page.getByRole("button", { name: "Afbryd første elev" }).click();
  await page.getByText(/er afbrudt/).waitFor({ timeout: 10000 });
  await page.getByRole("button", { name: "Genforbind første elev" }).click();
  await page.getByText(/forbundet igen/).waitFor({ timeout: 10000 });
  const poll = await page.request.get(`${base}/api/live/poll?code=${encodeURIComponent(code)}`, { headers: await teacherHeaders(page, code) });
  const pollBody = await poll.json();
  const students = pollBody.room?.students ?? [];
  console.log(
    JSON.stringify(
      {
        code,
        kind: pollBody.room?.kind,
        students: students.length,
        connected: students.filter((s) => s.connected !== false).length,
        quizText,
        exitText,
        answers: (pollBody.room?.events ?? []).filter((e) => e.type === "answer").length,
        exits: (pollBody.room?.events ?? []).filter((e) => e.type === "exit").length,
        bar: await page.locator(".edu-lesson-bar").innerText(),
        room: await page.locator(".edu-lesson-live-room").innerText(),
      },
      null,
      2,
    ),
  );
  await page.screenshot({ path: "docs/screenshots/smoke-h.png", fullPage: true });
} catch (err) {
  console.error(String(err));
  await page.screenshot({ path: "docs/screenshots/smoke-h-failed.png", fullPage: true });
  console.log(await page.locator("body").innerText());
  process.exitCode = 1;
} finally {
  await browser.close();
}
