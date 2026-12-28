import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const account = JSON.parse(readFileSync(".data/kontrol-sprog-390-staging-accounts.json", "utf8"));
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto("http://127.0.0.1:4188/da-dk/konto/", { waitUntil: "networkidle" });
if (!(await page.locator("body").innerText()).includes(account.email)) {
  await page.getByRole("button", { name: "Log ind" }).click();
  await page.getByLabel("E-mail").fill(account.email);
  await page.getByLabel("Adgangskode").fill(account.password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  await page.waitForTimeout(1200);
}
await page.goto("http://127.0.0.1:4188/da-dk/klasse/", { waitUntil: "networkidle" });
await page.locator("label.edu-pill select").nth(1).selectOption("de");
await page.goto("http://127.0.0.1:4188/da-dk/konto/", { waitUntil: "networkidle" });
await page.waitForTimeout(600);
console.log(await page.locator("body").innerText());
await browser.close();
