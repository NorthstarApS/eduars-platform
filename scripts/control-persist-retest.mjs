import { chromium } from "playwright";
import { writeFileSync } from "node:fs";

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4188";
const stamp = Date.now();
const password = `Persist-${stamp}-Aa1`;
const email = `persist.${stamp}@example.test`;

async function registerVerifyLogin(page) {
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Opret konto" }).click();
  await page.getByLabel("Navn").fill("Persist Lærer");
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
  for (let i = 0; i < 10; i++) {
    if (await page.getByText(`Logget ind som ${email}`).count()) break;
    if (await page.getByText("Too many requests").count()) {
      await page.waitForTimeout(15000);
      await page.getByRole("button", { name: "Fortsæt" }).click();
    } else {
      await page.waitForTimeout(500);
    }
  }
  await page.getByText(`Logget ind som ${email}`).waitFor({ timeout: 15000 });
}

async function login(page) {
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Log ind" }).click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  for (let i = 0; i < 10; i++) {
    if (await page.getByText(`Logget ind som ${email}`).count()) break;
    if (await page.getByText("Too many requests").count()) {
      await page.waitForTimeout(15000);
      await page.getByRole("button", { name: "Fortsæt" }).click();
    } else {
      await page.waitForTimeout(500);
    }
  }
  await page.getByText(`Logget ind som ${email}`).waitFor({ timeout: 15000 });
}

const report = { email, checks: {} };
const browser = await chromium.launch({ channel: "chrome", headless: true });

try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await registerVerifyLogin(page);
  await page.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Min klasse" }).click();
  await page.getByLabel("Klassenavn").fill("8.P");
  await page.getByLabel(/Elever/).fill("Asta\nBo\nCille\nDina\nEmil");
  await page.getByRole("button", { name: "Gem" }).click();
  await page.getByRole("button", { name: "8.P", exact: true }).waitFor({ timeout: 10000 });

  await page.goto(`${base}/da-dk/klasse/grupper/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Bland grupper" }).click();
  await page.waitForTimeout(600);
  const groupsBefore = await page.locator(".edu-groups").innerText();

  await page.goto(`${base}/da-dk/klasse/tjekliste/`, { waitUntil: "networkidle" });
  await page.getByPlaceholder("Ny opgave").fill("Kontrolpunkt huskes");
  await page.getByRole("button", { name: "Tilføj punkt" }).click();
  await page.getByText("Kontrolpunkt huskes").waitFor({ timeout: 5000 });

  await page.goto(`${base}/da-dk/klasse/brainbreak/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Drej" }).click();
  await page.waitForTimeout(4200);
  const brainTitle = (await page.locator(".edu-stage h2").innerText()).trim();
  await page.locator("button.edu-star").click();
  const favBefore = await page.locator("button.edu-star").getAttribute("aria-pressed");

  await page.goto(`${base}/da-dk/klasse/videovisning/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Opsætning" }).click();
  await page.getByLabel("Titel").fill("Kontrolfilm 8.P");
  await page.getByLabel("YouTube-link").fill("https://www.youtube.com/watch?v=dQw4w9wgGcQ");
  await page.getByLabel("Titel").blur();
  await page.getByRole("button", { name: "Vis video" }).click();
  await page.getByText("Gemt").waitFor({ timeout: 15000 });
  await page.waitForTimeout(1200);

  const workspace = await (await page.request.get(`${base}/api/workspace`)).json();

  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Log ud på denne enhed" }).click();
  await ctx.close();

  const fresh = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page2 = await fresh.newPage();
  await login(page2);
  await page2.goto(`${base}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await page2.getByRole("button", { name: "8.P", exact: true }).waitFor({ timeout: 15000 });

  await page2.goto(`${base}/da-dk/klasse/grupper/`, { waitUntil: "networkidle" });
  await page2.waitForTimeout(800);
  const groupsAfter = await page2.locator(".edu-groups").innerText();
  await page2.screenshot({ path: "docs/screenshots/control-retest-grupper.png", fullPage: true });

  await page2.goto(`${base}/da-dk/klasse/tjekliste/`, { waitUntil: "networkidle" });
  const checklistAfter = await page2.locator("body").innerText();
  await page2.screenshot({ path: "docs/screenshots/control-retest-tjekliste.png", fullPage: true });

  await page2.goto(`${base}/da-dk/klasse/brainbreak/`, { waitUntil: "networkidle" });
  await page2.getByRole("button", { name: /Se liste/ }).click();
  await page2.getByRole("button", { name: brainTitle, exact: true }).click();
  const favAfter = await page2.locator("button.edu-star").getAttribute("aria-pressed");
  await page2.screenshot({ path: "docs/screenshots/control-retest-brain.png", fullPage: true });

  await page2.goto(`${base}/da-dk/klasse/videovisning/`, { waitUntil: "networkidle" });
  await page2.getByRole("button", { name: "Opsætning" }).click();
  const videoTitleAfter = await page2.getByLabel("Titel").inputValue();
  const videoLinkAfter = await page2.getByLabel("YouTube-link").inputValue();
  await page2.screenshot({ path: "docs/screenshots/control-retest-video.png", fullPage: true });

  const storageAfterLogin = await page2.evaluate(() => ({
    classroom: Boolean(localStorage.getItem("eduars.classroom.v1")),
    checklist: localStorage.getItem("eduars.checklist"),
    brain: localStorage.getItem("eduars.brain.fav"),
    video: localStorage.getItem("eduars.video"),
  }));

  report.checks = {
    classRestored: true,
    groupsBefore,
    groupsAfter,
    groupsSurvived: groupsAfter.includes("Gruppe") && groupsBefore.trim() === groupsAfter.trim(),
    checklistSurvived: /Kontrolpunkt huskes/.test(checklistAfter),
    brainTitle,
    favBefore,
    favAfter,
    brainFavSurvived: favAfter === "true",
    videoTitleAfter,
    videoLinkAfter,
    videoSurvived: videoTitleAfter === "Kontrolfilm 8.P" && videoLinkAfter.includes("dQw4w9wgGcQ"),
    workspaceHasSnapshot: workspace.hasSnapshot,
    storageAfterLogin,
  };
  await fresh.close();
} catch (error) {
  report.error = error instanceof Error ? error.stack : String(error);
} finally {
  await browser.close();
  writeFileSync("docs/control-persist-retest.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}
