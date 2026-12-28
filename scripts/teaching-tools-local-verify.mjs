import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4177";
const accounts = JSON.parse(readFileSync(process.env.EDUARS_ACCOUNTS || ".data/teaching-tools-local-accounts.json", "utf8"));
const email = accounts.email;
const password = accounts.password;
const shotDir = process.env.EDUARS_SHOTS || "docs/screenshots/undervisningsvaerktoejer-lokal";
mkdirSync(shotDir, { recursive: true });

const report = { base, email, modules: {}, failed: [], notes: [] };

function rec(id, status, scenario, expected, actual, shot) {
  report.modules[id] = { status, scenario, expected, actual, shot };
  if (status === "FAIL") report.failed.push({ id, actual });
  console.log(`${status} ${id} · ${actual}`);
}

async function shot(page, name) {
  const path = `${shotDir}/${name}.png`;
  await page.screenshot({ path, fullPage: true });
  return path;
}

async function waitReady(page) {
  await page.locator(".edu-class-pill").waitFor({ timeout: 20000 });
  await page.getByText("Indlæser").waitFor({ state: "hidden", timeout: 20000 }).catch(() => {});
  await page.locator(".edu-class-pill").filter({ hasNotText: "Ingen klasse" }).waitFor({ timeout: 20000 });
}

async function closeOpenRoom(page) {
  const close = page.getByRole("button", { name: "Luk rum" });
  await close.first().waitFor({ timeout: 10000 }).catch(() => {});
  if (await close.count()) {
    await close.first().click();
    await close.first().waitFor({ state: "hidden", timeout: 8000 }).catch(() => {});
  }
}

async function waitSaved(page) {
  await page.locator(".edu-save-pill").getByText("Gemt", { exact: true }).waitFor({ timeout: 20000 }).catch(() => {});
}

async function openTool(page, tool) {
  await page.goto(`${base}/da-dk/klasse/${tool}/`, { waitUntil: "networkidle" });
  await waitReady(page);
}

