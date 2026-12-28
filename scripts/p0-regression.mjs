import { chromium } from "playwright";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4177";
const accountsPath = process.env.EDUARS_P0_ACCOUNTS || ".data/p0-accounts.json";
const outPath = process.env.EDUARS_P0_REGRESSION_OUT || "docs/p0-regression-local.json";
const shotDir = process.env.EDUARS_P0_SHOTS || "docs/screenshots/p0";
mkdirSync(shotDir, { recursive: true });

if (!existsSync(accountsPath)) throw new Error("missing-accounts-file");
const saved = JSON.parse(readFileSync(accountsPath, "utf8"));
const emails = saved.emails;
const password = saved.password;

const report = { base, accounts: { a: emails.a, b: emails.b }, steps: [], failed: [] };

function step(name, ok, detail = "") {
  report.steps.push({ name, ok, detail });
  if (!ok) report.failed.push({ name, detail });
  console.log(`${ok ? "OK" : "FAIL"} ${name}${detail ? " · " + detail : ""}`);
}

async function login(page, email) {
  const res = await page.request.post(`${base}/api/auth/sign-in/email`, {
    data: { email, password },
    headers: { origin: base },
  });
  if (!res.ok()) throw new Error(`login-status ${email}: ${res.status()}`);
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByText(`Logget ind som ${email}`).waitFor({ timeout: 15000 });
}

async function studio(page) {
  await page.locator("header select").nth(1).selectOption("da").catch(() => {});
  if (await page.getByRole("button", { name: /Lærerværksted|Lærerstudio/ }).count()) {
    await page.getByRole("button", { name: /Lærerværksted|Lærerstudio/ }).click();
  }
}

async function waitSaved(page) {
  await page.getByText("Gemt", { exact: true }).waitFor({ timeout: 20000 });
}

async function openClassDialog(page) {
  await page.locator(".edu-class-pill").click();
  await page.getByLabel("Klassenavn").waitFor({ timeout: 8000 });
}

async function saveClass(page, name, count) {
  const names = Array.from({ length: count }, (_, i) => `Elev${String(i + 1).padStart(2, "0")}`);
  await openClassDialog(page);
  const classSelect = page.getByLabel("Min klasse");
  const exists = (await classSelect.count()) && (await classSelect.locator("option", { hasText: name }).count());
  if (exists) {
    await classSelect.selectOption({ label: name });
  } else if ((await page.getByLabel("Klassenavn").inputValue()) !== name) {
    await page.getByRole("button", { name: "Ny klasse" }).click();
    await page.getByLabel("Klassenavn").waitFor({ timeout: 8000 });
  }
  await page.getByLabel("Klassenavn").fill(name);
  await page.getByLabel(/Elever/).fill(names.join("\n"));
  await page.getByRole("button", { name: "Gem" }).click();
  await page.getByRole("button", { name }).waitFor({ timeout: 10000 });
  await waitSaved(page);
}

async function activateClass(page, name) {
  await openClassDialog(page);
  const classSelect = page.getByLabel("Min klasse");
  if (await classSelect.count()) await classSelect.selectOption({ label: name });
  await page.getByRole("button", { name: "Gem" }).click();
  await page.getByRole("button", { name }).waitFor({ timeout: 10000 });
}

const browser = await chromium.launch({ channel: "chrome", headless: true });

