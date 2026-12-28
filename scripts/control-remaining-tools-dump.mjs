import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { messages } from "../src/lib/classroom/i18n.ts";
import { BRAIN_BREAKS } from "../src/lib/classroom/brainbreaks.ts";
import { PASSAGES } from "../src/lib/classroom/typing.ts";

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4188";
const accountFile = process.env.EDUARS_ACCOUNT_FILE || ".data/kontrol-sprog-390-staging-accounts.json";
const outDir = process.env.EDUARS_DUMP || "docs/screenshots/kontrol-resterende-vaerktoejer-staging/dumps";
mkdirSync(outDir, { recursive: true });

const TOOLS = [
  ["brainbreak", "/da-dk/klasse/brainbreak/"],
  ["pladsplan", "/da-dk/klasse/pladsplan/"],
  ["boghylden", "/da-dk/klasse/boghylden/"],
  ["skriveraes", "/da-dk/klasse/skriveraes/"],
  ["videovisning", "/da-dk/klasse/videovisning/"],
  ["navnehjul", "/da-dk/klasse/navnehjul/"],
  ["lektionsflow", "/da-dk/klasse/lektionsflow/"],
  ["lydmaaler", "/da-dk/klasse/lydmaaler/"],
  ["trafiklys", "/da-dk/klasse/trafiklys/"],
  ["tjekliste", "/da-dk/klasse/tjekliste/"],
  ["taleliste", "/da-dk/klasse/taleliste/"],
  ["terninger", "/da-dk/klasse/terninger/"],
  ["dansk", "/da-dk/klasse/dansk/"],
  ["sprog", "/da-dk/klasse/sprog/"],
  ["historie", "/da-dk/klasse/historie/"],
  ["naturfag", "/da-dk/klasse/naturfag/"],
  ["geografi", "/da-dk/klasse/geografi/"],
  ["musik", "/da-dk/klasse/musik/"],
  ["skrivevaerksted", "/da-dk/klasse/skrivevaerksted/"],
  ["ugeplan", "/da-dk/klasse/ugeplan/"],
  ["konto", "/da-dk/konto/"],
  ["dashboard", "/da-dk/klasse/"],
];

const da = messages("da");
function leaves(value, prefix = "") {
  if (typeof value === "string") return [[prefix, value]];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, c]) => leaves(c, prefix ? `${prefix}.${k}` : k));
}
const markers = [
  ...leaves(da).map(([, t]) => t),
  ...BRAIN_BREAKS.flatMap((item) => [item.title, item.body]),
  ...PASSAGES.flatMap((item) => [item.title, item.text]),
].filter((t, i, all) => t && t.length >= 8 && all.indexOf(t) === i);

function found(text) {
  return markers.filter((marker) => {
    const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^\\p{L}])${escaped}([^\\p{L}]|$)`, "u").test(text);
  });
}

async function login(page) {
  const account = JSON.parse(readFileSync(accountFile, "utf8"));
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  const body = await page.locator("body").innerText();
  if (body.includes(account.email)) return account;
  await page.getByRole("button", { name: "Log ind" }).click();
  await page.getByLabel("E-mail").fill(account.email);
  await page.getByLabel("Adgangskode").fill(account.password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  await page.getByText(account.email).waitFor({ timeout: 20000 });
  return account;
}

async function ensureStudio(page) {
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  const mode = await page.locator("html").getAttribute("data-mode");
  if (mode === "classroom") {
    const studio = page.getByRole("button", { name: /Lærerværksted|Teacher studio|Lehrerstudio|Lärarstudio|Lærerstudio/ });
    if (await studio.count()) await studio.click();
    await page.waitForTimeout(300);
  }
}

async function setLang(page, lang) {
  await ensureStudio(page);
  await page.locator("select[aria-label]").nth(1).selectOption(lang);
  await page.waitForTimeout(400);
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const report = { base, leftover: {}, banners: {}, build: "" };

try {
  await login(page);
  const html = await page.content();
  report.build = (html.match(/\/assets\/index-[^"]+\.js/) || [""])[0];
  for (const lang of ["de", "sv", "nb"]) {
    report.leftover[lang] = {};
    await setLang(page, lang);
    const dash = await page.locator("body").innerText();
    report.banners[lang] = dash.includes(messages(lang).translationGap);
    for (const [name, path] of TOOLS) {
      await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
      if (name === "brainbreak") {
        const listBtn = page.getByRole("button", { name: /liste|list|Liste|lista/i }).first();
        if (await listBtn.count()) await listBtn.click().catch(() => undefined);
      }
      const text = await page.locator("body").innerText();
      writeFileSync(`${outDir}/${lang}-${name}.txt`, text);
      const leftover = found(text);
      report.leftover[lang][name] = leftover;
      console.log(lang, name, leftover.length ? leftover.slice(0, 12).join(" | ") : "ingen");
    }
  }
} finally {
  writeFileSync(`${outDir}/report.json`, JSON.stringify(report, null, 2));
  await browser.close();
}
console.log("BUILD", report.build);
console.log("BANNERS", JSON.stringify(report.banners));
