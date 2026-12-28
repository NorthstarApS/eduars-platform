import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4177";
const stamp = Date.now();
const password = `Find-${stamp}-Aa1`;
const email = `fund.laerer.${stamp}@example.test`;
const shotDir = process.env.EDUARS_SHOTS || "docs/screenshots/kontrol-aabne-fund";
mkdirSync(shotDir, { recursive: true });
mkdirSync(".data", { recursive: true });
writeFileSync(
  ".data/kontrol-aabne-fund-accounts.json",
  JSON.stringify({ stamp, email, note: "password kept only in this local gitignored file", password }, null, 2),
);

const report = { base, stamp, email, checks: {}, failed: [] };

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

async function registerVerifyLogin(page) {
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Opret konto" }).click();
  await page.getByLabel("Navn").fill("Fund Lærer");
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

async function login(page) {
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  if (await page.getByText(`Logget ind som ${email}`).count()) return;
  await page.getByRole("button", { name: "Log ind" }).click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  await page.getByText(`Logget ind som ${email}`).waitFor({ timeout: 15000 });
}

async function logout(page) {
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Log ud på denne enhed" }).click();
  await page.getByRole("button", { name: "Log ind" }).waitFor({ timeout: 10000 });
}

async function createClass(page, name, students) {
  await page.locator(".edu-class-pill").click();
  await page.getByLabel("Klassenavn").fill(name);
  await page.locator("textarea").fill(students.join("\n"));
  await page.getByRole("button", { name: "Gem" }).click();
  await page.locator(".edu-class-pill").getByText(name).waitFor({ timeout: 8000 });
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();

try {
  await registerVerifyLogin(page);
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Mit undervisningsrum" }).waitFor({ timeout: 15000 });
  const emptyText = await page.locator("body").innerText();
  rec(
    "empty-account",
    !emptyText.includes("Min klasse") &&
      !emptyText.includes("Godmorgen") &&
      emptyText.includes("Ingen klasse") &&
      emptyText.includes("Ingen tavler endnu"),
    emptyText.includes("Godmorgen") ? "starttavle Godmorgen vises stadig" : "tom konto uden Min klasse og uden Godmorgen",
  );
  await shot(page, "02-tom-konto-dash");
  await page.goto(`${base}/da-dk/klasse/tavle/`, { waitUntil: "networkidle" });
  const boardText = await page.locator("body").innerText();
  rec(
    "empty-board",
    boardText.includes("Ingen tavle endnu") && !boardText.includes("Godmorgen, klassen"),
    boardText.includes("Ingen tavle endnu") ? "ærlig tom tavle" : boardText.slice(0, 180),
  );
  await shot(page, "02-tom-konto-tavle");

  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await createClass(page, "Konto-klasse", ["Elev A", "Elev B"]);
  await page.locator(".edu-save-pill").getByText("Gemt").waitFor({ timeout: 15000 });
  await logout(page);

  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await createClass(page, "Gæsteklasse", ["Gæst 1", "Gæst 2"]);
  await shot(page, "01-gaest-foer-login");
  await login(page);
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  const dialog = page.getByRole("dialog", { name: "Gæstens klasse er ikke gemt på kontoen" });
  await dialog.waitFor({ timeout: 15000 });
  const pendingStatus = await page.locator(".edu-save-pill").innerText();
  const dialogText = await dialog.innerText();
  rec(
    "guest-warning",
    dialogText.includes("Gæsteklasse") && !pendingStatus.includes("Gemt") && pendingStatus.includes("Ikke gemt"),
    `status=${pendingStatus}; dialog nævner gæsteklasse=${dialogText.includes("Gæsteklasse")}`,
  );
  await shot(page, "01-gaest-login-advarsel");
  await page.getByRole("button", { name: "Gem gæstens klasse på kontoen" }).click();
  await page.locator(".edu-class-pill").waitFor({ timeout: 10000 });
  await page.locator(".edu-save-pill").getByText("Gemt").waitFor({ timeout: 15000 });
  await page.locator(".edu-class-pill").click();
  const classOptions = await page.locator("select").first().innerText().catch(() => "");
  const afterMerge = await page.locator("body").innerText();
  rec(
    "guest-merge",
    afterMerge.includes("Gæsteklasse") && afterMerge.includes("Konto-klasse"),
    `efter merge: ${(await page.locator(".edu-class-pill").innerText()).trim()}; begge klasser=${afterMerge.includes("Gæsteklasse") && afterMerge.includes("Konto-klasse")}`,
  );
  await page.getByRole("button", { name: "Annuller" }).click();
  await shot(page, "01-gaest-efter-merge");

  await page.goto(`${base}/da-dk/klasse/normalsider/`, { waitUntil: "networkidle" });
  const pagesText = await page.locator("body").innerText();
  const ruleOptions = await page.locator(".edu-rule select").innerText();
  rec(
    "normalsider-ui",
    pagesText.includes("2.400") && ruleOptions.includes("1.300") && pagesText.includes("blandes ikke"),
    "UI viser 2400 som standard og 1300 som valgbar regel",
  );
  await shot(page, "03-normalsider-regler");
  await page.locator(".edu-rule select").selectOption("legacy-1300-letters");
  await page.getByText("Gammel regel: 1 ns = 1.300 bogstaver").first().waitFor({ timeout: 8000 });
  const legacyText = await page.locator(".edu-rule").innerText();
  rec(
    "normalsider-1300",
    legacyText.includes("1.300 bogstaver") && legacyText.includes("blandes ikke"),
    "valgt 1300-regel vises som den aktive regel",
  );
  await shot(page, "03-normalsider-1300");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  const classVisible = await page.locator(".edu-class-pill").isVisible();
  const themeVisible = await page.locator("label.edu-pill select").first().isVisible();
  rec("mobile-390", classVisible && themeVisible, `klasse=${classVisible} tema=${themeVisible}`);
  await shot(page, "04-mobil-390-header");
  await page.setViewportSize({ width: 1280, height: 900 });

  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await page.locator("label.edu-pill select").nth(1).selectOption("de");
  await page.getByText("Die Übersetzung ist nicht fertig").waitFor({ timeout: 8000 });
  const deText = await page.locator("body").innerText();
  rec(
    "i18n-de",
    deText.includes("Mein Raum") &&
      deText.includes("Mein Unterrichtsraum") &&
      deText.includes("Gespeichert") &&
      deText.includes("Die Übersetzung ist nicht fertig") &&
      !deText.includes("Mit undervisningsrum"),
    "tysk dashboard, navigation og gem-status; banner siger oversættelsen ikke er færdig",
  );
  await shot(page, "05-i18n-de-dash");
  await page.locator("label.edu-pill select").nth(1).selectOption("sv");
  await page.getByText("Översättningen är inte klar").waitFor({ timeout: 8000 });
  const svText = await page.locator("body").innerText();
  rec(
    "i18n-sv",
    svText.includes("Mitt rum") && svText.includes("Mitt undervisningsrum") && svText.includes("Sparat"),
    "svensk dashboard, navigation og gem-status",
  );
  await shot(page, "05-i18n-sv-dash");
  await page.locator("label.edu-pill select").nth(1).selectOption("nb");
  await page.getByText("Oversettelsen er ikke ferdig").waitFor({ timeout: 8000 });
  const nbText = await page.locator("body").innerText();
  rec(
    "i18n-nb",
    nbText.includes("Mitt rom") && nbText.includes("Mitt undervisningsrom") && nbText.includes("Lagret"),
    "norsk dashboard, navigation og gem-status",
  );
  await shot(page, "05-i18n-nb-dash");

  await logout(page);
  await page.goto(`${base}/de-de/konto/`, { waitUntil: "networkidle" });
  const loginDe = await page.locator("body").innerText();
  rec("i18n-login-de", loginDe.includes("Bei Eduars anmelden") && !loginDe.includes("Log ind på Eduars"), "tysk login");
  await shot(page, "05-i18n-de-login");
} catch (error) {
  rec("script", false, error instanceof Error ? error.message : String(error));
  await shot(page, "99-fejl").catch(() => {});
} finally {
  writeFileSync(`${shotDir}/report.json`, JSON.stringify(report, null, 2));
  await browser.close();
  if (report.failed.length) process.exitCode = 1;
}
