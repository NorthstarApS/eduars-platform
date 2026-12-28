import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4177";
const stamp = Date.now();
const password = `Lang-${stamp}-Aa1`;
const email = `lang.laerer.${stamp}@example.test`;
const shotDir = process.env.EDUARS_SHOTS || "docs/screenshots/kontrol-sprog-390";
mkdirSync(shotDir, { recursive: true });
mkdirSync(".data", { recursive: true });
writeFileSync(
  ".data/kontrol-sprog-390-accounts.json",
  JSON.stringify({ stamp, email, note: "password kept only in this local gitignored file", password }, null, 2),
);

const report = { base, stamp, email, checks: {}, remainingDanish: {}, failed: [] };

function rec(id, ok, evidence) {
  report.checks[id] = { ok, evidence };
  if (!ok) report.failed.push({ id, evidence });
  console.log(`${ok ? "OK" : "FAIL"} ${id} · ${evidence}`);
}

async function shot(page, name) {
  const path = `${shotDir}/${name}.png`;
  await page.screenshot({ path, fullPage: true });
  return path;
}

const DANISH_MARKERS = [
  "Elever i dag",
  "Bland grupper",
  "Din tekst",
  "Uden titel",
  "Nyt dokument",
  "Valgt normalsideregel",
  "Ny tavle",
  "Playful · indskoling",
  "Studio · mellemtrin",
  "Focus · udskoling",
  "Nedtælling",
  "Tidstager",
  "Mine quizzer",
  "Deltag i klassen",
  "Kaldenavn",
  "Start eller fortsæt lektion",
  "Åbn værktøjsbiblioteket",
  "Mit undervisningsrum",
  "Gemt her",
  "Vis tavle",
];

async function registerVerifyLogin(page) {
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Opret konto" }).click();
  await page.getByLabel("Navn").fill("Sprog Lærer");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  await page.getByText("Bekræft e-mailen").waitFor({ timeout: 15000 });
  const preview = await page.request.get(`${base}/api/mail/preview?email=${encodeURIComponent(email)}`);
  const body = await preview.json();
  if (!body.verifyUrl) throw new Error("missing-verify-url");
  await page.goto(body.verifyUrl, { waitUntil: "networkidle" });
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Log ind" }).click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  await page.getByText(`Logget ind som ${email}`).waitFor({ timeout: 15000 });
}

async function createClass(page, name, students) {
  await page.locator(".edu-class-pill").click();
  await page.getByLabel("Klassenavn").fill(name);
  await page.locator("textarea").fill(students.join("\n"));
  await page.getByRole("button", { name: "Gem" }).click();
  await page.locator(".edu-class-pill").getByText(name).waitFor({ timeout: 8000 });
}

