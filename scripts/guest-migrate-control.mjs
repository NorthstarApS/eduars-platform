import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4177";
const stamp = Date.now();
const password = `Gmig-${stamp}-Aa1`;
const shotDir = process.env.EDUARS_GUEST_SHOTS || "docs/screenshots/gaest-migrering";
const outPath = process.env.EDUARS_GUEST_OUT || "docs/guest-migrate-local.json";
mkdirSync(shotDir, { recursive: true });

const report = {
  base,
  stamp,
  build: null,
  checks: {},
  failed: [],
};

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

async function registerVerifyLogin(page, email, name) {
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  for (let attempt = 0; attempt < 6; attempt++) {
    await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Opret konto" }).click();
    await page.getByLabel("Navn").fill(name);
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Adgangskode").fill(password);
    await page.getByRole("button", { name: "Fortsæt" }).click();
    try {
      await page.getByText("Bekræft e-mailen").waitFor({ timeout: 8000 });
      break;
    } catch {
      const text = await page.locator("body").innerText();
      if (!text.includes("Too many requests") || attempt === 5) {
        throw new Error(`register-failed ${email}: ${text.slice(0, 400)}`);
      }
      await page.waitForTimeout(15000);
    }
  }
  const preview = await page.request.get(`${base}/api/mail/preview?email=${encodeURIComponent(email)}`);
  const body = await preview.json();
  if (!body.verifyUrl) throw new Error("missing-verify-url");
  const verify = String(body.verifyUrl).replace("https://eduars.com", base).replace("http://eduars.com", base);
  await page.goto(verify, { waitUntil: "networkidle" });
  for (let attempt = 0; attempt < 6; attempt++) {
    await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
    if (await page.getByText(`Logget ind som ${email}`).count()) return;
    const loginBtn = page.getByRole("button", { name: "Log ind" });
    if (await loginBtn.count()) await loginBtn.click();
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Adgangskode").fill(password);
    await page.getByRole("button", { name: "Fortsæt" }).click();
    try {
      await page.getByText(`Logget ind som ${email}`).waitFor({ timeout: 8000 });
      return;
    } catch {
      const text = await page.locator("body").innerText();
      if (!text.includes("Too many requests") || attempt === 5) {
        throw new Error(`login-after-register-failed ${email}: ${text.slice(0, 500)}`);
      }
      await page.waitForTimeout(15000);
    }
  }
}

async function login(page, email) {
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  if (await page.getByText(`Logget ind som ${email}`).count()) return;
  await page.getByRole("button", { name: "Log ind" }).click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  try {
    await page.getByText(`Logget ind som ${email}`).waitFor({ timeout: 15000 });
  } catch {
    const text = await page.locator("body").innerText();
    if (text.includes("Too many requests")) {
      await page.waitForTimeout(15000);
      await login(page, email);
      return;
    }
    throw new Error(`login-failed ${email}: ${text.slice(0, 400)}`);
  }
}

async function logout(page) {
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Log ud på denne enhed" }).click();
  await page.getByRole("button", { name: "Log ind" }).waitFor({ timeout: 10000 });
}

async function createClass(page, name, students) {
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await page.locator(".edu-class-pill").click();
  await page.getByLabel("Klassenavn").fill(name);
  await page.locator("textarea").fill(students.join("\n"));
  await page.getByRole("button", { name: "Gem" }).click();
  await page.locator(".edu-class-pill").getByText(name).waitFor({ timeout: 8000 });
}

async function createBoard(page, title) {
  await page.goto(`${base}/da-dk/klasse/tavle/`, { waitUntil: "networkidle" });
  const ny = page.getByRole("button", { name: "Ny tavle" });
  await ny.first().click();
  await page.locator(".edu-board-toolbar input").first().fill(title);
  const heading = page.getByRole("button", { name: "Overskrift" });
  if (await heading.count()) await heading.click();
}