try {
  const ctxA = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pageA = await ctxA.newPage();
  await login(pageA, emails.a);
  await pageA.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await studio(pageA);
  await activateClass(pageA, "7.P0");
  await pageA.getByRole("heading", { name: /Mit undervisningsrum/ }).waitFor({ timeout: 15000 });
  await waitSaved(pageA);

  const dashText = await pageA.locator("body").innerText();
  const invented = ["Anna Jensen", "Malthe Test", "Signe Test", "Elev Test"].some((n) => dashText.includes(n));
  step("ingen opdigtede elever på dashboard", !invented && dashText.includes("7.P0") && dashText.includes("28 elever"), invented ? "opdigtede navne" : "7.P0 med 28");

  await pageA.goto(`${base}/da-dk/klasse/tavle/`, { waitUntil: "networkidle" });
  await studio(pageA);
  const boardName = `P0 dashboard-tavle ${Date.now()}`;
  await pageA.getByRole("button", { name: "Ny tavle" }).click();
  await pageA.locator("input").nth(0).fill(boardName);
  await waitSaved(pageA);
  await pageA.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await studio(pageA);
  await pageA.getByRole("heading", { name: boardName }).click();
  await pageA.waitForURL(/\/klasse\/tavle\//, { timeout: 10000 });
  const boardTitle = await pageA.locator("input").nth(0).inputValue();
  await pageA.screenshot({ path: `${shotDir}/reg-dashboard-tavle.png`, fullPage: false });
  step("dashboard åbner rigtig tavle", boardTitle === boardName, boardTitle);

  await pageA.getByRole("button", { name: "Tegn" }).click();
  const draw = pageA.locator('.edu-widget[data-type="draw"] canvas').last();
  await draw.waitFor({ timeout: 8000 });
  await draw.scrollIntoViewIfNeeded();
  await draw.hover({ position: { x: 36, y: 36 } });
  await pageA.mouse.down();
  await draw.hover({ position: { x: 150, y: 96 } });
  await pageA.mouse.up();
  await waitSaved(pageA);
  const ink = await draw.evaluate((canvas) => {
    const ctx = canvas.getContext("2d");
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let dark = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] < 80 && data[i + 1] < 80 && data[i + 2] < 80 && data[i + 3] > 0) dark += 1;
    }
    return dark;
  });
  await pageA.screenshot({ path: `${shotDir}/reg-tavletegning.png`, fullPage: false });
  step("synlig tavletegning", ink > 20, `mørke pixels ${ink}`);

  await pageA.goto(`${base}/da-dk/klasse/tidstager/`, { waitUntil: "networkidle" });
  await studio(pageA);
  await pageA.getByRole("tab", { name: "Stationer" }).click();
  const stationText = await pageA.locator("body").innerText();
  await pageA.screenshot({ path: `${shotDir}/reg-stationer.png`, fullPage: true });
  step("stationer bruger klassens navne", stationText.includes("Elev01") && stationText.includes("Elev28"), stationText.includes("Elev01") ? "Elev01-Elev28" : stationText.slice(0, 160));

  await pageA.goto(`${base}/da-dk/klasse/brainbreak/`, { waitUntil: "networkidle" });
  await studio(pageA);
  const listBtn = pageA.getByRole("button", { name: /Se liste/ });
  const listLabel = await listBtn.innerText();
  const listCount = Number((listLabel.match(/\((\d+)\)/) || [])[1] || 0);
  await listBtn.click();
  const items = await pageA.locator("ul li").count();
  await pageA.screenshot({ path: `${shotDir}/reg-brainbreak.png`, fullPage: true });
  step("brain break bruger hele listen", listCount >= 100 && items >= 100, `${listCount} i knap, ${items} i liste`);

  await pageA.goto(`${base}/da-dk/klasse/skriveraes/`, { waitUntil: "networkidle" });
  await studio(pageA);
  await pageA.getByRole("button", { name: "Klasseræs" }).click();
  await pageA.locator(".edu-join-code").waitFor({ timeout: 10000 });
  const raceText = await pageA.locator("body").innerText();
  const vehicles = await pageA.locator(".edu-vehicle").count();
  await pageA.screenshot({ path: `${shotDir}/reg-skriveraes.png`, fullPage: true });
  step("ingen spøgelsesmodstander", vehicles <= 1 && !/Bot|Computer|Spøgelse|Ghost/i.test(raceText), `køretøjer ${vehicles}`);

  await pageA.goto(`${base}/da-dk/klasse/klassevaeg/`, { waitUntil: "networkidle" });
  await studio(pageA);
  const wallCode = (await pageA.locator(".edu-join-code").innerText()).trim();
  const studentWall = await ctxA.newPage();
  await studentWall.goto(`${base}/deltag/${wallCode}/`, { waitUntil: "networkidle" });
  if (await studentWall.getByLabel("Kaldenavn").count()) {
    await studentWall.getByLabel("Kaldenavn").fill("ElevVaegReg");
    await studentWall.getByRole("button", { name: "Deltag" }).click();
  }
  await studentWall.getByLabel("Skriv en seddel").fill("P0 regression seddel");
  await studentWall.getByRole("button", { name: "Send til læreren" }).click();
  await pageA.getByText("P0 regression seddel").first().waitFor({ timeout: 10000 });
  await pageA.reload({ waitUntil: "networkidle" });
  const wallOk = (await pageA.getByText("P0 regression seddel").count()) > 0;
  await pageA.screenshot({ path: `${shotDir}/reg-klassevaeg.png`, fullPage: true });
  step("klassevæg overlever reload", wallOk, wallCode);

  await pageA.goto(`${base}/da-dk/klasse/afstemning/`, { waitUntil: "networkidle" });
  await studio(pageA);
  if (await pageA.getByLabel("Spørgsmål").count()) {
    await pageA.getByLabel("Spørgsmål").fill("P0 regression afstemning");
    await pageA.getByLabel("Svarmulighed 1").fill("Ja");
    await pageA.getByLabel("Svarmulighed 2").fill("Nej");
    await pageA.getByRole("button", { name: "Åbn afstemning" }).click();
  }
  await pageA.locator(".edu-join-code").waitFor({ timeout: 10000 });
  const pollCode = (await pageA.locator(".edu-join-code").innerText()).trim();
  const studentPoll = await ctxA.newPage();
  await studentPoll.goto(`${base}/deltag/${pollCode}/`, { waitUntil: "networkidle" });
  if (await studentPoll.getByLabel("Kaldenavn").count()) {
    await studentPoll.getByLabel("Kaldenavn").fill("ElevPollReg");
    await studentPoll.getByRole("button", { name: "Deltag" }).click();
  }
  if (await studentPoll.getByRole("button", { name: "Ja" }).count()) {
    await studentPoll.getByRole("button", { name: "Ja" }).click();
  }
  await pageA.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await pageA.goto(`${base}/da-dk/klasse/afstemning/`, { waitUntil: "networkidle" });
  await studio(pageA);
  const pollResumed = (await pageA.locator(".edu-join-code").count()) > 0 && (await pageA.getByText("P0 regression afstemning").count()) > 0;
  const resumedCode = pollResumed ? (await pageA.locator(".edu-join-code").innerText()).trim() : "";
  await pageA.screenshot({ path: `${shotDir}/reg-afstemning.png`, fullPage: true });
  step("afstemning kan genoptages", pollResumed && resumedCode === pollCode, `${pollCode} -> ${resumedCode}`);

  for (const n of [10, 20, 35]) {
    await pageA.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
    await studio(pageA);
    await saveClass(pageA, `P0-${n}`, n);
    await pageA.goto(`${base}/da-dk/klasse/grupper/`, { waitUntil: "networkidle" });
    await studio(pageA);
    await pageA.getByRole("button", { name: "Antal grupper" }).click();
    await pageA.getByRole("button", { name: "Bland grupper" }).click();
    await pageA.getByText("Gruppe 1").waitFor({ timeout: 8000 });
    const body = await pageA.locator("body").innerText();
    const allNamed = body.includes("Elev01") && body.includes(`Elev${String(n).padStart(2, "0")}`);
    await waitSaved(pageA);
    await pageA.screenshot({ path: `${shotDir}/reg-grupper-${n}.png`, fullPage: true });
    step(`grupper ${n} elever`, allNamed, allNamed ? `${n} navne i hold` : body.slice(0, 160));
  }

  await pageA.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await studio(pageA);
  await activateClass(pageA, "7.P0");
  await pageA.goto(`${base}/da-dk/klasse/grupper/`, { waitUntil: "networkidle" });
  await studio(pageA);
  const ruleForm = pageA.locator("aside.edu-panel");
  await ruleForm.locator("select").nth(0).selectOption({ label: "Elev01" });
  await ruleForm.locator("select").nth(1).selectOption({ label: "Elev02" });
  await ruleForm.locator("select").nth(2).selectOption("together");
  await pageA.getByRole("button", { name: "Tilføj regel" }).click();
  await ruleForm.locator("select").nth(0).selectOption({ label: "Elev01" });
  await ruleForm.locator("select").nth(1).selectOption({ label: "Elev02" });
  await ruleForm.locator("select").nth(2).selectOption("apart");
  await pageA.getByRole("button", { name: "Tilføj regel" }).click();
  await pageA.getByRole("button", { name: "Bland grupper" }).click();
  const impossible = pageA.getByRole("alert");
  await impossible.waitFor({ timeout: 8000 });
  const impossibleText = await impossible.innerText();
  await pageA.screenshot({ path: `${shotDir}/reg-umulige-regler.png`, fullPage: true });
  step("umulige regler med forklaring", impossibleText.length > 8, impossibleText.slice(0, 180));

  await pageA.goto(`${base}/da-dk/klasse/normalsider/`, { waitUntil: "networkidle" });
  await studio(pageA);
  const pagesBody = await pageA.locator("body").innerText();
  step("normalsider viser valgt regel og ingen AI", pagesBody.includes("2.400") && pagesBody.includes("sendes ikke til eksterne AI"), pagesBody.includes("2.400") ? "2400 synlig" : "regel mangler");
  await pageA.locator("aside select, .edu-rule select").last().selectOption("legacy-1300-letters");
  await waitSaved(pageA);
  const legacyText = await pageA.locator("body").innerText();
  const mixed = legacyText.includes("2.400 anslag") && legacyText.includes("1.300") && /÷\s*2400/.test(legacyText);
  step("1300 og 2400 blandes ikke", legacyText.includes("1.300") && !mixed, legacyText.includes("1.300") ? "gammel regel synlig" : legacyText.slice(0, 160));
  await pageA.locator("aside select, .edu-rule select").last().selectOption("da-2400-chars");
  await waitSaved(pageA);

  const downloadPromise = pageA.waitForEvent("download", { timeout: 8000 }).catch(() => null);
  await pageA.getByRole("button", { name: "Eksportér dokument" }).click();
  const download = await downloadPromise;
  step("normalsider eksport", Boolean(download), download ? download.suggestedFilename() : "ingen download");

  await pageA.getByRole("button", { name: "Nyt dokument" }).click();
  await pageA.getByRole("textbox", { name: "Titel" }).fill("P0 slet-gendan");
  await pageA.getByRole("textbox", { name: "Skriv eller indsæt tekst" }).fill("Tekst der skal kunne gendannes æøå");
  await waitSaved(pageA);
  await pageA.getByRole("button", { name: "Slet dokument" }).click();
  await pageA.getByRole("button", { name: "Gendan" }).click();
  await waitSaved(pageA);
  const restoredDoc = await pageA.locator('input[value="P0 slet-gendan"]').count();
  step("normalsider slet og gendan", restoredDoc > 0, restoredDoc ? "gendannet" : "mangler");

  await pageA.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await studio(pageA);
  await saveClass(pageA, "P0-slet", 3);
  await openClassDialog(pageA);
  await pageA.getByRole("button", { name: "Slet", exact: true }).click();
  await waitSaved(pageA);
  const gone = !(await pageA.getByRole("heading", { name: "P0-slet" }).count());
  await openClassDialog(pageA);
  await pageA.getByRole("button", { name: "Gendan P0-slet" }).click();
  await pageA.getByRole("button", { name: "Gem" }).click();
  await waitSaved(pageA);
  const back = (await pageA.getByRole("button", { name: "P0-slet" }).count()) > 0;
  step("klasse slet og gendan", gone && back, gone && back ? "slettet og gendannet" : `gone=${gone} back=${back}`);

  await pageA.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  const konto = await pageA.locator("body").innerText();
  step("entitlement synlig", konto.includes("Adgangskilder"), konto.includes("Adgangskilder") ? "kilder vist" : konto.slice(0, 120));
  await pageA.getByRole("button", { name: "Log ud på denne enhed" }).click();
  await pageA.getByRole("button", { name: "Log ind" }).waitFor({ timeout: 10000 });
  const afterLogout = await pageA.evaluate(() => ({
    local: localStorage.getItem("eduars.classroom.v1") || localStorage.getItem("eduars.classroom"),
    owner: localStorage.getItem("eduars.classroom.owner"),
  }));
  await login(pageA, emails.a);
  await pageA.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await studio(pageA);
  const afterLogin = (await pageA.getByRole("heading", { name: "7.P0" }).count()) > 0;
  step("logout og login bevarer klasse", afterLogin, JSON.stringify({ localCleared: !afterLogout.local, afterLogin }));

  const storageKinds = await pageA.evaluate(async () => {
    const idb = typeof indexedDB !== "undefined" && indexedDB.databases ? (await indexedDB.databases()).map((d) => d.name) : [];
    return {
      local: Object.keys(localStorage).filter((k) => k.startsWith("eduars")),
      session: Object.keys(sessionStorage).filter((k) => k.startsWith("eduars")),
      idb,
    };
  });
  report.storage = storageKinds;
  step("browserlager kortlagt", true, JSON.stringify(storageKinds));

  const apiA = await pageA.request.get(`${base}/api/workspace`);
  const wsA = await apiA.json();
  report.api = {
    classes: wsA.classNames,
    docs: wsA.normalPageTitles,
    rule: wsA.normalPageRule,
  };
  step("API efter regression", apiA.ok() && (wsA.classNames ?? []).includes("7.P0"), JSON.stringify(report.api));

  const ctxB = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const pageB = await ctxB.newPage();
  await login(pageB, emails.b);
  await pageB.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  const bText = await pageB.locator("body").innerText();
  const bEmpty = !bText.includes("7.P0") && !bText.includes("Elev01");
  await pageB.screenshot({ path: `${shotDir}/reg-laerer-b.png`, fullPage: true });
  step("lærer B ser ikke A og ingen opdigtede elever", bEmpty, bEmpty ? "tomt arbejdsrum" : bText.slice(0, 160));

  await ctxA.close();
  await ctxB.close();
} catch (error) {
  step("regression-crash", false, error instanceof Error ? error.message : String(error));
} finally {
  await browser.close();
  writeFileSync(outPath, JSON.stringify(report, null, 2));
  if (report.failed.length) process.exitCode = 1;
}
