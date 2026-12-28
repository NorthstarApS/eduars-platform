import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4177";
const accountFile = process.env.EDUARS_ACCOUNT_FILE || ".data/kontrol-sprog-390-accounts.json";
const account = JSON.parse(readFileSync(accountFile, "utf8"));
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
if (!(await page.locator("body").innerText()).includes(account.email)) {
  await page.getByRole("button", { name: "Log ind" }).click();
  await page.getByLabel("E-mail").fill(account.email);
  await page.getByLabel("Adgangskode").fill(account.password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  await page.waitForTimeout(1200);
}
const danish = [
  "Fortsæt til klassen",
  "Eksportér mine data",
  "Log ud på denne enhed",
  "Log ud på alle enheder",
  "Slet konto",
  "Opret organisation",
  "Lærer og forælder kan arbejde uden skole.",
];
let failed = false;
for (const lang of ["de", "sv", "nb"]) {
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await page.locator("label.edu-pill select").nth(1).selectOption(lang);
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  const text = await page.locator("body").innerText();
  const leftover = danish.filter((s) => text.includes(s));
  console.log(lang, leftover.length ? leftover.join(" | ") : "ingen danske kontolinjer");
  if (leftover.length) failed = true;
}
await browser.close();
if (failed) process.exitCode = 1;
