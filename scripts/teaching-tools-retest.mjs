import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4188";
const accounts = JSON.parse(readFileSync(".data/teaching-tools-accounts.json", "utf8"));
const email = accounts.email;
const password = accounts.password;
const shotDir = process.env.EDUARS_SHOTS || "docs/screenshots/undervisningsvaerktoejer-staging";
mkdirSync(shotDir, { recursive: true });
const out = { base, email, checks: {} };

function rec(id, ok, detail) {
  out.checks[id] = { ok, detail };
  console.log(`${ok ? "OK" : "FAIL"} ${id} · ${detail}`);
}

async function shot(page, name) {
  const path = `${shotDir}/${name}.png`;
  await page.screenshot({ path, fullPage: true });
  return path;
}

async function waitReady(page) {
  await page.locator(".edu-class-pill").waitFor({ timeout: 20000 });
}

async function login(page) {
  const res = await page.request.post(`${base}/api/auth/sign-in/email`, {
    data: { email, password },
    headers: { origin: base },
  });
  if (!res.ok()) throw new Error(`login ${res.status()} ${await res.text()}`);
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await waitReady(page);
}

async function joinCode(page) {
  await page.locator(".edu-join-code").first().waitFor({ timeout: 15000 });
  return (await page.locator(".edu-join-code").first().innerText()).trim();
}

async function studentJoin(browser, code, name) {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 860 } });
  const page = await ctx.newPage();
  await page.goto(`${base}/deltag/${code}/?lang=da`, { waitUntil: "networkidle" });
  await page.getByLabel("Kaldenavn").fill(name);
  await page.getByRole("button", { name: "Deltag" }).click();
  await page.getByRole("button", { name: "Deltag" }).waitFor({ state: "hidden", timeout: 10000 });
  return { ctx, page };
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
const page = await context.newPage();