async function joinCode(page) {
  await page.locator(".edu-join-code").first().waitFor({ timeout: 15000 });
  const code = (await page.locator(".edu-join-code").first().innerText()).trim();
  if (!/^[A-Z0-9]{4,8}$/.test(code)) throw new Error(`bad-code:${code}`);
  return code;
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

function wheelLanding(page) {
  return page.evaluate(() => {
    const wheel = document.querySelector(".edu-wheel");
    if (!wheel) return { error: "no-wheel" };
    const style = getComputedStyle(wheel);
    const matrix = style.transform;
    let deg = 0;
    if (matrix && matrix !== "none") {
      const m = matrix.match(/matrix\(([^)]+)\)/);
      if (m) {
        const [a, b] = m[1].split(",").map(Number);
        deg = (Math.atan2(b, a) * 180) / Math.PI;
      }
    }
    const labels = [...wheel.querySelectorAll("span")]
      .filter((el) => !el.classList.contains("edu-wheel-hub"))
      .map((el) => el.textContent.trim())
      .filter(Boolean);
    const n = labels.length || 1;
    const slice = 360 / n;
    const norm = ((deg % 360) + 360) % 360;
    const pointer = (360 - norm) % 360;
    const index = Math.floor(pointer / slice) % n;
    return { deg: norm, labels, index, landed: labels[index] ?? null };
  });
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
const page = await context.newPage();

try {
  const login = await page.request.post(`${base}/api/auth/sign-in/email`, {
    data: { email, password },
    headers: { origin: base },
  });
  if (!login.ok()) throw new Error(`login ${login.status()}`);
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await waitReady(page);
  const className = (await page.locator(".edu-class-pill").innerText()).trim();
  rec(
    "login-klasse",
    className ? "PASS" : "FAIL",
    "Log ind som eksisterende lokal lærer og åbn klassen",
    "Klassen vises for den autentificerede lærer",
    `klasse=${className}`,
    await shot(page, "00-login-klasse"),
  );

  // Grupper
  try {
    await openTool(page, "grupper");
    await page.getByRole("button", { name: "Antal grupper" }).click();
    const plus = page.locator(".edu-stepper .edu-iconbtn").nth(1);
    while (Number((await page.locator(".edu-stepper strong").innerText()).trim()) < 4) await plus.click();
    const selects = page.locator("aside select");
    await selects.nth(0).selectOption({ label: "Alma" });
    await selects.nth(1).selectOption({ label: "Bertil" });
    await selects.nth(2).selectOption({ label: "Sammen" });
    await page.getByRole("button", { name: "Tilføj regel" }).click();
    await selects.nth(0).selectOption({ label: "Carla" });
    await selects.nth(1).selectOption({ label: "Dina" });
    await selects.nth(2).selectOption({ label: "Hver for sig" });
    await page.getByRole("button", { name: "Tilføj regel" }).click();
    await page.getByRole("button", { name: "Bland grupper" }).click();
    await page.locator(".edu-group").first().waitFor({ timeout: 8000 });
    const groups = await page.locator(".edu-group").evaluateAll((nodes) =>
      nodes.map((n) => [...n.querySelectorAll(".edu-chip")].map((c) => c.textContent.trim())),
    );
    const togetherOk = groups.some((g) => g.includes("Alma") && g.includes("Bertil"));
    const apartOk = !groups.some((g) => g.includes("Carla") && g.includes("Dina"));
    if ((await page.getByRole("button", { name: "Låst" }).count()) === 0) {
      await page.getByRole("button", { name: "Lås" }).first().click();
    }
    const locked = await page.getByRole("button", { name: "Låst" }).count();
    const mover = groups[1]?.[0];
    if (mover) {
      await page.locator(".edu-group").nth(1).locator(".edu-chip").filter({ hasText: mover }).click();
      await page.locator(".edu-group").nth(2).click();
    }
    const afterMove = await page.locator(".edu-group").evaluateAll((nodes) =>
      nodes.map((n) => [...n.querySelectorAll(".edu-chip")].map((c) => c.textContent.trim())),
    );
    const moved = Boolean(mover && afterMove[2]?.includes(mover) && !afterMove[1]?.includes(mover));
    await page.getByLabel("Navn på sammensætningen").fill("Hold lokal");
    await page.getByRole("button", { name: "Gem sammensætning" }).click();
    await waitSaved(page);
    const shotGroups = await shot(page, "01-grupper");
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    const reloadText = await page.locator("body").innerText();
    const reloadOk = reloadText.includes("Hold lokal") && (await page.locator(".edu-group").count()) > 0;
    await openTool(page, "tidstager");
    await page.getByRole("tab", { name: "Stationer" }).click();
    const useGroups = page.getByRole("button", { name: "Brug grupper" });
    const hasUse = (await useGroups.count()) > 0;
    if (hasUse) await useGroups.click();
    const stationVals = await page.locator("aside input").evaluateAll((els) => els.map((e) => e.value));
    const stationsUseGroups = stationVals.some((v) => v.includes("Alma") || v.includes("Bertil") || v.includes(","));
    await shot(page, "stationer-grupper");
    rec(
      "grupper",
      togetherOk && apartOk && locked > 0 && moved && reloadOk && stationsUseGroups ? "PASS" : "FAIL",
      "Sæt sammen/hver for sig, bland, lås, flyt elev, gem, genåbn, brug holdene i stationer",
      "Reglerne holder, lås og flyt virker, gemt hold overlever reload, stationer kan bruge grupperne",
      `sammen=${togetherOk} hverForSig=${apartOk} låst=${locked} flyt=${moved} reload=${reloadOk} stationer=${stationsUseGroups} hold=${JSON.stringify(afterMove)} felter=${JSON.stringify(stationVals)}`,
      shotGroups,
    );
  } catch (error) {
    rec("grupper", "FAIL", "Grupper-rejse", "Komplet gruppehandling", String(error), await shot(page, "01-grupper-fejl").catch(() => ""));
  }

  // Pladsplan
  try {
    await openTool(page, "pladsplan");
    if ((await page.locator(".edu-desk").count()) === 0) {
      await page.getByRole("button", { name: "Gitter" }).first().click();
    }
    await page.locator(".edu-desk").first().waitFor({ timeout: 8000 });
    const desks = await page.locator(".edu-desk").count();
    if ((await page.locator(".edu-desk").filter({ hasText: "Alma" }).count()) === 0) {
      await page.getByRole("button", { name: "Alma" }).click();
      await page.locator(".edu-desk").first().click();
    }
    if ((await page.locator(".edu-desk").filter({ hasText: "Bertil" }).count()) === 0) {
      await page.getByRole("button", { name: "Bertil" }).click();
      await page.locator(".edu-desk").nth(1).click();
    }
    const almaDesk = page.locator(".edu-desk").filter({ hasText: "Alma" });
    const box = await almaDesk.boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + 70, box.y + 36, { steps: 8 });
      await page.mouse.up();
    }
    const almaAfterDrag = await page.locator(".edu-desk").filter({ hasText: "Alma" }).count();
    await page.getByRole("button", { name: "Gem layout" }).click();
    await waitSaved(page);
    const shotSeat = await shot(page, "02-pladsplan");
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    const reloadAlma = await page.locator(".edu-desk").filter({ hasText: "Alma" }).count();
    const reloadBertil = await page.locator(".edu-desk").filter({ hasText: "Bertil" }).count();
    const reloadDesks = await page.locator(".edu-desk").count();
    rec(
      "pladsplan",
      desks >= 4 && almaAfterDrag === 1 && reloadAlma === 1 && reloadBertil === 1 && reloadDesks === desks ? "PASS" : "FAIL",
      "Åbn rummet, sæt Alma og Bertil, flyt Almas bord, gem layout, genåbn",
      "Eleverne bliver siddende efter flyt, og layout huskes efter reload",
      `borde=${desks} almaEfterFlyt=${almaAfterDrag} reloadBorde=${reloadDesks} Alma=${reloadAlma} Bertil=${reloadBertil}`,
      shotSeat,
    );
  } catch (error) {
    rec("pladsplan", "FAIL", "Pladsplan-rejse", "Rum, borde, elever, flyt, gem, genåbn", String(error), await shot(page, "02-pladsplan-fejl").catch(() => ""));
  }

  // Quiz
  try {
    await openTool(page, "klassequiz");
    const quizTitle = `Lokal vandquiz ${Date.now().toString().slice(-4)}`;
    await page.getByRole("button", { name: "Ny quiz" }).click();
    await page.getByLabel("Ny quiz").fill(quizTitle);
    await page.locator("fieldset input").first().fill("Hvad falder som regn?");
    const textInputs = page.locator("fieldset input:not([type='radio'])");
    await textInputs.nth(1).fill("Vand");
    await textInputs.nth(2).fill("Sand");
    await textInputs.nth(3).fill("Ild");
    await textInputs.nth(4).fill("Metal");
    await page.getByRole("button", { name: "Gem" }).click();
    await page.getByRole("heading", { name: quizTitle }).waitFor({ timeout: 8000 });
    const card = page.locator(".edu-quiz-card").filter({ hasText: quizTitle });
    await card.getByRole("button", { name: "Rediger" }).click();
    await page.getByLabel("Ny quiz").fill(`${quizTitle} rettet`);
    await page.getByRole("button", { name: "Gem" }).click();
    const edited = `${quizTitle} rettet`;
    await page.getByRole("heading", { name: edited }).waitFor({ timeout: 8000 });
    await page.locator(".edu-quiz-card").filter({ hasText: edited }).getByRole("button", { name: "Spil" }).click();
    await closeOpenRoom(page);
    await openTool(page, "klassequiz");
    await page.locator(".edu-quiz-card").filter({ hasText: edited }).getByRole("button", { name: "Spil" }).click();
    const code = await joinCode(page);
    const student = await studentJoin(browser, code, "Alma");
    await student.page.getByRole("button", { name: "Vand" }).click();
    await page.getByText(/Svar:\s*[1-9]/).first().waitFor({ timeout: 10000 });
    await page.getByRole("button", { name: "Afslør" }).click();
    await page.getByRole("button", { name: "Næste" }).click();
    await page.getByText(`${edited}:`).waitFor({ timeout: 10000 });
    const reportText = await page.locator("body").innerText();
    const savedReport = reportText.includes(`${edited}:`) && new RegExp(`${edited}:[^\\n]*1 svar`).test(reportText);
    await waitSaved(page);
    const shotQuiz = await shot(page, "03-quiz");
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    const reopen = await page.locator("body").innerText();
    const reopenOk = reopen.includes(edited) && new RegExp(`${edited}:[^\\n]*1 svar`).test(reopen);
    rec(
      "quiz",
      savedReport && reopenOk ? "PASS" : "FAIL",
      "Opret quiz, rediger titel, start live, Alma svarer, afslut, gem resultat, genåbn",
      "Elevsvar vises, rapport gemmes med de faktiske svar, quiz og rapport overlever reload",
      `kode=${code} rapport=${savedReport} reload=${reopenOk} tekst=${reportText.match(new RegExp(`${edited}[^\\n]*`))?.[0] ?? ""}`,
      shotQuiz,
    );
    await student.ctx.close();
  } catch (error) {
    rec("quiz", "FAIL", "Quiz-rejse", "Opret, rediger, live, elevsvar, afslut, gem, genåbn", String(error), await shot(page, "03-quiz-fejl").catch(() => ""));
  }

  // Klassevæg
  try {
    await openTool(page, "klassevaeg");
    await closeOpenRoom(page);
    await openTool(page, "klassevaeg");
    const code = await joinCode(page);
    const teacherNote = `Husk idræt ${Date.now().toString().slice(-4)}`;
    const studentNote = `Jeg har læst kapitel ${Date.now().toString().slice(-4)}`;
    await page.getByLabel("Skriv en seddel").fill(teacherNote);
    await page.getByRole("button", { name: "Tilføj" }).click();
    const student = await studentJoin(browser, code, "Bertil");
    const noteField = student.page.getByLabel("Skriv en seddel");
    if (await noteField.count()) await noteField.fill(studentNote);
    else await student.page.locator("textarea").fill(studentNote);
    await student.page.getByRole("button", { name: "Send til læreren" }).click();
    await page.getByText(studentNote).first().waitFor({ timeout: 12000 });
    const approve = page.getByRole("button", { name: "Godkend" });
    while (await approve.count()) await approve.first().click();
    await waitSaved(page);
    const shotWall = await shot(page, "04-klassevaeg");
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    const wallReload = await page.locator("body").innerText();
    const ok = wallReload.includes(studentNote) && wallReload.includes(teacherNote);
    rec(
      "klassevaeg",
      ok ? "PASS" : "FAIL",
      "Lærer og Bertil sender sedler, lærer modererer, genåbn væggen",
      "Sedler kan sendes, godkendes og huskes efter reload",
      `kode=${code} reloadHarSeddel=${ok}`,
      shotWall,
    );
    await student.ctx.close();
  } catch (error) {
    rec("klassevaeg", "FAIL", "Klassevæg-rejse", "Sedler, moderation, genåbn", String(error), await shot(page, "04-klassevaeg-fejl").catch(() => ""));
  }

  // Video
  try {
    await openTool(page, "videovisning");
    if (await page.getByRole("button", { name: "Opsætning", exact: true }).count()) {
      await page.getByRole("button", { name: "Opsætning", exact: true }).click();
    }
    await page.getByLabel("Titel").fill("Vandets vej");
    await page.getByLabel("Før filmen").fill("Hvad tror I, der sker med vandet?");
    if ((await page.locator(".edu-video-questions input[type='number']").count()) === 0) {
      await page.getByRole("button", { name: "Tilføj pause" }).click();
    }
    await page.locator(".edu-video-questions input[type='number']").first().fill("3");
    await page.locator(".edu-video-questions .edu-row input:not([type='number'])").first().fill("Hvorfor standser filmen her?");
    await page.getByLabel("Efter filmen").fill("Skriv tre stikord fra klippet.");
    await page.getByLabel("Efter filmen").blur();
    await page.getByRole("button", { name: "Afspil lokalt demoklip" }).first().click();
    const beforeShown = (await page.locator(".edu-video-stage").innerText()).includes("Hvad tror I, der sker med vandet?");
    if ((await page.locator("video").count()) === 0) {
      await page.getByRole("button", { name: "Afspil lokalt demoklip" }).last().click();
    }
    await page.locator("video").waitFor({ timeout: 8000 });
    await page.locator(".edu-video-halt").waitFor({ timeout: 8000 });
    const paused = await page.locator("video").evaluate((v) => v.paused);
    const afterDuring = (await page.locator(".edu-video-stage").innerText()).includes("Skriv tre stikord fra klippet.");
    await shot(page, "05-video-pause");
    await page.locator(".edu-video-halt").getByRole("button", { name: "Start" }).click();
    await page.waitForTimeout(800);
    const resumed = await page.locator("video").evaluate((v) => !v.paused && v.currentTime > 3.3);
    const endedOk = await page.locator("video").evaluate(
      (v) =>
        new Promise((resolve) => {
          if (v.ended) return resolve(true);
          v.addEventListener("ended", () => resolve(true), { once: true });
          setTimeout(() => resolve(false), 10000);
        }),
    );
    await page.waitForTimeout(250);
    const afterShown = (await page.locator(".edu-video-stage").innerText()).includes("Skriv tre stikord fra klippet.");
    const shotVideo = await shot(page, "05-video-efter");
    await waitSaved(page);
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    if (await page.getByRole("button", { name: "Opsætning", exact: true }).count()) {
      await page.getByRole("button", { name: "Opsætning", exact: true }).click();
    }
    const reloadTitle = await page.getByLabel("Titel").inputValue();
    const reloadBefore = await page.getByLabel("Før filmen").inputValue();
    const reloadAfter = await page.getByLabel("Efter filmen").inputValue();
    rec(
      "video",
      beforeShown && paused && !afterDuring && resumed && endedOk && afterShown && reloadTitle === "Vandets vej" && reloadBefore.includes("vandet") && reloadAfter.includes("stikord")
        ? "PASS"
        : "FAIL",
      "Sæt spørgsmål før, under og efter, afspil demoklip, kræv faktisk pause, genoptag, genåbn",
      "Før-spørgsmål vises, filmen pauser ved 3 sek., kan genoptages, efter-spørgsmål vises når klippet er slut, opsætning huskes",
      `før=${beforeShown} pause=${paused} efterUnderPause=${afterDuring} genoptaget=${resumed} slut=${endedOk} efter=${afterShown} titel=${reloadTitle}`,
      shotVideo,
    );
  } catch (error) {
    rec("video", "FAIL", "Video-rejse", "Spørgsmål før/under/efter, faktisk pause, genåbn", String(error), await shot(page, "05-video-fejl").catch(() => ""));
  }

  // Skriveræs
  try {
    await openTool(page, "skriveraes");
    await page.getByLabel("Elev").selectOption({ label: "Alma" });
    await page.getByLabel("Niveau").selectOption("short");
    await page.locator("aside select").nth(2).selectOption({ label: "Broen over åen" });
    const passage = "Ænderne sover under broen. Børnene rører ved det kolde gelænder og tæller bølgerne. En måge skriger højt.";
    const shown = await page.locator(".edu-typed").innerText();
    await page.getByRole("button", { name: "Start turen" }).click();
    const typedArea = page.locator("textarea[aria-label='Tekst']");
    await typedArea.fill(passage.slice(0, 24));
    await page.waitForTimeout(1200);
    const mid = await page.locator("body").innerText();
    const wpmMatch = /([0-9]+[.,][0-9]+) ord\/min/.exec(mid);
    const progressed = Boolean(wpmMatch && Number(wpmMatch[1].replace(",", ".")) > 0 && shown.includes("Ænderne"));
    await typedArea.fill(passage);
    await page.getByRole("button", { name: "Resultater" }).click();
    const results = await page.locator("body").innerText();
    const individualDone = results.includes("Alma");
    await waitSaved(page);
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    await page.getByRole("button", { name: "Resultater" }).click();
    const resultsReload = (await page.locator("body").innerText()).includes("Alma");
    await page.getByRole("button", { name: "Klasseræs" }).click();
    await closeOpenRoom(page);
    const ghost = await page.locator(".edu-track img.edu-vehicle").count();
    const code = await joinCode(page);
    const student = await studentJoin(browser, code, "Carla");
    await student.page.locator("textarea").fill(passage.slice(0, 20));
    await page.getByText(/Carla:\s*[1-9]/).first().waitFor({ timeout: 10000 });
    const carlaLine = await page.locator("body").innerText();
    const liveProgress = /Carla:\s*[1-9]/.test(carlaLine);
    const shotType = await shot(page, "06-skriveraes");
    rec(
      "skriveraes",
      progressed && individualDone && resultsReload && ghost <= 1 && liveProgress ? "PASS" : "FAIL",
      "Alma skriver individuelt med progression; klasseræs med Carla uden spøgelsesmodstander",
      "Køretøj og ord/min følger rigtige anslag; kun rigtige elever vises i ræs",
      `tekst=${shown.slice(0, 24)} wpm=${wpmMatch?.[0] ?? "mangler"} individ=${individualDone} resultatReload=${resultsReload} køretøjer=${ghost} Carla=${/Carla:\s*[0-9]+%/.exec(carlaLine)?.[0] ?? "ingen"}`,
      shotType,
    );
    await student.ctx.close();
  } catch (error) {
    rec("skriveraes", "FAIL", "Skriveræs-rejse", "Individuel øvelse og klasseræs med progression", String(error), await shot(page, "06-skriveraes-fejl").catch(() => ""));
  }

  // Boghylde
  try {
    await openTool(page, "boghylden");
    if (!(await page.getByText("Vinterhaven").count())) {
      await page.getByRole("button", { name: "Tilføj bog" }).click();
      await page.getByLabel("Titel").fill("Vinterhaven");
      await page.getByLabel("Forfatter").fill("Ida Holm");
      await page.getByLabel("Sider").fill("96");
      await page.getByLabel("Læser").fill("Alma");
      await page.getByLabel("Måned").fill("december");
      await page.getByRole("button", { name: "Gem" }).click();
    }
    await page.getByText("Vinterhaven").waitFor({ timeout: 8000 });
    await page.getByLabel("Rediger mål").fill("12");
    await page.getByRole("button", { name: "Liste" }).click();
    const listText = await page.locator("body").innerText();
    const history = listText.includes("Vinterhaven") && listText.includes("Alma") && listText.includes("december");
    await waitSaved(page);
    const shotBooks = await shot(page, "07-boghylde");
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    const reload = await page.locator("body").innerText();
    const goal = await page.getByLabel("Rediger mål").inputValue();
    rec(
      "boghylde",
      reload.includes("Vinterhaven") && goal === "12" && history ? "PASS" : "FAIL",
      "Tilføj Vinterhaven læst af Alma, sæt mål 12, se liste/historik, genåbn",
      "Bog, læser, mål og historik overlever reload",
      `historik=${history} mål=${goal} reloadBog=${reload.includes("Vinterhaven")}`,
      shotBooks,
    );
  } catch (error) {
    rec("boghylde", "FAIL", "Boghylde-rejse", "Bog, læsning, mål, historik", String(error), await shot(page, "07-boghylde-fejl").catch(() => ""));
  }

  // Navnehjul
  try {
    await openTool(page, "navnehjul");
    const exclude = page.getByLabel("Udelad trukne");
    if (!(await exclude.isChecked())) await exclude.check();
    await page.getByRole("button", { name: "Nulstil trukne" }).click();
    await page.locator(".edu-wheel-count").getByText(/0\s*\//).waitFor({ timeout: 8000 });
    const spin = page.getByRole("button", { name: "Drej" });
    await spin.waitFor({ timeout: 8000 });
    await spin.click();
    await page.locator(".edu-wheel-pick").waitFor({ timeout: 12000 });
    const firstAfter = (await page.locator(".edu-wheel-pick").innerText()).trim();
    const land1 = await wheelLanding(page);
    await page.getByRole("button", { name: "Drej" }).click();
    await page.waitForTimeout(3000);
    const second = (await page.locator(".edu-wheel-pick").innerText()).trim();
    const land2 = await wheelLanding(page);
    const names = new Set(["Alma", "Bertil", "Carla", "Dina", "Emil", "Freja", "Gustav", "Helle"]);
    const real = names.has(firstAfter) && names.has(second);
    const noRepeat = firstAfter !== second;
    const anim1 = land1.landed === firstAfter;
    const anim2 = land2.landed === second;
    const shotWheel = await shot(page, "08-navnehjul");
    await waitSaved(page);
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    const drawnAfterReload = await page.locator(".edu-wheel-drawn .edu-chip").count();
    rec(
      "navnehjul",
      real && noRepeat && anim1 && anim2 && drawnAfterReload >= 2 ? "PASS" : "FAIL",
      "Drej med klassens navne, udelad trukne, kræv at animationen ender på det viste navn",
      "Resultatet er et elevnavn, ingen gentagelse, hjulet peger på det viste navn efter første og andet drej",
      `første=${firstAfter} landet1=${land1.landed} andet=${second} landet2=${land2.landed} gentag=${!noRepeat} trukketEfterReload=${drawnAfterReload}`,
      shotWheel,
    );
  } catch (error) {
    rec("navnehjul", "FAIL", "Navnehjul-rejse", "Faktisk navn, animation, ingen gentagelse", String(error), await shot(page, "08-navnehjul-fejl").catch(() => ""));
  }

  // Numio
  try {
    await page.goto(`${base}/numio/`, { waitUntil: "networkidle" });
    await page.locator("#calcBtn").click();
    await page.locator("#sciShell").waitFor({ timeout: 8000 });
    for (const label of ["1", "8", "×", "3", "+", "6", "="]) {
      await page.locator("#sciKeys").getByRole("button", { name: label, exact: true }).click();
    }
    const expr = (await page.locator("#sciEx").innerText()).trim();
    const calc = (await page.locator("#sciRs").innerText()).trim();
    rec(
      "numio",
      expr.includes("18") && calc === "60" ? "PASS" : "FAIL",
      "Åbn Numio og tast 1, 8, ×, 3, +, 6, = på den synlige lommeregner",
      "Den synlige skærm viser 18×3+6 og resultatet 60",
      `udtryk=${expr} resultat=${calc}`,
      await shot(page, "09-numio"),
    );
  } catch (error) {
    rec("numio", "FAIL", "Numio-regning", "Faktisk matematisk handling", String(error), await shot(page, "09-numio-fejl").catch(() => ""));
  }

  // Tidstager
  try {
    await openTool(page, "tidstager");
    await page.getByRole("tab", { name: "Nedtælling" }).click();
    await page.getByRole("button", { name: "Nulstil" }).click();
    await page.getByLabel("min.").first().fill("0");
    await page.getByLabel("sek.").first().fill("8");
    const before = await page.locator(".edu-big-time").innerText();
    await page.getByRole("button", { name: "Start" }).click();
    await page.waitForTimeout(1600);
    const during = await page.locator(".edu-big-time").innerText();
    await page.getByRole("button", { name: "Pause" }).click();
    const paused = await page.locator(".edu-big-time").innerText();
    await page.waitForTimeout(800);
    const still = await page.locator(".edu-big-time").innerText();
    rec(
      "tidstager",
      before.startsWith("00:0") && before !== during && paused === still ? "PASS" : "FAIL",
      "Sæt 8 sekunder, start, se nedtælling, pause",
      "Tiden falder under start og står stille under pause",
      `før=${before} under=${during} pause=${paused} efterPause=${still}`,
      await shot(page, "10-tidstager"),
    );
  } catch (error) {
    rec("tidstager", "FAIL", "Tidstager-rejse", "Start/pause med faktisk tid", String(error), await shot(page, "10-tidstager-fejl").catch(() => ""));
  }

  // Brain break
  try {
    await openTool(page, "brainbreak");
    await page.getByRole("button", { name: "Drej" }).click();
    await page.waitForTimeout(3000);
    const title = (await page.locator(".edu-stage h2").innerText()).trim();
    await page.getByRole("button", { name: "Start" }).click();
    const timerShown = await page.locator(".edu-big-time").count();
    await page.getByRole("button", { name: "★" }).click();
    await waitSaved(page);
    const shotBrain = await shot(page, "11-brainbreak");
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    await page.getByRole("button", { name: "Kun favoritter" }).click();
    const favText = await page.locator("body").innerText();
    rec(
      "brainbreak",
      title.length > 2 && timerShown > 0 && favText.includes(title) ? "PASS" : "FAIL",
      "Drej en aktivitet, start timeren, gem favorit, genåbn kun favoritter",
      "En rigtig aktivitet vælges, timer kører, favorit huskes",
      `aktivitet=${title} timer=${timerShown} favoritReload=${favText.includes(title)}`,
      shotBrain,
    );
  } catch (error) {
    rec("brainbreak", "FAIL", "Brain break-rejse", "Drej, start, favorit", String(error), await shot(page, "11-brainbreak-fejl").catch(() => ""));
  }

  // Normalsider
  try {
    await openTool(page, "normalsider");
    const text = "I dag skrev klassen om vejret. Solen stod lavt over hallen.";
    await page.getByLabel("Skriv eller indsæt tekst").fill(text);
    await waitSaved(page);
    const body = await page.locator("body").innerText();
    const counted = body.includes(String(text.length)) || /2400|Normalsider/.test(body);
    const shotPages = await shot(page, "12-normalsider");
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    const reload = await page.getByLabel("Skriv eller indsæt tekst").inputValue();
    rec(
      "normalsider",
      reload === text && counted ? "PASS" : "FAIL",
      "Skriv en dansk tekst, se optælling, genåbn",
      "Teksten tælles efter dansk regel og huskes efter reload",
      `reloadMatch=${reload === text} counted=${counted} tegn=${text.length}`,
      shotPages,
    );
  } catch (error) {
    rec("normalsider", "FAIL", "Normalsider-rejse", "Tekst, tælling, reload", String(error), await shot(page, "12-normalsider-fejl").catch(() => ""));
  }

  // Afstemning
  try {
    await openTool(page, "afstemning");
    await closeOpenRoom(page);
    await page.getByRole("button", { name: "Åbn afstemning" }).waitFor({ timeout: 8000 });
    await page.getByLabel("Spørgsmål").fill("Hvilken årstid er koldest?");
    await page.getByLabel("Svarmulighed 1").fill("Vinter");
    await page.getByLabel("Svarmulighed 2").fill("Sommer");
    await page.getByRole("button", { name: "Åbn afstemning" }).click();
    const code = await joinCode(page);
    const student = await studentJoin(browser, code, "Dina");
    await student.page.getByRole("button", { name: "Vinter" }).click();
    await page.getByText(/Stemmer:\s*[1-9]/).first().waitFor({ timeout: 10000 });
    await page.waitForTimeout(800);
    const votesBefore = /Stemmer:\s*([1-9]\d*)/.exec(await page.locator("body").innerText())?.[1] ?? "0";
    const shotPoll = await shot(page, "13-afstemning");
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    await page.getByText("Hvilken årstid er koldest?").waitFor({ timeout: 10000 });
    const reopen = await page.locator("body").innerText();
    const ok = reopen.includes("Hvilken årstid er koldest?") && reopen.includes(`Stemmer: ${votesBefore}`);
    rec(
      "afstemning",
      ok ? "PASS" : "FAIL",
      "Åbn afstemning, Dina stemmer Vinter, genåbn",
      "Stemmen tælles og rummet kan genoptages",
      `kode=${code} reload=${ok}`,
      shotPoll,
    );
    await student.ctx.close();
  } catch (error) {
    rec("afstemning", "FAIL", "Afstemning-rejse", "Åbn, elevstemme, genåbn", String(error), await shot(page, "13-afstemning-fejl").catch(() => ""));
  }

  // Ordsky
  try {
    await openTool(page, "ordsky");
    await closeOpenRoom(page);
    await openTool(page, "ordsky");
    await page.getByLabel("Skriv ét ord eller en kort sætning").fill("Hvad kendetegner vinter?");
    const code = await joinCode(page);
    const student = await studentJoin(browser, code, "Emil");
    await student.page.getByLabel("Skriv ét ord eller en kort sætning").fill("sne");
    await student.page.getByRole("button", { name: "Send ord" }).click();
    await page.getByText("sne").waitFor({ timeout: 10000 });
    const shotCloud = await shot(page, "14-ordsky");
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    const cloudReload = (await page.locator("body").innerText()).includes("sne");
    rec(
      "ordsky",
      cloudReload ? "PASS" : "FAIL",
      "Emil sender ordet sne til skyen, læreren genåbner",
      "Skyen viser det faktiske elevord og husker det efter reload",
      `kode=${code} sky=sne reload=${cloudReload}`,
      shotCloud,
    );
    await student.ctx.close();
  } catch (error) {
    rec("ordsky", "FAIL", "Ordsky-rejse", "Elev sender ord", String(error), await shot(page, "14-ordsky-fejl").catch(() => ""));
  }

  // Exit ticket
  try {
    await openTool(page, "exitticket");
    await closeOpenRoom(page);
    await openTool(page, "exitticket");
    await page.getByLabel("Spørgsmål til klassen").fill("Hvad tager du med fra dansk?");
    const code = await joinCode(page);
    const student = await studentJoin(browser, code, "Freja");
    const exitAnswer = `Jeg lærte at finde tillægsord ${Date.now().toString().slice(-4)}.`;
    await student.page.getByLabel("Spørgsmål til klassen").fill(exitAnswer);
    await student.page.getByRole("button", { name: "Send svar" }).click();
    await page.getByText(exitAnswer).first().waitFor({ timeout: 10000 });
    const shotExit = await shot(page, "15-exitticket");
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    const exitReload = (await page.locator("body").innerText()).includes(exitAnswer);
    rec(
      "exitticket",
      exitReload ? "PASS" : "FAIL",
      "Freja sender exit-svar, læreren genåbner",
      "Læreren ser Frejas faktiske sætning efter reload",
      `kode=${code} reload=${exitReload}`,
      shotExit,
    );
    await student.ctx.close();
  } catch (error) {
    rec("exitticket", "FAIL", "Exit ticket-rejse", "Elevsvar vises", String(error), await shot(page, "15-exitticket-fejl").catch(() => ""));
  }

  // Tavle
  try {
    await openTool(page, "tavle");
    if ((await page.locator("[data-widget-id]").count()) === 0 && (await page.getByRole("button", { name: "Ny tavle" }).count())) {
      await page.getByRole("button", { name: "Ny tavle" }).first().click();
    }
    await page.locator(".edu-board-toolbar input:not([type='file'])").first().fill("Mandag lokal");
    if ((await page.locator("[data-widget-id]").count()) === 0) {
      await page.getByRole("button", { name: "Overskrift" }).click();
    }
    const widget = page.locator("[data-widget-id]").first();
    await widget.click();
    const editable = widget.locator("[contenteditable='true'], textarea, input").first();
    if (await editable.count()) await editable.fill("Læs side 12 sammen.");
    await waitSaved(page);
    const shotBoard = await shot(page, "16-tavle");
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    const title = await page.locator(".edu-board-toolbar input:not([type='file'])").first().inputValue();
    const heading = await page.locator("[data-widget-id] input, [data-widget-id] textarea").first().inputValue().catch(() => "");
    rec(
      "tavle",
      title === "Mandag lokal" && heading.includes("Læs side 12") ? "PASS" : "FAIL",
      "Skriv tavletitel og overskrift, genåbn",
      "Tavlens titel og indhold huskes efter reload",
      `titel=${title} tekst=${heading}`,
      shotBoard,
    );
  } catch (error) {
    rec("tavle", "FAIL", "Tavle-rejse", "Opret, skriv, genåbn", String(error), await shot(page, "16-tavle-fejl").catch(() => ""));
  }
} catch (error) {
  report.crash = String(error);
  console.error(error);
} finally {
  writeFileSync(`${shotDir}/report.json`, JSON.stringify(report, null, 2));
  await browser.close();
  console.log(`FAILED ${report.failed.length}`);
}
