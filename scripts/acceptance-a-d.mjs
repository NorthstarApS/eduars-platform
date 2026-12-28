import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4188";
const stamp = Date.now();
const password = `Accept-${stamp}-Aa1`;
const emailA = `accept.a.${stamp}@example.test`;
const emailB = `accept.b.${stamp}@example.test`;
const shotDir = "docs/screenshots";
mkdirSync(shotDir, { recursive: true });

async function verifyAndLogin(page, email, name) {
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Opret konto" }).click();
  await page.getByLabel("Navn").fill(name);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  await page.getByText("Bekræft e-mailen").waitFor({ timeout: 10000 });
  const preview = await page.request.get(`${base}/api/mail/preview?email=${encodeURIComponent(email)}`);
  const body = await preview.json();
  if (!body.verifyUrl) throw new Error("missing-verify-url");
  await page.goto(body.verifyUrl, { waitUntil: "networkidle" });
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Log ind" }).click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  await page.getByText(`Logget ind som ${email}`).waitFor({ timeout: 10000 });
}

async function createClass(page, name) {
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Min klasse|8\.A|Ny klasse|Klasse/ }).first().click();
  await page.getByLabel("Klassenavn").fill(name);
  await page.getByLabel(/Elever/).fill("Asta\nBo\nCille");
  await page.getByRole("button", { name: "Gem" }).click();
  await page.getByRole("button", { name }).waitFor({ timeout: 10000 });
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const report = { base, browser: "Google Chrome via Playwright", contexts: [] };

try {
  const ctx1 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page1 = await ctx1.newPage();
  await verifyAndLogin(page1, emailA, "Accept A");
  await createClass(page1, "8.A");
  await page1.goto(`${base}/da-dk/klasse/tavle/`, { waitUntil: "networkidle" });
  await page1.getByRole("button", { name: "Tidstager" }).last().click();
  await page1.getByRole("button", { name: "Numio" }).last().click();
  await page1.getByRole("button", { name: "Dagsplan" }).click();
  await page1.getByText("Gemt", { exact: true }).waitFor({ timeout: 10000 });
  await page1.screenshot({ path: `${shotDir}/accept-a-board.png`, fullPage: true });
  await page1.goto(`${base}/da-dk/klasse/lektionsflow/`, { waitUntil: "networkidle" });
  await page1.getByRole("button", { name: "Ny lektion" }).click();
  await page1.locator("input").nth(0).fill("Mandag 8.A");
  await page1.getByLabel("Tilføj trin").selectOption("tidstager");
  await page1.getByLabel("Tilføj trin").selectOption("numio");
  await page1.getByText("Gemt", { exact: true }).waitFor({ timeout: 10000 });
  await page1.screenshot({ path: `${shotDir}/accept-a-lesson.png`, fullPage: true });
  await ctx1.close();
  report.contexts.push("context-1-closed");

  const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page2 = await ctx2.newPage();
  await page2.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page2.getByLabel("E-mail").fill(emailA);
  await page2.getByLabel("Adgangskode").fill(password);
  await page2.getByRole("button", { name: "Fortsæt" }).click();
  await page2.getByText(`Logget ind som ${emailA}`).waitFor({ timeout: 10000 });
  await page2.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await page2.getByText("8.A").waitFor({ timeout: 10000 });
  await page2.getByText("Mandag 8.A").waitFor({ timeout: 10000 });
  await page2.screenshot({ path: `${shotDir}/accept-a-fresh-context.png`, fullPage: true });
  report.A = "passed";

  await page2.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page2.reload({ waitUntil: "networkidle" });
  await page2.getByText("8.A").waitFor({ timeout: 10000 });
  await page2.goto(`${base}/da-dk/klasse/lektionsflow/`, { waitUntil: "networkidle" });
  await page2.getByText("Mandag 8.A").waitFor({ timeout: 10000 });
  await page2.screenshot({ path: `${shotDir}/accept-b-storage-cleared.png`, fullPage: true });
  report.B = "passed";
  report.contexts.push("context-2-fresh-chrome-profile");

  const ctxB = await browser.newContext();
  const pageB = await ctxB.newPage();
  await verifyAndLogin(pageB, emailB, "Accept B");
  await createClass(pageB, "9.B");
  const wsA = await page2.request.get(`${base}/api/workspace`);
  const wsB = await pageB.request.get(`${base}/api/workspace`);
  const a = await wsA.json();
  const b = await wsB.json();
  report.D = a.classNames?.includes("8.A") && !a.classNames?.includes("9.B") && b.classNames?.includes("9.B") && !b.classNames?.includes("8.A") ? "passed" : "failed";
  report.isolation = { a: a.classNames, b: b.classNames };
  await ctx2.close();
  await ctxB.close();
} catch (err) {
  report.error = String(err);
  report.A = report.A || "failed";
  try {
    const pages = browser.contexts().flatMap((ctx) => ctx.pages());
    if (pages[0]) await pages[0].screenshot({ path: `${shotDir}/accept-a-failed.png`, fullPage: true });
  } catch {
    /* screenshot is best-effort */
  }
} finally {
  await browser.close();
}

console.log(JSON.stringify(report, null, 2));
if (report.A !== "passed" || report.B !== "passed" || report.D !== "passed") process.exit(1);
