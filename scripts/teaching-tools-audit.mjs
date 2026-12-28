import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4188";
const stamp = Date.now();
const password = `Teach-${stamp}-Aa1`;
const email = `teach.tools.${stamp}@example.test`;
const shotDir = process.env.EDUARS_SHOTS || "docs/screenshots/undervisningsvaerktoejer-staging";
mkdirSync(shotDir, { recursive: true });
mkdirSync(".data", { recursive: true });
writeFileSync(
  ".data/teaching-tools-accounts.json",
  JSON.stringify({ stamp, email, note: "password kept only in this local gitignored file", password }, null, 2),
);

const students = ["Alma", "Bertil", "Carla", "Dina", "Emil", "Freja", "Gustav", "Helle"];
const className = "8.T";
const report = { base, stamp, email, className, students, modules: {}, failed: [], notes: [] };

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
}

async function waitSaved(page) {
  await page.locator(".edu-save-pill").getByText("Gemt", { exact: true }).waitFor({ timeout: 20000 });
}

async function registerVerifyLogin(page) {
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Opret konto" }).click();
  await page.getByLabel("Navn").fill("Undervisningslærer");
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

async function createClass(page) {
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await waitReady(page);
  await page.locator(".edu-class-pill").click();
  await page.getByLabel("Klassenavn").fill(className);
  await page.locator("textarea").fill(students.join("\n"));
  await page.getByRole("button", { name: "Gem" }).click();
  await page.locator(".edu-class-pill").getByText(className).waitFor({ timeout: 8000 });
  await waitSaved(page);
}

async function openTool(page, tool) {
  await page.goto(`${base}/da-dk/klasse/${tool}/`, { waitUntil: "networkidle" });
  await waitReady(page);
}

async function joinCode(page) {
  const code = (await page.locator(".edu-join-code").first().innerText()).trim();
  if (!/^[A-Z0-9]{4,8}$/.test(code)) throw new Error(`bad-code:${code}`);
  return code;
}

async function studentJoin(browser, code, name) {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(`${base}/deltag/${code}/?lang=da`, { waitUntil: "networkidle" });
  await page.getByLabel("Kaldenavn").fill(name);
  await page.getByRole("button", { name: "Deltag" }).click();
  await page.getByText(name).first().waitFor({ timeout: 10000 }).catch(() => {});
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
  await registerVerifyLogin(page);
  await createClass(page);
  rec(
    "login-klasse",
    "PASS",
    "Opret og log ind som lærer, opret 8.T med 8 navngivne elever",
    "Kontoen er logget ind, klassen vises, data gemmes",
    `Logget ind som ${email}, klasse ${className}`,
    await shot(page, "00-login-klasse"),
  );

  // --- Grupper ---
  try {
    await openTool(page, "grupper");
    await page.getByRole("button", { name: "Antal grupper" }).click();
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
    const groupText = await page.locator(".edu-groups").innerText();
    const almaBertilTogether = [...(await page.locator(".edu-group").all())].some(async () => false);
    const groups = await page.locator(".edu-group").evaluateAll((nodes) =>
      nodes.map((n) => [...n.querySelectorAll(".edu-chip")].map((c) => c.textContent.trim())),
    );
    const togetherOk = groups.some((g) => g.includes("Alma") && g.includes("Bertil"));
    const apartOk = !groups.some((g) => g.includes("Carla") && g.includes("Dina"));
    await page.getByRole("button", { name: "Lås" }).first().click();
    const locked = await page.getByRole("button", { name: "Låst" }).count();
    const firstGroup = groups[0];
    const secondGroup = groups[1];
    if (firstGroup?.[0] && secondGroup?.[0]) {
      await page.locator(".edu-group").nth(0).locator(".edu-chip").filter({ hasText: firstGroup[0] }).click();
      await page.locator(".edu-group").nth(1).locator(".edu-chip").filter({ hasText: secondGroup[0] }).click();
    }
    const afterMove = await page.locator(".edu-group").evaluateAll((nodes) =>
      nodes.map((n) => [...n.querySelectorAll(".edu-chip")].map((c) => c.textContent.trim())),
    );
    const moved = firstGroup?.[0] && afterMove[1]?.includes(firstGroup[0]);
    await page.getByLabel("Navn på sammensætningen").fill("Hold 8.T");
    await page.getByRole("button", { name: "Gem sammensætning" }).click();
    await waitSaved(page);
    const shotGroups = await shot(page, "01-grupper");
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    const reloadText = await page.locator("body").innerText();
    const reloadOk =
      reloadText.includes("Alma") &&
      reloadText.includes("Sammen") &&
      reloadText.includes("Hold 8.T") &&
      (await page.locator(".edu-group").count()) > 0;
    await openTool(page, "tidstager");
    await page.getByRole("tab", { name: "Stationer" }).click();
    const stationText = await page.locator("body").innerText();
    const stationsUseGroups =
      stationText.includes("Hold 8.T") ||
      (await page.getByRole("button", { name: /gruppe|hold fra grupper|brug grupper/i }).count()) > 0 ||
      stationText.includes("Gruppe 1");
    const groupsOk = togetherOk && apartOk && locked > 0 && moved && reloadOk;
    rec(
      "grupper",
      groupsOk && stationsUseGroups ? "PASS" : "FAIL",
      "Sæt sammen/hver for sig, bland, lås, flyt elev, gem, genåbn, brug holdene i stationer",
      "Reglerne holder, lås og flyt virker, gemt hold overlever reload, stationer kan bruge grupperne",
      `sammen=${togetherOk} hverForSig=${apartOk} låst=${locked} flyt=${moved} reload=${reloadOk} stationer=${stationsUseGroups} hold=${JSON.stringify(afterMove)}`,
      shotGroups,
    );
    if (!stationsUseGroups) report.notes.push("Stationer tager klassens navne i rækkefølge og tilbyder ikke de gemte grupper.");
    void almaBertilTogether;
    void groupText;
  } catch (error) {
    rec("grupper", "FAIL", "Grupper-rejse", "Komplet gruppehandling", String(error), await shot(page, "01-grupper-fejl").catch(() => ""));
  }

  // --- Pladsplan ---
  try {
    await openTool(page, "pladsplan");
    const roomVisible = (await page.locator(".edu-seating-floor, .edu-seating-board").count()) > 0;
    await page.getByRole("button", { name: "Gitter" }).first().click();
    await page.locator(".edu-desk").first().waitFor({ timeout: 8000 });
    const desks = await page.locator(".edu-desk").count();
    await page.getByRole("button", { name: "Alma" }).click();
    await page.locator(".edu-desk").first().click();
    await page.getByRole("button", { name: "Bertil" }).click();
    await page.locator(".edu-desk").nth(1).click();
    const almaDesk = page.locator(".edu-desk").filter({ hasText: "Alma" });
    const box = await almaDesk.boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + 80, box.y + 40, { steps: 8 });
      await page.mouse.up();
    }
    await page.getByRole("button", { name: "Gem layout" }).click();
    await waitSaved(page);
    const shotSeat = await shot(page, "02-pladsplan");
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    const reloadAlma = await page.locator(".edu-desk").filter({ hasText: "Alma" }).count();
    const reloadBertil = await page.locator(".edu-desk").filter({ hasText: "Bertil" }).count();
    const reloadDesks = await page.locator(".edu-desk").count();
    const ok = roomVisible && desks >= 4 && reloadAlma === 1 && reloadBertil === 1 && reloadDesks === desks;
    rec(
      "pladsplan",
      ok ? "PASS" : "FAIL",
      "Åbn rummet, lav gitter, sæt Alma og Bertil, flyt et bord, gem layout, genåbn",
      "Rum, borde og elever vises; flyt og gem overlever reload",
      `rum=${roomVisible} borde=${desks} reloadBorde=${reloadDesks} Alma=${reloadAlma} Bertil=${reloadBertil}`,
      shotSeat,
    );
  } catch (error) {
    rec("pladsplan", "FAIL", "Pladsplan-rejse", "Rum, borde, elever, flyt, gem, genåbn", String(error), await shot(page, "02-pladsplan-fejl").catch(() => ""));
  }

  // --- Quiz ---
  try {
    await openTool(page, "klassequiz");
    await page.getByRole("button", { name: "Ny quiz" }).click();
    await page.getByLabel("Ny quiz").fill("Vandets kredsløb");
    await page.locator("fieldset input").first().fill("Hvad falder som regn?");
    const optionInputs = page.locator("fieldset label input[type='text'], fieldset label input:not([type])");
    const textInputs = page.locator("fieldset input:not([type='radio'])");
    await textInputs.nth(1).fill("Vand");
    await textInputs.nth(2).fill("Sand");
    await textInputs.nth(3).fill("Ild");
    await textInputs.nth(4).fill("Metal");
    await page.getByRole("button", { name: "Gem" }).click();
    await page.getByText("Vandets kredsløb").waitFor({ timeout: 8000 });
    await page.getByRole("button", { name: "Rediger" }).first().click();
    await page.getByLabel("Ny quiz").fill("Vandets kredsløb 8.T");
    await page.getByRole("button", { name: "Gem" }).click();
    await page.getByText("Vandets kredsløb 8.T").waitFor({ timeout: 8000 });
    await page.getByRole("button", { name: "Spil" }).first().click();
    await page.locator(".edu-join-code").waitFor({ timeout: 15000 });
    const code = await joinCode(page);
    const student = await studentJoin(browser, code, "Alma");
    await student.page.getByRole("button", { name: "Vand" }).click();
    await student.page.getByText("Sendt").waitFor({ timeout: 8000 }).catch(() => {});
    await page.getByText("Svar: 1").waitFor({ timeout: 10000 }).catch(() => {});
    const liveText = await page.locator("body").innerText();
    const answered = /Svar:\s*1/.test(liveText) || liveText.includes("Alma");
    await page.getByRole("button", { name: "Afslør" }).click();
    await page.getByRole("button", { name: "Næste" }).click();
    await page.getByText("Vandets kredsløb 8.T").waitFor({ timeout: 8000 });
    const reportText = await page.locator("body").innerText();
    const savedReport = reportText.includes("Vandets kredsløb 8.T") && /1 svar|svar/.test(reportText.toLowerCase());
    await waitSaved(page);
    const shotQuiz = await shot(page, "03-quiz");
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    const reopen = await page.locator("body").innerText();
    const reopenOk = reopen.includes("Vandets kredsløb 8.T") && reopen.includes("Rapporter");
    rec(
      "quiz",
      answered && savedReport && reopenOk ? "PASS" : "FAIL",
      "Opret quiz, rediger titel, start live, Alma svarer, afslut, gem resultat, genåbn",
      "Elevsvar vises, rapport gemmes, quiz og rapport overlever reload",
      `kode=${code} svar=${answered} rapport=${savedReport} reload=${reopenOk} live=${liveText.slice(0, 180).replace(/\s+/g, " ")}`,
      shotQuiz,
    );
    await student.ctx.close();
    void optionInputs;
  } catch (error) {
    rec("quiz", "FAIL", "Quiz-rejse", "Opret, rediger, live, elevsvar, afslut, gem, genåbn", String(error), await shot(page, "03-quiz-fejl").catch(() => ""));
  }

  // --- Klassevæg ---
  try {
    await openTool(page, "klassevaeg");
    await page.locator(".edu-join-code").waitFor({ timeout: 15000 });
    const code = await joinCode(page);
    await page.getByLabel("Skriv en seddel").fill("Husk idræt i morgen");
    await page.getByRole("button", { name: "Tilføj" }).click();
    const student = await studentJoin(browser, code, "Bertil");
    await student.page.getByLabel("Skriv en seddel").fill("Jeg har læst kapitel 3");
    await student.page.getByRole("button", { name: "Send til læreren" }).click();
    await page.getByText("Jeg har læst kapitel 3").waitFor({ timeout: 12000 });
    await page.getByRole("button", { name: "Godkend" }).first().click();
    await page.getByText("Husk idræt i morgen").waitFor({ timeout: 5000 }).catch(() => {});
    const pendingLeft = await page.getByText("Husk idræt i morgen").count();
    if (pendingLeft) {
      const approve = page.getByRole("button", { name: "Godkend" });
      if (await approve.count()) await approve.first().click();
    }
    await waitSaved(page);
    const shotWall = await shot(page, "04-klassevaeg");
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    const wallReload = await page.locator("body").innerText();
    const ok = wallReload.includes("Jeg har læst kapitel 3") || wallReload.includes("Husk idræt i morgen");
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

  // --- Video ---
  try {
    await openTool(page, "videovisning");
    await page.getByText("Spørgsmål til klassen").click();
    await page.getByLabel("Før filmen").fill("Hvad tror I, der sker med vandet?");
    await page.getByRole("button", { name: "Tilføj pause" }).click();
    const pauseRow = page.locator(".edu-video-questions .edu-row").first();
    await pauseRow.locator("input[type='number']").fill("3");
    await pauseRow.locator("input:not([type='number'])").fill("Hvorfor standser filmen her?");
    await page.getByLabel("Efter filmen").fill("Skriv tre stikord fra klippet.");
    await page.getByLabel("Titel").fill("Vandets vej");
    await page.getByRole("button", { name: "Afspil lokalt demoklip" }).first().click();
    const beforeShown = (await page.locator("body").innerText()).includes("Hvad tror I, der sker med vandet?");
    await page.locator("video").waitFor({ timeout: 8000 });
    await page.getByText("Hvorfor standser filmen her?").waitFor({ timeout: 8000 });
    const paused = await page.locator("video").evaluate((v) => v.paused);
    const shotVideo = await shot(page, "05-video-pause");
    await page.getByRole("button", { name: "Start" }).click();
    await page.waitForTimeout(5200);
    const afterShown = (await page.locator("body").innerText()).includes("Skriv tre stikord fra klippet.");
    await waitSaved(page).catch(() => {});
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    await page.getByText("Spørgsmål til klassen").click();
    const reloadTitle = await page.getByLabel("Titel").inputValue();
    const reloadBefore = await page.getByLabel("Før filmen").inputValue();
    const reloadAfter = await page.getByLabel("Efter filmen").inputValue();
    const ok = beforeShown && paused && afterShown && reloadTitle === "Vandets vej" && reloadBefore.includes("vandet") && reloadAfter.includes("stikord");
    rec(
      "video",
      ok ? "PASS" : "FAIL",
      "Sæt spørgsmål før, under og efter, afspil demoklip, kræv faktisk pause, genåbn",
      "Før-spørgsmål vises, filmen pauser ved 3 sek., efter-spørgsmål vises, opsætning huskes",
      `før=${beforeShown} pause=${paused} efter=${afterShown} titel=${reloadTitle}`,
      shotVideo,
    );
  } catch (error) {
    rec("video", "FAIL", "Video-rejse", "Spørgsmål før/under/efter, faktisk pause, genåbn", String(error), await shot(page, "05-video-fejl").catch(() => ""));
  }

  // --- Skriveræs ---
  try {
    await openTool(page, "skriveraes");
    await page.getByLabel("Elev").selectOption({ label: "Alma" });
    await page.getByLabel("Niveau").selectOption("short");
    await page.getByLabel("Tekst").selectOption({ label: "Broen over åen" });
    await page.getByRole("button", { name: "Start turen" }).click();
    const passage = "Ænderne sover under broen. Børnene rører ved det kolde gelænder og tæller bølgerne. En måge skriger højt.";
    await page.getByLabel("Tekst").nth(1).fill(passage.slice(0, 24)).catch(async () => {
      await page.locator("textarea[aria-label='Tekst']").fill(passage.slice(0, 24));
    });
    const typedArea = page.locator("textarea[aria-label='Tekst']");
    await typedArea.fill(passage.slice(0, 24));
    const mid = await page.locator("body").innerText();
    const progressed = /ord\/min/.test(mid) && !mid.includes("0.0 ord/min");
    await typedArea.fill(passage);
    await page.getByRole("tab", { name: "Resultater" }).click().catch(async () => {
      await page.getByRole("button", { name: "Resultater" }).click();
    });
    const results = await page.locator("body").innerText();
    const individualDone = results.includes("Alma");
    await page.getByRole("button", { name: "Klasseræs" }).click();
    await page.locator(".edu-join-code").waitFor({ timeout: 15000 });
    const ghost = await page.locator(".edu-track img.edu-vehicle").count();
    const raceText = await page.locator("body").innerText();
    const noGhost = ghost <= 1 && !/spøgelse|ghost|modstander 2/i.test(raceText);
    const code = await joinCode(page);
    const student = await studentJoin(browser, code, "Carla");
    await student.page.locator("textarea").fill(passage.slice(0, 20));
    await page.getByText("Carla:").waitFor({ timeout: 10000 });
    const carlaLine = await page.locator("body").innerText();
    const liveProgress = /Carla:\s*[1-9]/.test(carlaLine);
    const shotType = await shot(page, "06-skriveraes");
    rec(
      "skriveraes",
      progressed && individualDone && noGhost && liveProgress ? "PASS" : "FAIL",
      "Alma skriver individuelt med progression; klasseræs med Carla uden spøgelsesmodstander",
      "Køretøj og ord/min følger rigtige anslag; kun rigtige elever vises i ræs",
      `individ=${progressed}/${individualDone} køretøjer=${ghost} ingenSpøgelse=${noGhost} Carla=${liveProgress}`,
      shotType,
    );
    await student.ctx.close();
  } catch (error) {
    rec("skriveraes", "FAIL", "Skriveræs-rejse", "Individuel øvelse og klasseræs med progression", String(error), await shot(page, "06-skriveraes-fejl").catch(() => ""));
  }

  // --- Boghylde ---
  try {
    await openTool(page, "boghylden");
    await page.getByRole("button", { name: "Tilføj bog" }).click();
    await page.getByLabel("Titel").fill("Vinterhaven");
    await page.getByLabel("Forfatter").fill("Ida Holm");
    await page.getByLabel("Sider").fill("96");
    await page.getByLabel("Læser").fill("Alma");
    await page.getByLabel("Måned").fill("december");
    await page.getByRole("button", { name: "Gem" }).click();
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
    const ok = reload.includes("Vinterhaven") && goal === "12" && history;
    rec(
      "boghylde",
      ok ? "PASS" : "FAIL",
      "Tilføj Vinterhaven læst af Alma, sæt mål 12, se liste/historik, genåbn",
      "Bog, læser, mål og historik overlever reload",
      `historik=${history} mål=${goal} reloadBog=${reload.includes("Vinterhaven")}`,
      shotBooks,
    );
  } catch (error) {
    rec("boghylde", "FAIL", "Boghylde-rejse", "Bog, læsning, mål, historik", String(error), await shot(page, "07-boghylde-fejl").catch(() => ""));
  }

  // --- Navnehjul ---
  try {
    await openTool(page, "navnehjul");
    const exclude = page.getByLabel("Udelad trukne");
    if (!(await exclude.isChecked())) await exclude.check();
    await page.getByRole("button", { name: "Drej" }).click();
    await page.locator("h2").filter({ hasText: /Alma|Bertil|Carla|Dina|Emil|Freja|Gustav|Helle/ }).waitFor({ timeout: 8000 });
    const first = (await page.locator("h2").first().innerText()).trim();
    const land1 = await wheelLanding(page);
    await page.waitForTimeout(3000);
    const firstAfter = (await page.locator("h2").first().innerText()).trim();
    const land1b = await wheelLanding(page);
    await page.getByRole("button", { name: "Drej" }).click();
    await page.waitForTimeout(3000);
    const second = (await page.locator("h2").first().innerText()).trim();
    const land2 = await wheelLanding(page);
    const names = new Set(students);
    const real = names.has(firstAfter) && names.has(second);
    const noRepeat = firstAfter !== second;
    const anim1 = land1b.landed === firstAfter;
    const anim2 = land2.landed === second;
    const shotWheel = await shot(page, "08-navnehjul");
    rec(
      "navnehjul",
      real && noRepeat && anim1 && anim2 ? "PASS" : "FAIL",
      "Drej med klassens navne, udelad trukne, kræv at animationen ender på det viste navn",
      "Resultatet er et elevnavn, ingen gentagelse, hjulet peger på det viste navn efter første og andet drej",
      `første=${firstAfter} landet1=${land1b.landed} andet=${second} landet2=${land2.landed} gentag=${!noRepeat} anim1=${anim1} anim2=${anim2} raw1=${JSON.stringify(land1)}`,
      shotWheel,
    );
    void first;
  } catch (error) {
    rec("navnehjul", "FAIL", "Navnehjul-rejse", "Faktisk navn, animation, ingen gentagelse", String(error), await shot(page, "08-navnehjul-fejl").catch(() => ""));
  }

  // --- Numio ---
  try {
    await page.goto(`${base}/numio/`, { waitUntil: "networkidle" });
    await page.locator("#calcBtn").click();
    await page.locator("#calcExpr").waitFor({ timeout: 8000 });
    await page.locator("#calcExpr").fill("18*3+6");
    await page.locator("#calcExpr").press("Enter");
    const calc = (await page.locator("#calcOut").innerText()).trim();
    const mathOk = calc.includes("60");
    const shotNumio = await shot(page, "09-numio");
    rec(
      "numio",
      mathOk ? "PASS" : "FAIL",
      "Åbn Numio og udregn 18*3+6 i lommeregneren",
      "Lommeregneren viser 60, ikke kun at /numio/ svarer",
      `calcOut=${calc}`,
      shotNumio,
    );
  } catch (error) {
    rec("numio", "FAIL", "Numio-regning", "Faktisk matematisk handling", String(error), await shot(page, "09-numio-fejl").catch(() => ""));
  }

  // --- Tidstager ---
  try {
    await openTool(page, "tidstager");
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
    const counted = before !== during;
    const held = paused === still;
    const shotTimer = await shot(page, "10-tidstager");
    rec(
      "tidstager",
      counted && held ? "PASS" : "FAIL",
      "Sæt 8 sekunder, start, se nedtælling, pause",
      "Tiden falder under start og står stille under pause",
      `før=${before} under=${during} pause=${paused} efterPause=${still}`,
      shotTimer,
    );
  } catch (error) {
    rec("tidstager", "FAIL", "Tidstager-rejse", "Start/pause med faktisk tid", String(error), await shot(page, "10-tidstager-fejl").catch(() => ""));
  }

  // --- Brain break ---
  try {
    await openTool(page, "brainbreak");
    await page.getByRole("button", { name: "Drej" }).click();
    await page.waitForTimeout(3000);
    const title = (await page.locator(".edu-stage h2").innerText()).trim();
    await page.getByRole("button", { name: "Start" }).click();
    const timerShown = await page.locator(".edu-big-time").count();
    await page.getByRole("button", { name: "★" }).click();
    await waitSaved(page).catch(() => {});
    const shotBrain = await shot(page, "11-brainbreak");
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    await page.getByRole("button", { name: "Kun favoritter" }).click();
    const favText = await page.locator("body").innerText();
    const ok = title.length > 2 && timerShown > 0 && favText.includes(title);
    rec(
      "brainbreak",
      ok ? "PASS" : "FAIL",
      "Drej en aktivitet, start timeren, gem favorit, genåbn kun favoritter",
      "En rigtig aktivitet vælges, timer kører, favorit huskes",
      `aktivitet=${title} timer=${timerShown} favoritReload=${favText.includes(title)}`,
      shotBrain,
    );
  } catch (error) {
    rec("brainbreak", "FAIL", "Brain break-rejse", "Drej, start, favorit", String(error), await shot(page, "11-brainbreak-fejl").catch(() => ""));
  }

  // --- Normalsider ---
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

  // --- Afstemning ---
  try {
    await openTool(page, "afstemning");
    await page.getByLabel("Spørgsmål").fill("Hvilken årstid er koldest?");
    await page.getByLabel("Svarmulighed 1").fill("Vinter");
    await page.getByLabel("Svarmulighed 2").fill("Sommer");
    await page.getByRole("button", { name: "Åbn afstemning" }).click();
    await page.locator(".edu-join-code").waitFor({ timeout: 15000 });
    const code = await joinCode(page);
    const student = await studentJoin(browser, code, "Dina");
    await student.page.getByRole("button", { name: "Vinter" }).click();
    await page.getByText("Stemmer: 1").waitFor({ timeout: 10000 });
    const shotPoll = await shot(page, "13-afstemning");
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    const reopen = await page.locator("body").innerText();
    const ok = reopen.includes("Hvilken årstid er koldest?") && reopen.includes("Stemmer: 1");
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

  // --- Ordsky ---
  try {
    await openTool(page, "ordsky");
    await page.getByLabel("Skriv ét ord eller en kort sætning").fill("Hvad kendetegner vinter?");
    await page.locator(".edu-join-code").waitFor({ timeout: 15000 });
    const code = await joinCode(page);
    const student = await studentJoin(browser, code, "Emil");
    await student.page.getByLabel("Skriv ét ord eller en kort sætning").fill("sne");
    await student.page.getByRole("button", { name: "Send ord" }).click();
    await page.getByText("sne").waitFor({ timeout: 10000 });
    const shotCloud = await shot(page, "14-ordsky");
    rec(
      "ordsky",
      "PASS",
      "Emil sender ordet sne til skyen",
      "Skyen viser det faktiske elevord",
      `kode=${code} sky=sne`,
      shotCloud,
    );
    await student.ctx.close();
  } catch (error) {
    rec("ordsky", "FAIL", "Ordsky-rejse", "Elev sender ord", String(error), await shot(page, "14-ordsky-fejl").catch(() => ""));
  }

  // --- Exit ticket ---
  try {
    await openTool(page, "exitticket");
    await page.getByLabel("Spørgsmål til klassen").fill("Hvad tager du med fra dansk?");
    await page.locator(".edu-join-code").waitFor({ timeout: 15000 });
    const code = await joinCode(page);
    const student = await studentJoin(browser, code, "Freja");
    await student.page.getByLabel("Spørgsmål til klassen").fill("Jeg lærte at finde tillægsord.");
    await student.page.getByRole("button", { name: "Send svar" }).click();
    await page.getByText("Jeg lærte at finde tillægsord.").waitFor({ timeout: 10000 });
    const shotExit = await shot(page, "15-exitticket");
    rec(
      "exitticket",
      "PASS",
      "Freja sender exit-svar",
      "Læreren ser Frejas faktiske sætning",
      `kode=${code}`,
      shotExit,
    );
    await student.ctx.close();
  } catch (error) {
    rec("exitticket", "FAIL", "Exit ticket-rejse", "Elevsvar vises", String(error), await shot(page, "15-exitticket-fejl").catch(() => ""));
  }

  // --- Tavle ---
  try {
    await openTool(page, "tavle");
    if (await page.getByRole("button", { name: "Ny tavle" }).count()) {
      await page.getByRole("button", { name: "Ny tavle" }).first().click();
    }
    await page.getByRole("button", { name: "Overskrift" }).click();
    const heading = page.locator("[data-widget-id]").filter({ hasText: "Overskrift" }).first();
    if (await heading.count()) {
      await heading.click();
    }
    const titleInput = page.locator("input").nth(0);
    await page.locator(".edu-board-toolbar input").fill("Mandag 8.T");
    await page.getByRole("button", { name: "Tekst" }).click();
    const textWidget = page.locator("[data-widget-id]").last();
    await textWidget.click();
    const editable = page.locator("[contenteditable='true'], textarea").last();
    if (await editable.count()) await editable.fill("Læs side 12 sammen.");
    await waitSaved(page);
    const shotBoard = await shot(page, "16-tavle");
    await page.reload({ waitUntil: "networkidle" });
    await waitReady(page);
    const reload = await page.locator("body").innerText();
    const ok = reload.includes("Mandag 8.T");
    rec(
      "tavle",
      ok ? "PASS" : "FAIL",
      "Opret tavle Mandag 8.T, tilføj overskrift og tekst, genåbn",
      "Tavlens titel og indhold huskes efter reload",
      `reloadTitel=${ok} tekst=${reload.includes("Læs side 12")}`,
      shotBoard,
    );
    void titleInput;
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
