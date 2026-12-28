import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { messages } from "/Users/torbenschmidt/Developer/eduars-platform/src/lib/classroom/i18n.ts";

const account = JSON.parse(readFileSync("/Users/torbenschmidt/Developer/eduars-platform/.data/kontrol-sprog-390-staging-accounts.json", "utf8"));
const base = "http://127.0.0.1:4188";
const da = messages("da");
function leaves(value, prefix = "") {
  if (typeof value === "string") return [[prefix, value]];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, c]) => leaves(c, prefix ? `${prefix}.${k}` : k));
}
const markers = leaves(da).map(([, t]) => t).filter((t) => t && t.length >= 8);
const pages = [
  "/da-dk/klasse/",
  "/da-dk/klasse/grupper/",
  "/da-dk/klasse/normalsider/",
  "/da-dk/klasse/tavle/",
  "/da-dk/klasse/tidstager/",
  "/da-dk/klasse/klassequiz/",
  "/da-dk/klasse/klassevaeg/",
  "/da-dk/klasse/afstemning/",
  "/da-dk/klasse/ordsky/",
  "/da-dk/klasse/exitticket/",
  "/da-dk/klasse/bibliotek/",
  "/da-dk/konto/",
];
function found(text) {
  return markers.filter((marker) => {
    const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^\\p{L}])${escaped}([^\\p{L}]|$)`, "u").test(text);
  });
}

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
for (const lang of ["de", "sv", "nb"]) {
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  const mode = await page.locator("html").getAttribute("data-mode");
  if (mode === "classroom") {
    const studio = page.getByRole("button", { name: /Lærerværksted|Teacher studio|Lehrerstudio|Lärarstudio|Lærerstudio/ });
    if (await studio.count()) await studio.click();
    await page.waitForTimeout(300);
  }
  await page.locator("select[aria-label]").nth(1).selectOption(lang);
  await page.waitForTimeout(300);
  for (const path of pages) {
    await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
    const text = await page.locator("body").innerText();
    const leftover = found(text);
    console.log(lang, path, leftover.length ? leftover.slice(0, 10).join(" | ") : "ingen");
  }
}
await browser.close();