function foundDanish(text) {
  return DANISH_MARKERS.filter((marker) => {
    const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^\\p{L}])${escaped}([^\\p{L}]|$)`, "u").test(text);
  });
}

async function setLang(page, lang) {
  await page.locator("label.edu-pill select").nth(1).selectOption(lang);
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();

try {
  await registerVerifyLogin(page);
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  const emptyText = await page.locator("body").innerText();
  rec(
    "empty-account",
    emptyText.includes("Ingen klasse") && !emptyText.includes("Godmorgen") && !emptyText.includes("Min klasse"),
    "tom konto bevaret",
  );
  await createClass(page, `Sprog-${stamp}`, ["Elev A", "Elev B", "Elev C"]);
  await page.locator(".edu-save-pill").getByText("Gemt").waitFor({ timeout: 15000 });

  await page.goto(`${base}/da-dk/klasse/normalsider/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Nyt dokument" }).click();
  await page.locator("textarea").fill("Kontroltekst til normalsider med mellemrum.");
  const pagesDa = await page.locator("body").innerText();
  rec("normalsider-2400", pagesDa.includes("2.400") && pagesDa.includes("blandes ikke"), "2400-regel synlig");

  const surfaces = [
    ["dash", "/da-dk/klasse/"],
    ["grupper", "/da-dk/klasse/grupper/"],
    ["normalsider", "/da-dk/klasse/normalsider/"],
    ["tavle", "/da-dk/klasse/tavle/"],
    ["tidstager", "/da-dk/klasse/tidstager/"],
    ["quiz", "/da-dk/klasse/klassequiz/"],
  ];

  for (const lang of ["de", "sv", "nb"]) {
    report.remainingDanish[lang] = {};
    await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
    await setLang(page, lang);
    await page.waitForTimeout(400);
    for (const [name, path] of surfaces) {
      await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
      const text = await page.locator("body").innerText();
      const leftover = foundDanish(text);
      report.remainingDanish[lang][name] = leftover;
      rec(`i18n-${lang}-${name}`, leftover.length === 0, leftover.length ? leftover.join(", ") : "ingen kontrolfundne danske markører");
      await shot(page, `05-${lang}-${name}`);
    }
    const themeText = await page.locator("label.edu-pill select").first().innerText();
    rec(
      `i18n-${lang}-tema`,
      !themeText.includes("indskoling") && !themeText.includes("mellemtrin") && !themeText.includes("udskoling"),
      themeText.replace(/\s+/g, " ").trim(),
    );
  }

  await page.goto(`${base}/deltag/TESTKODE/?lang=de`, { waitUntil: "networkidle" });
  const joinDe = await page.locator("body").innerText();
  rec(
    "i18n-de-join",
    joinDe.includes("Der Klasse beitreten") && !joinDe.includes("Deltag i klassen"),
    joinDe.slice(0, 160).replace(/\s+/g, " "),
  );
  await shot(page, "05-de-join");
  await page.goto(`${base}/deltag/TESTKODE/?lang=sv`, { waitUntil: "networkidle" });
  const joinSv = await page.locator("body").innerText();
  rec("i18n-sv-join", joinSv.includes("Gå med i klassen") && !joinSv.includes("Deltag i klassen"), joinSv.slice(0, 160).replace(/\s+/g, " "));
  await page.goto(`${base}/deltag/TESTKODE/?lang=nb`, { waitUntil: "networkidle" });
  const joinNb = await page.locator("body").innerText();
  rec("i18n-nb-join", joinNb.includes("Bli med i klassen") && !joinNb.includes("Deltag i klassen"), joinNb.slice(0, 160).replace(/\s+/g, " "));

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await setLang(page, "da");
  const metrics = await page.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { text: (el.textContent || "").trim(), x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, visible: r.width > 0 && r.height > 0 };
    };
    const buttons = [...document.querySelectorAll(".edu-welcome .edu-btn, .edu-hub-head .edu-btn")].map((el) => {
      const r = el.getBoundingClientRect();
      return { text: (el.textContent || "").trim(), x: r.x, right: r.right, w: r.width, clipped: r.right > window.innerWidth + 1 || r.x < -1 };
    });
    return {
      vw: window.innerWidth,
      classPill: box(".edu-class-pill"),
      theme: box("label.edu-pill"),
      email: box(".edu-account-pill"),
      buttons,
    };
  });
  const emailOk = metrics.email && metrics.email.visible && metrics.email.right <= metrics.vw + 1 && metrics.email.text.includes("@");
  const classOk = metrics.classPill && metrics.classPill.visible && metrics.classPill.right <= metrics.vw + 1;
  const themeOk = metrics.theme && metrics.theme.visible && metrics.theme.right <= metrics.vw + 1;
  const buttonsOk = metrics.buttons.length >= 2 && metrics.buttons.every((btn) => !btn.clipped && btn.right <= metrics.vw + 1);
  rec("mobile-390-class-theme", Boolean(classOk && themeOk), JSON.stringify({ class: metrics.classPill, theme: metrics.theme }));
  rec("mobile-390-email", Boolean(emailOk), JSON.stringify(metrics.email));
  rec("mobile-390-actions", Boolean(buttonsOk), JSON.stringify(metrics.buttons));
  await shot(page, "04-mobil-390-header");
  await shot(page, "04-mobil-390-dash");
} catch (error) {
  rec("script", false, error instanceof Error ? error.message : String(error));
  await shot(page, "99-fejl").catch(() => {});
} finally {
  writeFileSync(`${shotDir}/report.json`, JSON.stringify(report, null, 2));
  await browser.close();
  if (report.failed.length) process.exitCode = 1;
}
