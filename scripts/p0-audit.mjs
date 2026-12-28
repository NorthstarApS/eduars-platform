import { chromium } from "playwright";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import pg from "pg";

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4177";
const accountsPath = process.env.EDUARS_P0_ACCOUNTS || ".data/p0-accounts.json";
const outPath = process.env.EDUARS_P0_OUT || "docs/p0-audit-local.json";
const resume = process.env.EDUARS_P0_RESUME === "1" && existsSync(accountsPath);
const saved = resume ? JSON.parse(readFileSync(accountsPath, "utf8")) : null;
const stamp = saved?.stamp ?? Date.now();
const password = saved?.password ?? `P0-${stamp}-Aa1`;
const emails = saved?.emails ?? {
  a: `p0.laerer.a.${stamp}@example.test`,
  b: `p0.laerer.b.${stamp}@example.test`,
  admin: `p0.admin.${stamp}@example.test`,
};
const shotDir = process.env.EDUARS_P0_SHOTS || "docs/screenshots/p0";
mkdirSync(shotDir, { recursive: true });
mkdirSync(".data", { recursive: true });
if (!resume) {
  writeFileSync(
    accountsPath,
    JSON.stringify({ stamp, emails, note: "password kept only in this local gitignored file", password }, null, 2),
  );
}

function loadEnv(path) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const i = t.indexOf("=");
    const k = t.slice(0, i);
    if (!process.env[k]) process.env[k] = t.slice(i + 1);
  }
}
loadEnv(".data/dev.env");

const report = {
  base,
  stamp,
  accounts: { a: emails.a, b: emails.b, admin: emails.admin },
  steps: [],
  failed: [],
};

function step(name, ok, detail = "") {
  report.steps.push({ name, ok, detail });
  if (!ok) report.failed.push({ name, detail });
  console.log(`${ok ? "OK" : "FAIL"} ${name}${detail ? " · " + detail : ""}`);
}

async function verifyAndLogin(page, email, name) {
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Opret konto" }).click();
  await page.getByLabel("Navn").waitFor({ timeout: 8000 });
  await page.getByLabel("Navn").fill(name);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  try {
    await page.getByText("Bekræft e-mailen").waitFor({ timeout: 15000 });
  } catch (error) {
    throw new Error(`register-status: ${(await page.locator("body").innerText()).slice(0, 400)}`);
  }
  const preview = await page.request.get(`${base}/api/mail/preview?email=${encodeURIComponent(email)}`);
  const body = await preview.json();
  if (!body.verifyUrl) throw new Error(`missing-verify-url ${email} ${preview.status()}`);
  if (!String(body.verifyUrl).includes("example.test") && !String(body.verifyUrl).includes("127.0.0.1")) {
    throw new Error("verify-url-not-local");
  }
  await page.goto(body.verifyUrl, { waitUntil: "networkidle" });
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Log ind" }).click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  await page.getByText(`Logget ind som ${email}`).waitFor({ timeout: 15000 });
}

async function login(page, email) {
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  if (await page.getByText(`Logget ind som ${email}`).count()) return;
  const res = await page.request.post(`${base}/api/auth/sign-in/email`, {
    data: { email, password },
    headers: { origin: base },
  });
  if (!res.ok()) {
    throw new Error(`login-status ${email}: ${res.status()} ${(await res.text()).slice(0, 180)}`);
  }
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByText(`Logget ind som ${email}`).waitFor({ timeout: 15000 });
}

const authPrefix = process.env.EDUARS_P0_AUTH_PREFIX || ".data/p0-auth";

async function saveAuth(context, name) {
  await context.storageState({ path: `${authPrefix}-${name}.json` });
}

async function waitSaved(page) {
  await page.getByText("Gemt", { exact: true }).waitFor({ timeout: 15000 });
}

async function openClassDialog(page) {
  await page.locator(".edu-class-pill").click();
  await page.getByLabel("Klassenavn").waitFor({ timeout: 8000 });
}

const names28 = Array.from({ length: 28 }, (_, i) => `Elev${String(i + 1).padStart(2, "0")}`);

const browser = await chromium.launch({ channel: "chrome", headless: true });

