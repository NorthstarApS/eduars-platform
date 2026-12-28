import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const account = JSON.parse(readFileSync(".data/kontrol-sprog-390-staging-accounts.json", "utf8"));
const base = process.env.EDUARS_BASE || "http://127.0.0.1:4188";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
const body = await page.locator("body").innerText();
if (!body.includes(account.email)) {
  await page.getByRole("button", { name: "Log ind" }).click();
  await page.getByLabel("E-mail").fill(account.email);
  await page.getByLabel("Adgangskode").fill(account.password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  await page.waitForTimeout(1500);
}
for (const lang of ["sv", "nb"]) {
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await page.locator("label.edu-pill select").nth(1).selectOption(lang);
  await page.goto(`${base}/da-dk/klasse/klassequiz/`, { waitUntil: "networkidle" });
  const text = await page.locator("body").innerText();
  const lines = text.split("\n").filter((line) => /rapport|Rapport/i.test(line));
  console.log(lang, lines.join(" || "));
}
await browser.close();
