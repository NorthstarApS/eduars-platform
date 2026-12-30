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
const email = `smoke.hui.${stamp}@example.test`;

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Opret konto" }).click();
await page.getByLabel("Navn").fill("Smoke H");
await page.getByLabel("E-mail").fill(email);
await page.getByLabel("Adgangskode").fill(password);
await page.getByRole("button", { name: "Fortsæt" }).click();
await page.getByText("Bekræft e-mailen").waitFor({ timeout: 10000 });
const preview = await page.request.get(`${base}/api/mail/preview?email=${encodeURIComponent(email)}`);
const mail = await preview.json();
await page.goto(mail.verifyUrl, { waitUntil: "networkidle" });
await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Log ind" }).click();
await page.getByLabel("E-mail").fill(email);
await page.getByLabel("Adgangskode").fill(password);
await page.getByRole("button", { name: "Fortsæt" }).click();
await page.getByText(`Logget ind som ${email}`).waitFor({ timeout: 10000 });
await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Min klasse" }).click();
await page.getByLabel("Klassenavn").fill("8.A");
await page.getByLabel(/Elever/).fill("Asta\nBo\nCille\nDina\nEmil");
await page.getByRole("button", { name: "Gem" }).click();
await page.goto(`${base}/da-dk/klasse/lektionsflow/`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Ny lektion" }).click();
await page.locator("aside input").first().fill("UI time");
await page.getByLabel("Tilføj trin").selectOption("klassequiz");
await page.getByRole("button", { name: "Start undervisning" }).click();
await page.locator(".edu-join-code").waitFor({ timeout: 15000 });
const code = (await page.locator(".edu-join-code").innerText()).trim();
await page.getByRole("button", { name: "Simulér tre elever i denne browser" }).click();
await page.getByRole("button", { name: "Tilslut 35 elever" }).click();
await page.getByText("35 simulerede elever er tilsluttet.").waitFor({ timeout: 15000 });
await page.waitForTimeout(2500);
const chips = await page.locator(".edu-lesson-live-room .edu-chip").allInnerTexts();
const http = await (await page.request.get(`${base}/api/live/poll?code=${encodeURIComponent(code)}`, { headers: await teacherHeaders(page, code) })).json();
console.log(JSON.stringify({ code, chips: chips.length, firstChips: chips.slice(0, 5), httpStudents: http.room?.students?.length ?? 0, roomText: await page.locator(".edu-lesson-live-room").innerText() }, null, 2));
await page.screenshot({ path: "docs/screenshots/smoke-h-ui.png", fullPage: true });
await browser.close();