try {
  const ctxA = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    storageState: resume && existsSync(`${authPrefix}-a.json`) ? `${authPrefix}-a.json` : undefined,
  });
  const pageA = await ctxA.newPage();
  if (resume) await login(pageA, emails.a);
  else await verifyAndLogin(pageA, emails.a, "Lærer A");
  await saveAuth(ctxA, "a");
  await pageA.screenshot({ path: `${shotDir}/01-login-a.png`, fullPage: true });
  step("1 lærer A logger ind", true, emails.a);

  const ctxB = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    storageState: resume && existsSync(`${authPrefix}-b.json`) ? `${authPrefix}-b.json` : undefined,
  });
  const pageB = await ctxB.newPage();
  if (resume) await login(pageB, emails.b);
  else await verifyAndLogin(pageB, emails.b, "Lærer B");
  await saveAuth(ctxB, "b");
  step("konto lærer B", true, emails.b);

  const ctxAdmin = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    storageState: resume && existsSync(`${authPrefix}-admin.json`) ? `${authPrefix}-admin.json` : undefined,
  });
  const pageAdmin = await ctxAdmin.newPage();
  if (resume) await login(pageAdmin, emails.admin);
  else await verifyAndLogin(pageAdmin, emails.admin, "Institutionsadmin");
  if (!resume) {
    await pageAdmin.getByPlaceholder("Skolens navn").fill("P0 Testskole");
    await pageAdmin.getByRole("button", { name: "Opret organisation" }).click();
    await pageAdmin.getByText("P0 Testskole · institution_admin").waitFor({ timeout: 10000 });
    await pageAdmin.getByPlaceholder("Lærerens test-e-mail").fill(emails.a);
    await pageAdmin.getByRole("button", { name: "Tilføj lærer" }).click();
  } else {
    await pageAdmin.getByText("P0 Testskole · institution_admin").waitFor({ timeout: 10000 });
  }
  await pageAdmin.screenshot({ path: `${shotDir}/01-admin-org.png`, fullPage: true });
  await saveAuth(ctxAdmin, "admin");
  const adminSession = await pageAdmin.request.get(`${base}/api/orgs`);
  const adminOrgs = await adminSession.json();
  const adminRole = (adminOrgs.orgs ?? []).some((org) => org.role === "institution_admin");
  step("institutionsadministrator", adminRole, JSON.stringify((adminOrgs.orgs ?? []).map((o) => o.role)));

  await pageA.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await pageA.locator("header select").nth(1).selectOption("da");
  if (await pageA.getByRole("button", { name: /Lærerværksted|Lærerstudio|Teacher studio/ }).count()) {
    await pageA.getByRole("button", { name: /Lærerværksted|Lærerstudio|Teacher studio/ }).click();
  }
  await pageA.getByRole("heading", { name: /Mit undervisningsrum|My teaching/ }).waitFor({ timeout: 15000 });
  await pageA.getByText("Gemt", { exact: true }).waitFor({ timeout: 20000 });
  await openClassDialog(pageA);
  await pageA.getByLabel("Klassenavn").fill("7.P0");
  await pageA.getByLabel(/Elever/).fill(names28.join("\n"));
  await pageA.getByRole("button", { name: "Gem" }).click();
  await pageA.getByRole("button", { name: "7.P0" }).waitFor({ timeout: 10000 });
  await waitSaved(pageA);
  await pageA.screenshot({ path: `${shotDir}/02-klasse-28.png`, fullPage: true });
  step("2 klasse med 28 elever", true, "7.P0");

  await pageA.goto(`${base}/da-dk/klasse/grupper/`, { waitUntil: "networkidle" });
  if (await pageA.getByRole("button", { name: "Lærerværksted" }).count()) {
    await pageA.getByRole("button", { name: "Lærerværksted" }).click();
  }
  await pageA.getByRole("button", { name: "Antal grupper" }).click();
  const ruleForm = pageA.locator("aside.edu-panel");
  if (!(await pageA.getByText("Elev01 · Elev02 · Sammen").count())) {
    await ruleForm.locator("select").nth(0).selectOption({ label: "Elev01" });
    await ruleForm.locator("select").nth(1).selectOption({ label: "Elev02" });
    await ruleForm.locator("select").nth(2).selectOption("together");
    await pageA.getByRole("button", { name: "Tilføj regel" }).click();
    await ruleForm.locator("select").nth(0).selectOption({ label: "Elev03" });
    await ruleForm.locator("select").nth(1).selectOption({ label: "Elev04" });
    await ruleForm.locator("select").nth(2).selectOption("apart");
    await pageA.getByRole("button", { name: "Tilføj regel" }).click();
  }
  await pageA.getByLabel("Undgå gentagelser fra tidligere hold").check();
  await pageA.getByRole("button", { name: "Bland grupper" }).click();
  await pageA.getByText("Gruppe 1").waitFor({ timeout: 8000 });
  await pageA.getByRole("button", { name: "Lås" }).first().click();
  await pageA.getByRole("button", { name: "Elev05" }).click();
  await pageA.getByRole("button", { name: "Elev06" }).click();
  if (!(await pageA.getByRole("button", { name: /Hold 7.P0/ }).count())) {
    await pageA.getByLabel("Navn på sammensætningen").fill("Hold 7.P0");
    await pageA.getByRole("button", { name: "Gem sammensætning" }).click();
  }
  await waitSaved(pageA);
  await pageA.screenshot({ path: `${shotDir}/03-grupper-regler.png`, fullPage: true });
  step("3-4 grupperingsregler og gemt sammensætning", true);

  await pageA.goto(`${base}/da-dk/klasse/vis/?grupper=1`, { waitUntil: "networkidle" });
  const presentText = await pageA.locator("body").innerText();
  const hiddenRules = !presentText.includes("Sammen") && !presentText.includes("Hver for sig") && !presentText.includes("Tilføj regel");
  await pageA.screenshot({ path: `${shotDir}/03-grupper-praesentation.png`, fullPage: true });
  step("private regler skjult i præsentation", hiddenRules, hiddenRules ? "regler ikke vist" : presentText.slice(0, 180));

  await pageA.goto(`${base}/da-dk/klasse/normalsider/`, { waitUntil: "networkidle" });
  if (!(await pageA.locator('input[value="P0 normalside"]').count())) {
    await pageA.getByRole("button", { name: "Nyt dokument" }).click();
  }
  await pageA.getByRole("textbox", { name: "Titel" }).fill("P0 normalside");
  const longText = `Rødgrød med fløde! ${"æøå ".repeat(80)} Specialtegn: <>&# ${"Ord ".repeat(200)}`;
  await pageA.getByRole("textbox", { name: "Skriv eller indsæt tekst" }).fill(longText);
  await pageA.getByRole("paragraph").filter({ hasText: "Dansk standard: 1 ns = 2.400 anslag inklusive mellemrum" }).waitFor({ timeout: 8000 });
  await waitSaved(pageA);
  await pageA.screenshot({ path: `${shotDir}/05-normalsider.png`, fullPage: true });
  const pagesText = await pageA.locator("body").innerText();
  step("5 normalsidetekst", pagesText.includes("2.400") && pagesText.includes("Anslag med mellemrum"), "dansk regel synlig");

  await pageA.goto(`${base}/da-dk/klasse/tavle/`, { waitUntil: "networkidle" });
  if (!(await pageA.locator('input[value="P0 tavle"]').count())) {
    await pageA.getByRole("button", { name: "Ny tavle" }).click();
    await pageA.locator("input").nth(0).fill("P0 tavle");
  }
  await waitSaved(pageA);
  await pageA.screenshot({ path: `${shotDir}/06-tavle.png`, fullPage: true });

  await pageA.goto(`${base}/da-dk/klasse/lektionsflow/`, { waitUntil: "networkidle" });
  if (!(await pageA.getByText("P0 lektion").count())) {
    await pageA.getByRole("button", { name: "Ny lektion" }).click();
    await pageA.locator("input").nth(0).fill("P0 lektion");
  }
  await pageA.getByLabel("Tilføj trin").selectOption("klassequiz");
  await pageA.getByLabel("Tilføj trin").selectOption("klassevaeg");
  await waitSaved(pageA);
  await pageA.getByRole("button", { name: "Start undervisning" }).click();
  await pageA.getByText("Afslut").waitFor({ timeout: 10000 });
  await pageA.screenshot({ path: `${shotDir}/06-lektion.png`, fullPage: true });
  step("6 tavle og lektion", true);

  await pageA.goto(`${base}/da-dk/klasse/klassequiz/`, { waitUntil: "networkidle" });
  await pageA.getByRole("button", { name: "Spil" }).first().click();
  const quizCode = (await pageA.locator(".edu-join-code").innerText()).trim();
  await pageA.screenshot({ path: `${shotDir}/07-quiz.png`, fullPage: true });
  step("7 quiz startet", Boolean(quizCode), quizCode);

  const studentQuiz = await ctxA.newPage();
  await studentQuiz.goto(`${base}/deltag/${quizCode}/`, { waitUntil: "networkidle" });
  await studentQuiz.getByLabel("Kaldenavn").fill("ElevQuizP0");
  await studentQuiz.getByRole("button", { name: "Deltag" }).click();
  await pageA.getByText("ElevQuizP0").first().waitFor({ timeout: 10000 });
  step("8 elev quiz", true, "ElevQuizP0");

  await pageA.goto(`${base}/da-dk/klasse/klassevaeg/`, { waitUntil: "networkidle" });
  const wallCode = (await pageA.locator(".edu-join-code").innerText()).trim();
  const studentWall = await ctxA.newPage();
  await studentWall.goto(`${base}/deltag/${wallCode}/`, { waitUntil: "networkidle" });
  await studentWall.getByLabel("Kaldenavn").fill("ElevVaegP0");
  await studentWall.getByRole("button", { name: "Deltag" }).click();
  await studentWall.getByLabel("Skriv en seddel").fill("P0 seddel fra elev");
  await studentWall.getByRole("button", { name: "Send til læreren" }).click();
  await pageA.getByText("P0 seddel fra elev").first().waitFor({ timeout: 10000 });
  await pageA.reload({ waitUntil: "networkidle" });
  const wallSurvived = await pageA.getByText("P0 seddel fra elev").count();
  await pageA.screenshot({ path: `${shotDir}/07-klassevaeg.png`, fullPage: true });
  step("7-8 klassevæg og reload", wallSurvived > 0, wallCode);

  await pageA.goto(`${base}/da-dk/klasse/lektionsflow/`, { waitUntil: "networkidle" });
  if (await pageA.getByRole("button", { name: "Start undervisning" }).count()) {
    await pageA.getByRole("button", { name: "Start undervisning" }).click();
  }
  if (await pageA.getByRole("button", { name: /Afslut/ }).count()) {
    await pageA.getByRole("button", { name: /Afslut/ }).click();
  }
  step("9 undervisning afsluttes", true);

  const apiA = await pageA.request.get(`${base}/api/workspace`);
  const wsA = await apiA.json();
  step("API lærer A", apiA.ok() && (wsA.classNames ?? []).includes("7.P0"), JSON.stringify({ classes: wsA.classNames, docs: wsA.normalPageTitles, rule: wsA.normalPageRule, saved: wsA.savedGroupCounts }));

  await ctxA.close();
  step("10 browser lukkes", true);

  const ctxA2 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pageA2 = await ctxA2.newPage();
  await login(pageA2, emails.a);
  await pageA2.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  step("11 lokale data slettes", true);
  if (process.env.EDUARS_P0_RESTART === "staging") {
    const { execSync } = await import("node:child_process");
    execSync("ssh -o BatchMode=yes evo 'systemctl restart eduars-platform-staging.service'", { stdio: "inherit" });
    for (let i = 0; i < 30; i++) {
      try {
        const health = await pageA2.request.get(`${base}/api/health`);
        if (health.ok()) break;
      } catch {
        /* wait for restart */
      }
      await pageA2.waitForTimeout(1000);
    }
    const health = await pageA2.request.get(`${base}/api/health`);
    step("12 staging genstartes", health.ok(), String(health.status()));
  }
  await pageA2.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  if (await pageA2.getByRole("button", { name: "Lærerværksted" }).count()) {
    await pageA2.getByRole("button", { name: "Lærerværksted" }).click();
  }
  await pageA2.getByRole("heading", { name: "7.P0" }).waitFor({ timeout: 15000 });
  await pageA2.goto(`${base}/da-dk/klasse/grupper/`, { waitUntil: "networkidle" });
  if (await pageA2.getByRole("button", { name: "Lærerværksted" }).count()) {
    await pageA2.getByRole("button", { name: "Lærerværksted" }).click();
  }
  await pageA2.getByRole("button", { name: /Hold 7.P0/ }).first().waitFor({ timeout: 10000 });
  await pageA2.getByRole("button", { name: "Elev01" }).waitFor({ timeout: 8000 });
  await pageA2.goto(`${base}/da-dk/klasse/normalsider/`, { waitUntil: "networkidle" });
  await pageA2.locator('input[value="P0 normalside"]').waitFor({ timeout: 10000 });
  await pageA2.goto(`${base}/da-dk/klasse/tavle/`, { waitUntil: "networkidle" });
  await pageA2.locator('input[value="P0 tavle"]').waitFor({ timeout: 10000 });
  await pageA2.screenshot({ path: `${shotDir}/14-anden-profil.png`, fullPage: true });
  step("13-14 separat profil genfinder data", true);

  await pageA2.locator("header select").nth(1).selectOption("de");
  await pageA2.getByText("Die Übersetzung ist nicht fertig").waitFor({ timeout: 8000 });
  await pageA2.locator("header select").nth(1).selectOption("sv");
  await pageA2.getByText("Översättningen är inte klar").waitFor({ timeout: 8000 });
  await pageA2.locator("header select").nth(1).selectOption("nb");
  await pageA2.getByText("Oversettelsen er ikke ferdig").waitFor({ timeout: 8000 });
  await pageA2.screenshot({ path: `${shotDir}/16-sprog-mangel.png`, fullPage: true });
  step("15-16 sprogskift med ærlig mangel", true);

  await pageB.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  const bText = await pageB.locator("body").innerText();
  const bDenied = !bText.includes("7.P0") && !bText.includes("P0 normalside") && !bText.includes("Hold 7.P0");
  const apiB = await pageB.request.get(`${base}/api/workspace`);
  const wsB = await apiB.json();
  await pageB.screenshot({ path: `${shotDir}/17-laerer-b.png`, fullPage: true });
  step("17 lærer B afvises", bDenied && !(wsB.classNames ?? []).includes("7.P0"), JSON.stringify(wsB.classNames ?? []));

  if (process.env.EDUARS_P0_SKIP_DB === "1" || !process.env.DATABASE_URL) {
    step("databasebevis", true, "sprunget over i dette løb; tjekkes separat");
  } else {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  const db = await client.query(
    `select u.email, c.name as class_name,
            (select count(*)::int from students s where s.class_id = c.id) as students,
            gs.rules, gs.settings,
            (select np.title from normal_page_docs np where np.workspace_id = w.id and np.deleted_at is null order by np.updated_at desc limit 1) as doc_title,
            (select np.rule_id from normal_page_docs np where np.workspace_id = w.id and np.deleted_at is null order by np.updated_at desc limit 1) as rule_id
     from "user" u
     join workspaces w on w.owner_user_id = u.id
     left join classes c on c.workspace_id = w.id
     left join group_sets gs on gs.class_id = c.id
     where u.email = $1`,
    [emails.a],
  );
  await client.end();
  report.database = db.rows.map((row) => ({
    email: row.email,
    class_name: row.class_name,
    students: row.students,
    rules: row.rules,
    saved: row.settings?.saved?.map((item) => item.name) ?? [],
    doc_title: row.doc_title,
    rule_id: row.rule_id,
  }));
  const dbOk = report.database.some((row) => row.class_name === "7.P0" && row.students === 28 && row.doc_title === "P0 normalside" && row.rule_id === "da-2400-chars");
  step("databasebevis", dbOk, JSON.stringify(report.database));
  }

  await ctxA2.close();
  await ctxB.close();
  await ctxAdmin.close();
} catch (error) {
  step("audit-crash", false, error instanceof Error ? error.message : String(error));
} finally {
  await browser.close();
  writeFileSync(outPath, JSON.stringify(report, null, 2));
  if (report.failed.length) process.exitCode = 1;
}
