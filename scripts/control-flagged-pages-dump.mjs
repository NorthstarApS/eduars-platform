import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const account = JSON.parse(readFileSync(".data/kontrol-sprog-390-staging-accounts.json", "utf8"));
const base = "http://127.0.0.1:4188";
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

async function setLang(lang) {
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  const mode = await page.locator("html").getAttribute("data-mode");
  if (mode === "classroom") {
    const studio = page.getByRole("button", { name: /Lærerværksted|Teacher studio|Lehrerstudio|Lärarstudio|Lærerstudio/ });
    if (await studio.count()) await studio.click();
    await page.waitForTimeout(300);
  }
  await page.locator("select[aria-label]").nth(1).selectOption(lang);
  await page.waitForTimeout(300);
}

const targets = [
  ["de", "/da-dk/konto/", /Organisation|Konto|Schule/],
  ["sv", "/da-dk/klasse/klassequiz/", /rapport|Rapport|quiz|Quiz/i],
  ["nb", "/da-dk/klasse/klassequiz/", /rapport|Rapport|quiz|Quiz/i],
  ["nb", "/da-dk/klasse/klassevaeg/", /minutt|Minutt|følger|konto/i],
  ["nb", "/da-dk/klasse/ordsky/", /minutt|Minutt|følger|konto/i],
  ["nb", "/da-dk/klasse/exitticket/", /minutt|Minutt|følger|konto/i],
  ["nb", "/da-dk/klasse/bibliotek/", /video|Video|Vis /],
];

for (const [lang, path, filter] of targets) {
  await setLang(lang);
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  const lines = (await page.locator("body").innerText()).split("\n").filter((line) => filter.test(line));
  console.log("---", lang, path);
  console.log(lines.join("\n"));
}
await browser.close();
