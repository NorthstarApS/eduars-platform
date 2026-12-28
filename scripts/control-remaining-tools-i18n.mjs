import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { BRAIN_BREAKS } from "../src/lib/classroom/brainbreaks.ts";
import { PASSAGES } from "../src/lib/classroom/typing.ts";
import { messages } from "../src/lib/classroom/i18n.ts";

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4177";
const shotDir = process.env.EDUARS_SHOTS || "docs/screenshots/kontrol-resterende-vaerktoejer-local";
const accountFile = process.env.EDUARS_ACCOUNT_FILE || ".data/kontrol-sprog-390-accounts.json";
mkdirSync(shotDir, { recursive: true });
mkdirSync(".data", { recursive: true });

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
];

const da = messages("da");
const MARKERS = [
  da.brain.allTypes,
  da.brain.allAges,
  da.brain.known,
  da.brain.seeList,
  da.brain.favOnly,
  da.brain.wheelSample,
  da.brain.empty,
  da.seating.addDesk,
  da.seating.cols,
  da.seating.grid,
  da.seating.assignRules,
  da.seating.unassigned,
  da.seating.failTogether,
  da.seating.failDesks,
  da.books.goal,
  da.books.addBook,
  da.books.empty,
  da.books.needClass,
  da.typing.pick,
  da.typing.startRun,
  da.typing.race,
  da.typing.toDevices,
  da.video.questions,
  da.video.before,
  da.video.privacy,
  da.video.demo,
  da.video.stageHint,
  da.wheel.exclude,
  da.wheel.reset,
  da.wheel.empty,
  da.lesson.prepare,
  da.lesson.startTeach,
  da.lesson.addStep,
  da.lesson.empty,
  da.lesson.reuseHint,
  da.noise.start,
  da.noise.hint,
  da.noise.unavailable,
  da.traffic.hint,
  da.checklist.add,
  da.checklist.empty,
  da.talk.empty,
  da.talk.current,
  da.dice.count,
  da.dice.history,
  da.subjects.danishLead,
  da.subjects.wordClasses,
  da.subjects.tapWord,
  da.subjects.languageLead,
  da.subjects.whatIs,
  da.subjects.historyLead,
  da.subjects.scienceLead,
  da.subjects.geoLead,
  da.subjects.whereIs,
  da.subjects.musicLead,
  da.subjects.writeLead,
  da.week.lead,
  da.week.needLesson,
  da.week.startMonday,
  da.week.ons,
  "Den røde kat løber hurtigt.",
  "Hvilken stavemåde er rigtig?",
  "Vikingetiden tager fart",
  "Broen over åen",
  "Rødgrød med fløde",
  "Tampen brænder",
  "Kongens efterfølger",
  "Helnode",
  "Fjerdedelsnode",
  ...BRAIN_BREAKS.map((item) => item.title),
  ...BRAIN_BREAKS.map((item) => item.body),
  ...PASSAGES.map((item) => item.title),
  ...PASSAGES.map((item) => item.text),
].filter((value, index, all) => value && all.indexOf(value) === index);

const report = { base, remainingDanish: {}, banners: {}, failed: [], checks: {} };

function rec(id, ok, evidence) {
  report.checks[id] = { ok, evidence };
  if (!ok) report.failed.push({ id, evidence });
  console.log(`${ok ? "OK" : "FAIL"} ${id} · ${evidence}`);
}

function foundDanish(text) {
  return MARKERS.filter((marker) => {
    const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^\\p{L}])${escaped}([^\\p{L}]|$)`, "u").test(text);
  });
}

async function login(page) {
  const account = JSON.parse(readFileSync(accountFile, "utf8"));
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  const body = await page.locator("body").innerText();
  if (body.includes(`Logget ind som ${account.email}`)) return account;
  await page.getByRole("button", { name: "Log ind" }).click();
  await page.getByLabel("E-mail").fill(account.email);
  await page.getByLabel("Adgangskode").fill(account.password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  await page.getByText(`Logget ind som ${account.email}`).waitFor({ timeout: 20000 });
  return account;
}

async function ensureStudio(page) {
  const mode = await page.locator("html").getAttribute("data-mode");
  if (mode === "classroom") {
    const studio = page.getByRole("button", { name: /Lærerværksted|Teacher studio|Lehrerstudio|Lärarstudio|Lærerstudio/ });
    if (await studio.count()) await studio.click();
  }
}

async function ensureClass(page) {
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await ensureStudio(page);
  const pill = await page.locator(".edu-class-pill").innerText();
  if (!/Ingen klasse|No class|Keine Klasse|Ingen klass/i.test(pill)) return;
  await page.locator(".edu-class-pill").click();
  await page.getByLabel(/Klassenavn|Class name|Klassenname|Klassnamn|Navn på klassen/).fill(`Sprogvaerktoej-${Date.now()}`);
  await page.locator("textarea").fill("Elev A\nElev B\nElev C");
  await page.getByRole("button", { name: /^(Gem|Save|Speichern|Spara|Lagre)$/ }).click();
  await page.locator(".edu-save-pill").getByText(/Gemt|Saved|Gespeichert|Sparad|Lagret/).waitFor({ timeout: 15000 });
}

async function setLang(page, lang) {
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await ensureStudio(page);
  await page.locator("label.edu-pill select").nth(1).selectOption(lang);
  await page.waitForTimeout(400);
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();

try {
  if (!existsSync(accountFile)) throw new Error("missing-account-file");
  const account = await login(page);
  report.email = account.email;
  await ensureClass(page);
  rec("login-teacher", true, "indlogget lærer");

  for (const lang of ["de", "sv", "nb"]) {
    report.remainingDanish[lang] = {};
    await setLang(page, lang);
    const dash = await page.locator("body").innerText();
    const gap = messages(lang).translationGap;
    const bannerOk = dash.includes(gap);
    report.banners[lang] = bannerOk;
    rec(`banner-${lang}`, bannerOk, bannerOk ? "mangelbanner synligt" : "mangelbanner mangler");

    for (const [name, path] of TOOLS) {
      await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
      await ensureStudio(page);
      if (name === "brainbreak") {
        const listBtn = page.getByRole("button", { name: /liste|list|Liste|lista/i }).first();
        if (await listBtn.count()) await listBtn.click().catch(() => undefined);
      }
      if (name === "pladsplan") {
        const grid = page.getByRole("button", { name: /Gitter|Raster|Rutnät|Rutenett/ });
        if (await grid.count()) await grid.click().catch(() => undefined);
      }
      const text = await page.locator("body").innerText();
      const leftover = foundDanish(text);
      report.remainingDanish[lang][name] = leftover;
      rec(`i18n-${lang}-${name}`, leftover.length === 0, leftover.length ? leftover.slice(0, 12).join(" | ") : "ingen danske brødtekster");
      await page.screenshot({ path: `${shotDir}/${lang}-${name}.png`, fullPage: true });
    }
  }
} catch (error) {
  rec("run", false, String(error));
} finally {
  writeFileSync(`${shotDir}/report.json`, JSON.stringify(report, null, 2));
  await browser.close();
}

if (report.failed.length) process.exitCode = 1;
