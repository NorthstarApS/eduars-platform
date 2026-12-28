import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4177";
const stamp = Date.now();
const password = `Accept-${stamp}-Aa1`;
const email = `visual.${stamp}@example.test`;
mkdirSync("docs/screenshots", { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Opret konto" }).click();
await page.getByLabel("Navn").fill("Visual");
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
await page.getByLabel(/Elever/).fill("Asta\nBo\nCille\nDina\nEmil\nFreja\nGustav\nHanna");
await page.getByRole("button", { name: "Gem" }).click();
await page.getByRole("button", { name: "8.A", exact: true }).waitFor({ timeout: 10000 });

const shots = [
  ["dashboard", "/da-dk/klasse/"],
  ["hub", "/da-dk/klasse/bibliotek/"],
  ["tavle", "/da-dk/klasse/tavle/"],
  ["tidstager", "/da-dk/klasse/tidstager/"],
  ["brainbreak", "/da-dk/klasse/brainbreak/"],
  ["grupper", "/da-dk/klasse/grupper/"],
  ["boghylden", "/da-dk/klasse/boghylden/"],
  ["skriveraes", "/da-dk/klasse/skriveraes/"],
  ["klassequiz", "/da-dk/klasse/klassequiz/"],
  ["normalsider", "/da-dk/klasse/normalsider/"],
];
for (const [name, path] of shots) {
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  if (name === "tavle") {
    await page.getByRole("button", { name: "Vis tavle" }).click();
    await page.getByRole("button", { name: "Lærerværksted" }).waitFor({ timeout: 5000 });
  }
  if (name === "grupper") await page.getByRole("button", { name: "Bland grupper" }).click();
  if (name === "brainbreak") {
    await page.getByRole("button", { name: "Drej" }).click();
    await page.getByRole("button", { name: "Start" }).waitFor({ timeout: 8000 });
  }
  if (name === "boghylden") {
    for (const [title, pages] of [["Den blå bog", "180"], ["Vinden vender", "164"], ["Et lille mysterium", "166"]]) {
      await page.getByRole("button", { name: "Tilføj bog" }).click();
      await page.getByLabel("Titel").fill(title);
      await page.getByLabel("Sider").fill(pages);
      await page.getByRole("button", { name: "Gem" }).click();
    }
  }
  if (name === "normalsider") await page.locator("textarea").fill("Vinden rusker i sivene langs stranden. Maja samler små sten.");
  await page.waitForTimeout(400);
  await page.screenshot({ path: `docs/screenshots/visual-${name}.png` });
  if (name === "tavle" && (await page.getByRole("button", { name: "Lærerværksted" }).count())) {
    await page.getByRole("button", { name: "Lærerværksted" }).click();
  }
}
await browser.close();
console.log("visual shots saved");
