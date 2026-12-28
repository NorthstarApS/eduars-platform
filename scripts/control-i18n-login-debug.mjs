import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const account = JSON.parse(readFileSync(".data/kontrol-sprog-390-accounts.json", "utf8"));
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto("http://127.0.0.1:4181/da-dk/konto/", { waitUntil: "networkidle" });
console.log("BEFORE", (await page.locator("body").innerText()).slice(0, 800));
const loginBtn = page.getByRole("button", { name: "Log ind" });
if (await loginBtn.count()) {
  await loginBtn.click();
  await page.getByLabel("E-mail").fill(account.email);
  await page.getByLabel("Adgangskode").fill(account.password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  await page.waitForTimeout(2500);
}
console.log("AFTER", (await page.locator("body").innerText()).slice(0, 1200));
await browser.close();