try {
  await login(page);

  // Quiz live answers
  await page.goto(`${base}/da-dk/klasse/klassequiz/`, { waitUntil: "networkidle" });
  await waitReady(page);
  const quizCard = page.locator(".edu-quiz-card").filter({ hasText: "Vandets kredsløb 8.T" });
  if (await quizCard.count()) {
    await quizCard.getByRole("button", { name: "Spil" }).click();
  } else {
    await page.getByRole("button", { name: "Spil" }).first().click();
  }
  const quizCode = await joinCode(page);
  const quizStudent = await studentJoin(browser, quizCode, "Alma");
  await shot(quizStudent.page, "03b-quiz-elev");
  const option = quizStudent.page.getByRole("button", { name: "Vand" });
  const sawOption = (await option.count()) > 0;
  if (sawOption) await option.click();
  await quizStudent.page.getByText("Svar sendt").waitFor({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const quizLive = await page.locator("body").innerText();
  await shot(page, "03b-quiz-live");
  rec("quiz-live", /Svar:\s*1/.test(quizLive) && sawOption, `option=${sawOption} live=${quizLive.includes("Svar: 1")} text=${quizLive.slice(0, 220).replace(/\s+/g, " ")}`);
  await quizStudent.ctx.close();

  // Video pause
  await page.goto(`${base}/da-dk/klasse/videovisning/`, { waitUntil: "networkidle" });
  await waitReady(page);
  if (await page.getByRole("button", { name: "Opsætning" }).count()) {
    await page.getByRole("button", { name: "Opsætning" }).click();
  }
  const titleField = page.getByLabel("Titel");
  if (await titleField.count()) await titleField.fill("Vandets vej");
  await page.getByLabel("Før filmen").fill("Hvad tror I, der sker med vandet?");
  if ((await page.getByRole("button", { name: "Tilføj pause" }).count()) && (await page.locator(".edu-video-questions input[type='number']").count()) === 0) {
    await page.getByRole("button", { name: "Tilføj pause" }).click();
  }
  const pauseSec = page.locator(".edu-video-questions input[type='number']").first();
  if (await pauseSec.count()) {
    await pauseSec.fill("3");
    await page.locator(".edu-video-questions .edu-row input:not([type='number'])").first().fill("Hvorfor standser filmen her?");
  }
  await page.getByLabel("Efter filmen").fill("Skriv tre stikord fra klippet.");
  const afterBeforePlay = (await page.locator(".edu-video-stage").innerText()).includes("Skriv tre stikord fra klippet.");
  await page.getByRole("button", { name: "Afspil lokalt demoklip" }).first().click();
  await page.locator("video").waitFor({ timeout: 8000 });
  let paused = false;
  let halt = false;
  try {
    await page.getByText("Hvorfor standser filmen her?").waitFor({ timeout: 7000 });
    halt = true;
    paused = await page.locator("video").evaluate((v) => v.paused);
  } catch {
    paused = await page.locator("video").evaluate((v) => v.paused).catch(() => false);
  }
  await shot(page, "05b-video-pause");
  rec("video-pause", halt && paused, `halt=${halt} paused=${paused} afterBeforePlay=${afterBeforePlay}`);
  if (halt) await page.getByRole("button", { name: "Start" }).click();
  await page.waitForTimeout(5500);
  const endedText = await page.locator(".edu-video-stage").innerText();
  rec("video-after", endedText.includes("Skriv tre stikord fra klippet."), `afterShown=${endedText.includes("Skriv tre stikord")}`);
  await page.reload({ waitUntil: "networkidle" });
  await waitReady(page);
  const pauseCount = await page.locator(".edu-video-questions input[type='number']").count();
  const beforeVal = await page.getByLabel("Før filmen").inputValue().catch(() => "");
  rec("video-reload", beforeVal.includes("vandet") && pauseCount > 0, `before=${beforeVal} pauses=${pauseCount}`);

  // Typing
  await page.goto(`${base}/da-dk/klasse/skriveraes/`, { waitUntil: "networkidle" });
  await waitReady(page);
  await page.getByLabel("Elev").selectOption({ label: "Alma" });
  await page.locator("select").nth(1).selectOption("short");
  await page.locator("textarea[aria-label='Tekst']").waitFor();
  const passage = await page.locator(".edu-typed").innerText();
  await page.getByRole("button", { name: "Start turen" }).click();
  await page.locator("textarea[aria-label='Tekst']").fill(passage.slice(0, 18));
  await page.waitForTimeout(400);
  const mid = await page.locator("body").innerText();
  const vehicleLeft = await page.locator(".edu-vehicle").first().evaluate((el) => el.style.left);
  rec("typing-progress", !mid.includes("0.0 ord/min") && vehicleLeft !== "", `wpmText=${/([0-9.]+) ord\/min/.exec(mid)?.[1]} left=${vehicleLeft}`);
  await page.locator("textarea[aria-label='Tekst']").fill(passage);
  await page.getByRole("button", { name: "Resultater" }).click();
  const results = await page.locator("body").innerText();
  rec("typing-result", results.includes("Alma"), results.slice(0, 180).replace(/\s+/g, " "));
  await page.getByRole("button", { name: "Klasseræs" }).click();
  const raceCode = await joinCode(page);
  const vehiclesBefore = await page.locator(".edu-track img.edu-vehicle").count();
  const raceStudent = await studentJoin(browser, raceCode, "Carla");
  await raceStudent.page.locator("textarea").fill(passage.slice(0, 16));
  await page.waitForTimeout(2000);
  const raceText = await page.locator("body").innerText();
  await shot(page, "06b-skriveraes");
  rec("typing-race", /Carla:\s*[1-9]/.test(raceText) && vehiclesBefore <= 1, `vehiclesBefore=${vehiclesBefore} carla=${/Carla:\s*[0-9]+%/.exec(raceText)?.[0]}`);
  await raceStudent.ctx.close();

  // Word cloud
  await page.goto(`${base}/da-dk/klasse/ordsky/`, { waitUntil: "networkidle" });
  await waitReady(page);
  const cloudCode = await joinCode(page);
  const cloudStudent = await studentJoin(browser, cloudCode, "Emil");
  await shot(cloudStudent.page, "14b-ordsky-elev");
  const wordField = cloudStudent.page.getByLabel("Skriv ét ord eller en kort sætning");
  const canType = (await wordField.count()) > 0;
  if (canType) {
    await wordField.fill("sne");
    await cloudStudent.page.getByRole("button", { name: "Send ord" }).click();
  }
  await page.waitForTimeout(2500);
  const cloudText = await page.locator("body").innerText();
  await shot(page, "14b-ordsky");
  rec("ordsky", cloudText.includes("sne"), `canType=${canType} sky=${cloudText.includes("sne")} body=${cloudText.slice(0, 200).replace(/\s+/g, " ")}`);
  await cloudStudent.ctx.close();

  // Board
  await page.goto(`${base}/da-dk/klasse/tavle/`, { waitUntil: "networkidle" });
  await waitReady(page);
  if (await page.getByRole("button", { name: "Ny tavle" }).count() && (await page.locator("[data-widget-id]").count()) === 0) {
    await page.getByRole("button", { name: "Ny tavle" }).first().click();
  }
  const titleInput = page.locator(".edu-board-toolbar input[value], .edu-board-toolbar input").first();
  await page.locator(".edu-board-toolbar").locator("input:not([type='file'])").first().fill("Mandag 8.T");
  if ((await page.locator("[data-widget-id]").count()) === 0) {
    await page.getByRole("button", { name: "Overskrift" }).click();
  }
  const widget = page.locator("[data-widget-id]").first();
  await widget.click();
  const editable = widget.locator("[contenteditable='true'], textarea, input").first();
  if (await editable.count()) {
    await editable.fill("Læs side 12 sammen.");
  } else {
    await page.keyboard.type("Læs side 12 sammen.");
  }
  await page.locator(".edu-save-pill").getByText("Gemt", { exact: true }).waitFor({ timeout: 15000 }).catch(() => {});
  await shot(page, "16b-tavle");
  await page.reload({ waitUntil: "networkidle" });
  await waitReady(page);
  const boardReload = await page.locator("body").innerText();
  rec("tavle", boardReload.includes("Mandag 8.T"), `title=${boardReload.includes("Mandag 8.T")} text=${boardReload.includes("Læs side 12")}`);
  void titleInput;

  // Stations vs groups
  await page.goto(`${base}/da-dk/klasse/tidstager/`, { waitUntil: "networkidle" });
  await waitReady(page);
  await page.getByRole("tab", { name: "Stationer" }).click();
  const stationVals = await page.locator("aside input").evaluateAll((els) => els.map((e) => e.value));
  rec("stationer-grupper", stationVals.some((v) => v.includes("Alma") && v.includes("Bertil")), `teams=${JSON.stringify(stationVals)}`);
} catch (error) {
  out.crash = String(error);
  console.error(error);
} finally {
  writeFileSync(`${shotDir}/retest.json`, JSON.stringify(out, null, 2));
  await browser.close();
}
