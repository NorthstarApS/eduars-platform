import { chromium } from "playwright";
import pg from "pg";
import assert from "node:assert/strict";

const BASE = "http://127.0.0.1:4201";
const stamp = Date.now();
const email = `tools.fix.${stamp}@example.test`;
const password = "KontrolTest-42";
const className = `KTOOLS-${stamp}`;
const holdName = `Hold KONTROL-${stamp}`;
const students = ["Alma Kontrol", "Bertil Kontrol", "Carla Kontrol", "Dina Kontrol", "Emil Kontrol", "Freja Kontrol"];

async function waitSaved(page) {
  await page.getByText("Gemt", { exact: true }).waitFor({ timeout: 20000 });
}

async function groupSnapshot(page) {
  return page.locator(".edu-group").evaluateAll((nodes) =>
    nodes.map((node) =>
      [...node.querySelectorAll(".edu-chip")]
        .map((chip) => chip.textContent?.trim() ?? "")
        .filter(Boolean),
    ),
  );
}

const browser = await chromium.launch({ headless: true });
const teacher = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
const page = await teacher.newPage();
const result = { email, className, holdName };

try {
  await page.goto(`${BASE}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Opret konto" }).click();
  await page.getByLabel("Navn").fill("Værktøjslærer");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  const verify = page.locator("a[href*='verify'], a[href*='token'], a").filter({ hasText: /bekræft|Bekræft|link/i }).first();
  await verify.waitFor({ timeout: 10000 });
  const href = await verify.getAttribute("href");
  assert.ok(href, "missing verify url");
  await page.goto(href.startsWith("http") ? href : `${BASE}${href}`, { waitUntil: "networkidle" });

  await page.goto(`${BASE}/da-dk/konto/`, { waitUntil: "networkidle" });
  if (await page.getByRole("button", { name: "Log ind" }).count()) {
    await page.getByRole("button", { name: "Log ind" }).click();
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Adgangskode").fill(password);
    await page.getByRole("button", { name: "Fortsæt" }).click();
  }
  await page.getByText(email).waitFor({ timeout: 15000 });

  await page.goto(`${BASE}/da-dk/klasse/grupper/`, { waitUntil: "networkidle" });
  await page.locator(".edu-class-pill").click();
  await page.getByLabel("Klassenavn").fill(className);
  await page.locator("textarea").fill(students.join("\n"));
  await page.getByRole("button", { name: "Gem", exact: true }).click();
  await page.locator(".edu-class-pill").filter({ hasText: className }).waitFor();

  await page.getByRole("button", { name: "Antal grupper" }).click();
  const stepper = page.locator(".edu-stepper strong");
  for (let i = 0; i < 8; i++) {
    const current = Number((await stepper.innerText()).trim());
    if (current === 4) break;
    await page.locator(".edu-stepper button").nth(current < 4 ? 1 : 0).click();
  }
  await page.getByRole("button", { name: "Bland grupper" }).click();
  await page.locator(".edu-group").first().waitFor();

  const wanted = [
    ["Freja Kontrol", "Dina Kontrol"],
    ["Emil Kontrol", "Carla Kontrol"],
    ["Bertil Kontrol"],
    ["Alma Kontrol"],
  ];
  for (let g = 0; g < wanted.length; g++) {
    for (const name of wanted[g]) {
      const already = page.locator(".edu-group").nth(g).locator(".edu-chip").filter({ hasText: name });
      if (await already.count()) continue;
      await page.locator(".edu-chip").filter({ hasText: name }).first().click();
      await page.locator(".edu-group").nth(g).click();
    }
  }
  const savedGroups = await groupSnapshot(page);
  result.savedGroups = savedGroups;
  assert.deepEqual(
    savedGroups.map((group) => [...group].sort()),
    wanted.map((group) => [...group].sort()),
  );

  await page.getByLabel("Navn på sammensætningen").fill(holdName);
  await page.getByRole("button", { name: "Gem sammensætning" }).click();
  await page.getByRole("button", { name: `Genbrug: ${holdName}` }).waitFor();
  await waitSaved(page);

  await page.goto(`${BASE}/da-dk/klasse/tidstager/`, { waitUntil: "networkidle" });
  result.stationerRoleCount = await page.getByRole("button", { name: "Stationer" }).count();
  assert.equal(result.stationerRoleCount, 1, "Stationer must be a named button");
  await page.getByRole("button", { name: "Stationer" }).click();
  await page.locator(".edu-station-grid").waitFor();
  await page.waitForTimeout(700);
  const openTeams = await page.locator(".edu-station-card").evaluateAll((cards) =>
    cards.map((card) => [...card.querySelectorAll(".edu-station-team")][0]?.textContent ?? ""),
  );
  result.stationsOpen = openTeams;
  const openFlat = openTeams.join(" | ");
  for (const name of students) assert.match(openFlat, new RegExp(name), `open missing ${name}`);
  assert.equal((openFlat.match(/Carla Kontrol/g) || []).length, 1);
  assert.equal((openFlat.match(/Dina Kontrol/g) || []).length, 1);
  assert.match(openTeams[0], /Freja Kontrol/);
  assert.match(openTeams[0], /Dina Kontrol/);
  assert.match(openTeams[1], /Emil Kontrol/);
  assert.match(openTeams[1], /Carla Kontrol/);
  assert.match(openTeams[2], /Bertil Kontrol/);
  assert.match(openTeams[3], /Alma Kontrol/);
  result.stationsOpenHasSaved = true;

  await waitSaved(page);
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Stationer" }).click();
  await page.locator(".edu-station-grid").waitFor();
  await page.waitForTimeout(900);
  const reloadTeams = await page.locator(".edu-station-card").evaluateAll((cards) =>
    cards.map((card) => [...card.querySelectorAll(".edu-station-team")][0]?.textContent ?? ""),
  );
  result.stationsReload = reloadTeams;
  const reloadFlat = reloadTeams.join(" | ");
  for (const name of students) assert.match(reloadFlat, new RegExp(name), `reload missing ${name}`);
  assert.equal((reloadFlat.match(/Carla Kontrol/g) || []).length, 1);
  assert.equal((reloadFlat.match(/Dina Kontrol/g) || []).length, 1);
  assert.match(reloadTeams[0], /Freja Kontrol/);
  assert.match(reloadTeams[3], /Alma Kontrol/);

  await page.goto(`${BASE}/da-dk/klasse/pladsplan/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Gitter" }).first().click();
  await page.locator(".edu-chip").filter({ hasText: "Alma Kontrol" }).click();
  await page.locator(".edu-desk").first().click();
  const almaDesk = page.locator(".edu-desk").filter({ hasText: "Alma Kontrol" }).first();
  await almaDesk.waitFor();
  const box = await almaDesk.boundingBox();
  const other = await page.locator(".edu-desk").nth(4).boundingBox();
  assert.ok(box && other);
  await page.mouse.move(box.x + box.width / 2, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(other.x + other.width / 2, other.y + 20, { steps: 16 });
  await page.mouse.up();
  await waitSaved(page);
  result.seatingNameVisible = await page.locator(".edu-desk").filter({ hasText: "Alma Kontrol" }).evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + 18);
    return Boolean(top && (el === top || el.contains(top)));
  });
  assert.equal(result.seatingNameVisible, true, "moved occupied desk name is covered");
  await page.reload({ waitUntil: "networkidle" });
  await page.locator(".edu-desk").filter({ hasText: "Alma Kontrol" }).waitFor();
  result.seatingReloadName = await page.locator(".edu-desk").filter({ hasText: "Alma Kontrol" }).evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + 18);
    return Boolean(top && (el === top || el.contains(top)));
  });
  assert.equal(result.seatingReloadName, true, "Alma name covered after reload");

  await page.goto(`${BASE}/da-dk/klasse/klassequiz/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Ny quiz" }).click();
  await page.locator("form.edu-panel > label input").fill(`Kontrolquiz ${stamp}`);
  await page.locator("fieldset > input").first().fill("Hvad er 18 gange 3 plus 6?");
  const optionInputs = page.locator("fieldset label input:not([type='radio'])");
  await optionInputs.nth(0).fill("60");
  await optionInputs.nth(1).fill("54");
  await optionInputs.nth(2).fill("24");
  await optionInputs.nth(3).fill("18");
  await page.locator("form.edu-panel").getByRole("button", { name: "Gem", exact: true }).click();
  await page.getByRole("button", { name: "Spil" }).first().click();
  await page.locator(".edu-join-code").waitFor({ timeout: 15000 });
  const code = (await page.locator(".edu-join-code").innerText()).replace(/\s+/g, "");
  result.quizCode = code;
  const studentCtx = await browser.newContext();
  const student = await studentCtx.newPage();
  await student.goto(`${BASE}/deltag/${code}`, { waitUntil: "networkidle" });
  await student.locator("select").selectOption("da");
  await student.getByLabel("Kaldenavn").fill("ElevQuizFix");
  await student.getByRole("button", { name: "Deltag" }).click();
  await student.getByRole("button", { name: "60" }).click();
  await student.getByText("Svar sendt").waitFor();
  result.quizContrast = await student.getByRole("button", { name: "60" }).evaluate((el) => {
    const style = getComputedStyle(el);
    return { color: style.color, opacity: style.opacity, background: style.backgroundColor };
  });
  assert.equal(result.quizContrast.opacity, "1");
  await studentCtx.close();

  const client = new pg.Client({ connectionString: "postgres://127.0.0.1:5432/eduars_tools" });
  await client.connect();
  const snap = await client.query(
    `select s.state from workspace_snapshots s
     join workspaces w on w.id = s.workspace_id
     join "user" u on u.id = w.owner_user_id
     where u.email = $1`,
    [email],
  );
  await client.end();
  assert.equal(snap.rowCount, 1);
  const state = snap.rows[0].state;
  const cls = state.classes.find((c) => c.name === className);
  const idOf = (name) => cls.students.find((s) => s.name === name).id;
  result.db = {
    groups: (state.groups?.[cls.id] ?? []).map((group) => group.map((id) => cls.students.find((s) => s.id === id)?.name)),
    saved: state.groupSettings?.[cls.id]?.saved?.[0]?.name ?? null,
    stationPlan: state.stationPlans?.[cls.id]?.teamNames ?? null,
    seatingAlma: (state.seating?.[cls.id]?.desks ?? []).some((d) => d.studentId === idOf("Alma Kontrol")),
  };
  assert.deepEqual(
    result.db.groups.map((group) => [...group].sort()),
    wanted.map((group) => [...group].sort()),
  );
  assert.equal(result.db.saved, holdName);
  assert.deepEqual(
    result.db.stationPlan.map((group) => [...group].sort()),
    wanted.map((group) => [...group].sort()),
  );
  assert.equal(result.db.seatingAlma, true);

  console.log(JSON.stringify({ ok: true, result }, null, 2));
} catch (error) {
  const shot = `/tmp/tools-fix-fail-${stamp}.png`;
  await page.screenshot({ path: shot, fullPage: true }).catch(() => {});
  console.error(JSON.stringify({ ok: false, result, shot, error: String(error), stack: error?.stack }, null, 2));
  process.exitCode = 1;
} finally {
  await browser.close();
}