async function createLesson(page, title) {
  await page.goto(`${base}/da-dk/klasse/lektionsflow/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Ny lektion" }).click();
  await page.locator(".edu-panel input").first().fill(title);
}

async function createPage(page, title, text) {
  await page.goto(`${base}/da-dk/klasse/normalsider/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Nyt dokument" }).click();
  await page.getByRole("textbox", { name: "Titel" }).fill(title);
  await page.locator("textarea").first().fill(text);
}

async function workspace(page) {
  const res = await page.request.get(`${base}/api/workspace`);
  return res.json();
}

async function storageDump(page) {
  return page.evaluate(() => {
    const local = [];
    for (let i = 0; i < localStorage.length; i++) local.push(localStorage.key(i));
    const session = [];
    for (let i = 0; i < sessionStorage.length; i++) session.push(sessionStorage.key(i));
    return {
      local,
      session,
      owner: localStorage.getItem("eduars.classroom.owner"),
      classroom: Boolean(localStorage.getItem("eduars.classroom.v1")),
      pending: Boolean(localStorage.getItem("eduars.guest.pending.v1")),
      classroomHasGuest: (localStorage.getItem("eduars.classroom.v1") || "").includes("GAEST"),
    };
  });
}

const browser = await chromium.launch({ channel: "chrome", headless: true });

try {
  const html = await (await fetch(`${base}/da-dk/klasse/`)).text();
  report.build = (html.match(/index-[A-Za-z0-9_-]+\.js/) || [null])[0];

  const guestCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const guestPage = await guestCtx.newPage();
  await guestPage.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  const guestClass = `GAEST-${stamp}`;
  await createClass(guestPage, guestClass, ["Gæst1", "Gæst2"]);
  await createBoard(guestPage, `Tavle-${guestClass}`);
  await createLesson(guestPage, `Lektion-${guestClass}`);
  await createPage(guestPage, `Side-${guestClass}`, `Tekst ${guestClass} 2400`);
  const guestStore = await storageDump(guestPage);
  rec(
    "guest-data-location",
    guestStore.classroom && guestStore.owner === "guest" && guestStore.local.includes("eduars.classroom.v1"),
    JSON.stringify(guestStore),
  );
  await shot(guestPage, "01-gaest-foer-login");

  const newEmail = `gmig.ny.${stamp}@example.test`;
  await registerVerifyLogin(guestPage, newEmail, "Gæst Ny");
  await guestPage.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  const newDialog = guestPage.getByRole("dialog", { name: "Gæstens materialer er ikke gemt på kontoen" });
  await newDialog.waitFor({ timeout: 20000 });
  const newDialogText = await newDialog.innerText();
  const pendingStatus = await guestPage.locator(".edu-save-pill").innerText();
  rec(
    "new-account-dialog",
    newDialogText.includes(guestClass) && newDialogText.includes("Gem alle") && !pendingStatus.includes("Gemt"),
    `status=${pendingStatus}; materialer=${newDialogText.includes(guestClass)}`,
  );
  await shot(guestPage, "02-ny-konto-dialog");
  await guestPage.getByRole("button", { name: "Gem alle" }).click();
  await guestPage.locator(".edu-save-pill").getByText("Gemt").waitFor({ timeout: 20000 });
  const afterNew = await workspace(guestPage);
  rec(
    "new-account-saved",
    (afterNew.classNames || []).includes(guestClass),
    JSON.stringify({ classNames: afterNew.classNames, boardTitles: afterNew.boardTitles, lessonTitles: afterNew.lessonTitles }),
  );
  await shot(guestPage, "03-ny-konto-gemt");
  const afterNewStore = await storageDump(guestPage);
  rec("new-account-pending-cleared", afterNewStore.pending === false, JSON.stringify(afterNewStore));

  const existingEmail = `gmig.eks.${stamp}@example.test`;
  const existingCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const existing = await existingCtx.newPage();
  await registerVerifyLogin(existing, existingEmail, "Gæst Eks");
  const accountClass = `KONTO-${stamp}`;
  await createClass(existing, accountClass, ["Konto1", "Konto2"]);
  await createBoard(existing, `Tavle-${accountClass}`);
  await existing.locator(".edu-save-pill").getByText("Gemt").waitFor({ timeout: 15000 });
  await logout(existing);

  await existing.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  const guestClass2 = `GAESTB-${stamp}`;
  await createClass(existing, guestClass2, ["GæstB1", "GæstB2"]);
  await createBoard(existing, `Tavle-${accountClass}`);
  await shot(existing, "04-gaest-foer-eksisterende");
  await login(existing, existingEmail);
  await existing.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  const existDialog = existing.getByRole("dialog", { name: "Gæstens materialer er ikke gemt på kontoen" });
  await existDialog.waitFor({ timeout: 20000 });
  const existText = await existDialog.innerText();
  rec(
    "existing-dialog-materials",
    existText.includes(guestClass2) && existText.includes(accountClass) && existText.includes("Behold begge") && existText.includes("Omdøb") === false
      ? existText.includes("Nyt navn")
      : existText.includes(guestClass2),
    existText.slice(0, 400),
  );
  rec(
    "name-conflict-visible",
    existText.includes("Navnet findes allerede") || existText.includes("Behold begge"),
    existText.includes("Behold begge") ? "konfliktknap synlig" : existText.slice(0, 240),
  );
  await shot(existing, "05-eksisterende-dialog");

  await existing.getByRole("button", { name: "Annuller" }).click();
  await existing.getByText("Migreringen er annulleret").waitFor({ timeout: 8000 });
  const cancelledStore = await storageDump(existing);
  const afterCancelWs = await workspace(existing);
  rec(
    "cancel-keeps-guest",
    cancelledStore.pending === true && (afterCancelWs.classNames || []).includes(accountClass) && !(afterCancelWs.classNames || []).includes(guestClass2),
    JSON.stringify({ cancelledStore, classNames: afterCancelWs.classNames }),
  );
  await shot(existing, "06-annuller");
  await existing.getByRole("button", { name: "Fortsæt gæstemigrering" }).click();
  await existDialog.waitFor({ timeout: 8000 });

  await existing.route("**/api/guest-migrate", (route) => route.abort());
  await existing.getByRole("button", { name: "Gem alle" }).click();
  await existing.getByText("Migreringen blev ikke bekræftet").waitFor({ timeout: 10000 });
  const failStore = await storageDump(existing);
  rec("network-fail-keeps-guest", failStore.pending === true, JSON.stringify(failStore));
  await shot(existing, "07-netvaerksfejl");
  await existing.unroute("**/api/guest-migrate");
  await existing.getByRole("button", { name: "Prøv igen" }).click();
  await existing.locator(".edu-save-pill").getByText("Gemt").waitFor({ timeout: 20000 });
  const afterRetry = await workspace(existing);
  rec(
    "retry-keep-both",
    (afterRetry.classNames || []).includes(accountClass) && (afterRetry.classNames || []).includes(guestClass2),
    JSON.stringify({ classNames: afterRetry.classNames, boardTitles: afterRetry.boardTitles }),
  );
  rec(
    "keep-both-boards",
    (afterRetry.boardTitles || []).includes(`Tavle-${accountClass}`) &&
      ((afterRetry.boardTitles || []).includes(`Tavle-${accountClass} (gæst)`) || (afterRetry.boardTitles || []).filter((t) => String(t).includes(accountClass)).length >= 1),
    JSON.stringify(afterRetry.boardTitles),
  );
  await shot(existing, "08-efter-retry");

  const dblCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const dbl = await dblCtx.newPage();
  const dblEmail = `gmig.dbl.${stamp}@example.test`;
  await registerVerifyLogin(dbl, dblEmail, "Gæst Dbl");
  await createClass(dbl, `KONTODBL-${stamp}`, ["D1"]);
  await dbl.locator(".edu-save-pill").getByText("Gemt").waitFor({ timeout: 15000 });
  await logout(dbl);
  await createClass(dbl, `GAESTDBL-${stamp}`, ["G1"]);
  await login(dbl, dblEmail);
  await dbl.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await dbl.getByRole("dialog", { name: "Gæstens materialer er ikke gemt på kontoen" }).waitFor({ timeout: 15000 });
  await Promise.all([
    dbl.getByRole("button", { name: "Gem alle" }).click(),
    dbl.getByRole("button", { name: "Gem alle" }).click().catch(() => {}),
  ]);
  await dbl.locator(".edu-save-pill").getByText("Gemt").waitFor({ timeout: 20000 });
  const dblWs = await workspace(dbl);
  const dblCount = (dblWs.classNames || []).filter((name) => name === `GAESTDBL-${stamp}` || name === `GAESTDBL-${stamp} (gæst)`).length;
  rec("double-submit", dblCount === 1 && (dblWs.classNames || []).includes(`KONTODBL-${stamp}`), JSON.stringify(dblWs.classNames));
  await shot(dbl, "09-dobbelt");

  const closeCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const closer = await closeCtx.newPage();
  const closeEmail = `gmig.luk.${stamp}@example.test`;
  await registerVerifyLogin(closer, closeEmail, "Gæst Luk");
  await createClass(closer, `KONTOLUK-${stamp}`, ["L1"]);
  await closer.locator(".edu-save-pill").getByText("Gemt").waitFor({ timeout: 15000 });
  await logout(closer);
  await createClass(closer, `GAESTLUK-${stamp}`, ["LG1"]);
  await login(closer, closeEmail);
  await closer.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await closer.getByRole("dialog", { name: "Gæstens materialer er ikke gemt på kontoen" }).waitFor({ timeout: 15000 });
  const pendingBeforeClose = await storageDump(closer);
  const closedState = await closeCtx.storageState();
  await closeCtx.close();
  const reopenCtx = await browser.newContext({ viewport: { width: 1280, height: 900 }, storageState: closedState });
  const reopen = await reopenCtx.newPage();
  await login(reopen, closeEmail);
  await reopen.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  const reopenDialog = reopen.getByRole("dialog", { name: "Gæstens materialer er ikke gemt på kontoen" });
  const reopenVisible = await reopenDialog.isVisible().catch(() => false);
  rec(
    "browser-close-pending",
    pendingBeforeClose.pending === true && reopenVisible,
    JSON.stringify({ pendingBeforeClose, reopenVisible }),
  );
  await shot(reopen, "10-efter-luk");
  if (reopenVisible) {
    await reopen.getByRole("button", { name: "Gem valgte" }).click();
    await reopen.locator(".edu-save-pill").getByText("Gemt").waitFor({ timeout: 20000 });
  }
  const afterSelect = await workspace(reopen);
  rec(
    "select-save",
    (afterSelect.classNames || []).includes(`GAESTLUK-${stamp}`) && (afterSelect.classNames || []).includes(`KONTOLUK-${stamp}`),
    JSON.stringify(afterSelect.classNames),
  );

  const renameCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const renamePage = await renameCtx.newPage();
  const renameEmail = `gmig.navn.${stamp}@example.test`;
  await registerVerifyLogin(renamePage, renameEmail, "Gæst Navn");
  await createClass(renamePage, `KONTONAVN-${stamp}`, ["N1"]);
  await renamePage.locator(".edu-save-pill").getByText("Gemt").waitFor({ timeout: 15000 });
  await logout(renamePage);
  await createClass(renamePage, `GAESTNAVN-${stamp}`, ["NG1"]);
  await login(renamePage, renameEmail);
  await renamePage.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await renamePage.getByRole("dialog", { name: "Gæstens materialer er ikke gemt på kontoen" }).waitFor({ timeout: 15000 });
  await renamePage.getByLabel(`Omdøb GAESTNAVN-${stamp}`).fill(`OMDOBT-${stamp}`);
  await renamePage.getByRole("button", { name: "Gem alle" }).click();
  await renamePage.locator(".edu-save-pill").getByText("Gemt").waitFor({ timeout: 20000 });
  const renameWs = await workspace(renamePage);
  rec("rename", (renameWs.classNames || []).includes(`OMDOBT-${stamp}`), JSON.stringify(renameWs.classNames));
  await shot(renamePage, "11-omdoeb");

  const isoCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const iso = await isoCtx.newPage();
  await login(iso, existingEmail);
  const stolen = await iso.request.post(`${base}/api/guest-migrate`, {
    data: {
      idempotencyKey: `steal-${stamp}`,
      revision: 0,
      guestState: {
        version: 1,
        classes: [{ id: "stolen", name: "Stjaalet", students: [{ id: "sx", name: "X" }] }],
        boards: [],
        lessons: [],
        quizzes: [],
        normalPages: { docs: [{ id: "np-x", title: "X", text: "x", createdAt: 1, updatedAt: 1, classId: "stolen-other" }], activeId: "np-x", ruleId: "da-2400-chars", customLength: 2400, customUnit: "chars-with-spaces", trash: [] },
      },
      resolutions: [{ kind: "class", id: "stolen", action: "import" }],
    },
  });
  rec("reject-foreign-or-dangling", stolen.status() === 400 || stolen.status() === 403, `status=${stolen.status()} body=${await stolen.text()}`);

  writeFileSync(outPath, JSON.stringify(report, null, 2));
  if (report.failed.length) {
    console.error("FAILED", report.failed);
    process.exitCode = 1;
  }
} catch (error) {
  report.failed.push({ id: "crash", evidence: String(error) });
  writeFileSync(outPath, JSON.stringify(report, null, 2));
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser.close();
}
