import { chromium } from "playwright";

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4188";
const email = process.env.EDUARS_C_EMAIL;
const password = process.env.EDUARS_C_PASSWORD;
if (!email || !password) throw new Error("missing-c-login");

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
await page.getByLabel("E-mail").fill(email);
await page.getByLabel("Adgangskode").fill(password);
await page.getByRole("button", { name: "Fortsæt" }).click();
await page.getByText(`Logget ind som ${email}`).waitFor({ timeout: 15000 });
await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "8.A", exact: true }).waitFor({ timeout: 10000 });
const ws = await (await page.request.get(`${base}/api/workspace`)).json();
await page.screenshot({ path: "docs/screenshots/accept-c-after-restart.png", fullPage: true });
const ok = ws.classNames?.includes("8.A") && ws.lessonTitles?.includes("Mandag 8.A") && ws.widgetTypes?.includes("numio");
console.log(JSON.stringify({ ok, classNames: ws.classNames, lessonTitles: ws.lessonTitles, widgetTypes: ws.widgetTypes }, null, 2));
await browser.close();
if (!ok) process.exit(1);
