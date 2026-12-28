import assert from "node:assert/strict";
import { chromium } from "playwright";
import pg from "pg";

const BASE = process.env.EDUARS_BASE || "http://127.0.0.1:4588";
const OUT = process.env.DND_REPORT_DIR || "/mnt/ai-data2/eduars/reports/dnd/phase2";
const stamp = Date.now();
const email = `dnd.e2e.${stamp}@example.test`;
const password = `DndE2e-${stamp}-Aa1!`;
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function getVerifyUrl(toEmail) {
  for (let i = 0; i < 24; i++) {
    const res = await pool.query(
      "SELECT body FROM mail_outbox WHERE to_email = $1 AND body LIKE '%http%' ORDER BY created_at DESC LIMIT 5",
      [toEmail],
    );
    for (const row of res.rows) {
      const m = String(row.body).match(/https?:\/\/[^\s"'<>]+/);
      if (m) return m[0];
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("verify-url-not-found");
}

async function login(page) {
  await page.goto(`${BASE}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Log ind" }).click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  await page.getByText(`Logget ind som ${email}`).waitFor({ timeout: 15000 });
}

async function pointerDrag(page, fromBox, toX, toY, pointerType = "mouse") {
  const startX = fromBox.x + fromBox.width / 2;
  const startY = fromBox.y + fromBox.height / 2;
  if (pointerType === "mouse") {
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + (toX - startX) * 0.5, startY + (toY - startY) * 0.5, { steps: 6 });
    await page.mouse.move(toX, toY, { steps: 6 });
    await page.mouse.up();
    return;
  }
  // Synthesize real PointerEvent sequence with pointerType: "touch"
  await page.evaluate(
    ({ sx, sy, ex, ey }) => {
      const target = document.elementFromPoint(sx, sy);
      if (!target) throw new Error("touch-target-not-found");
      const fire = (el, type, x, y, buttons) => {
        el.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            composed: true,
            pointerId: 42,
            pointerType: "touch",
            isPrimary: true,
            clientX: x,
            clientY: y,
            buttons,
            button: 0,
          }),
        );
      };
      fire(target, "pointerdown", sx, sy, 1);
      for (let i = 1; i <= 6; i++) {
        const t = i / 6;
        fire(window, "pointermove", sx + (ex - sx) * t, sy + (ey - sy) * t, 1);
      }
      fire(window, "pointerup", ex, ey, 0);
    },
    { sx: startX, sy: startY, ex: toX, ey: toY },
  );
}

const results = {};
const browser = await chromium.launch({ headless: true });

try {
  // === 1. Register, verify via mail_outbox, login & create class 6.B ===
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();

  await page.goto(`${BASE}/da-dk/konto/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Opret konto" }).click();
  await page.getByLabel("Navn").fill("DnD Lærer");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Adgangskode").fill(password);
  await page.getByRole("button", { name: "Fortsæt" }).click();
  await page.getByText("Bekræft e-mailen").waitFor({ timeout: 15000 });
  const verifyUrl = await getVerifyUrl(email);
  await page.goto(verifyUrl, { waitUntil: "networkidle" });
  await login(page);

  await page.goto(`${BASE}/da-dk/klasse/`, { waitUntil: "networkidle" });
  await page.locator(".edu-class-pill").first().click();
  await page.getByLabel("Klassenavn").fill("6.B");
  await page.getByLabel(/Elever/).fill("Alma\nBirk\nClara\nDarius\nEmil\nFreja\nGustav\nHannah\nIda\nJonas\nKlara\nLiam");
  await page.getByRole("button", { name: "Gem" }).click();
  await page.getByRole("button", { name: "6.B", exact: true }).waitFor({ timeout: 10000 });
  await page.waitForTimeout(800);
  results.authAndClass = "PASS";

  // === 2. Eduars Board: favorites, palette drag, move, resize, undo/redo, keyboard, touch, zoom ===
  await page.goto(`${BASE}/da-dk/klasse/tavle/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);

  const emptyBoardBtn = page.locator(".edu-empty-clay button.edu-btn-primary");
  if (await emptyBoardBtn.isVisible().catch(() => false)) { await emptyBoardBtn.click(); await page.waitForTimeout(400); }
  // Open palette if not already visible on desktop
  const paletteToggle = page.locator("[data-palette-toggle]").first();
  if (await paletteToggle.isVisible().catch(() => false)) {
    await paletteToggle.click();
    await page.waitForTimeout(200);
  }

  // Test widget favorites (RC1-QA bug fix): star timer and dice
  const timerStar = page.locator('.edu-palette-item[data-widget-type="timer"] .edu-palette-star');
  const diceStar = page.locator('.edu-palette-item[data-widget-type="dice"] .edu-palette-star');
  await timerStar.click();
  await diceStar.click();
  await page.waitForTimeout(200);
  assert.equal(await timerStar.getAttribute("aria-pressed"), "true", "timer star should be pressed");
  assert.equal(await diceStar.getAttribute("aria-pressed"), "true", "dice star should be pressed");

  // Switch to Favorites tab and verify both appear
  await page.getByRole("tab", { name: /Favoritter/i }).click();
  await page.waitForTimeout(200);
  assert.equal(await page.locator('.edu-palette-item[data-widget-type="timer"]').count(), 1, "timer in favorites tab");
  assert.equal(await page.locator('.edu-palette-item[data-widget-type="dice"]').count(), 1, "dice in favorites tab");
  results.boardFavoritesUi = "PASS";

  // Drag timer widget from palette directly onto board canvas
  const initialWidgetCount = await page.locator(".edu-widget").count();
  const timerTileBox = await page.locator('.edu-palette-item[data-widget-type="timer"] .edu-dock-btn').boundingBox();
  const canvasBox = await page.locator(".edu-board-canvas").boundingBox();
  assert.ok(timerTileBox && canvasBox, "palette tile and canvas boxes exist");
  console.log({ timerTileBox, canvasBox });
  await pointerDrag(page, timerTileBox, canvasBox.x + canvasBox.width * 0.65, canvasBox.y + Math.min(canvasBox.height * 0.35, 260), "mouse");
  await page.waitForTimeout(300);
  assert.equal(await page.locator(".edu-widget").count(), initialWidgetCount + 1, "drag from palette added widget");
  results.boardPaletteDrag = "PASS";

  // Verify timer widget moved with mouse drag + undo/redo
  const timerWidget = page.locator('.edu-widget[data-type="timer"]').last();
  const beforeDragLeft = await timerWidget.evaluate((el) => parseFloat(getComputedStyle(el).left));
  const timerBox = await timerWidget.boundingBox();
  assert.ok(timerBox);
  await pointerDrag(page, timerBox, timerBox.x - 90, timerBox.y + 40, "mouse");
  await page.waitForTimeout(250);
  const afterDragLeft = await timerWidget.evaluate((el) => parseFloat(getComputedStyle(el).left));
  assert.notEqual(Math.round(afterDragLeft), Math.round(beforeDragLeft), "widget left changed after mouse drag");
  results.boardMouseDrag = "PASS";

  // Undo and redo
  await page.locator(".edu-board-dnd-strip").getByRole("button", { name: "Fortryd" }).click();
  await page.waitForTimeout(200);
  const afterUndoLeft = await timerWidget.evaluate((el) => parseFloat(getComputedStyle(el).left));
  assert.equal(Math.round(afterUndoLeft), Math.round(beforeDragLeft), "undo restored widget position");
  await page.locator(".edu-board-dnd-strip").getByRole("button", { name: "Gentag" }).click();
  await page.waitForTimeout(200);
  const afterRedoLeft = await timerWidget.evaluate((el) => parseFloat(getComputedStyle(el).left));
  assert.equal(Math.round(afterRedoLeft), Math.round(afterDragLeft), "redo reapplied widget position");
  results.boardUndoRedo = "PASS";

  // Resize widget via SE handle
  await timerWidget.click();
  await page.waitForTimeout(150);
  const beforeW = await timerWidget.evaluate((el) => parseFloat(getComputedStyle(el).width));
  const resizeHandleBox = await timerWidget.locator(".edu-resize-edge-se").boundingBox();
  assert.ok(resizeHandleBox);
  await pointerDrag(page, resizeHandleBox, resizeHandleBox.x + 64, resizeHandleBox.y + 32, "mouse");
  await page.waitForTimeout(250);
  const afterW = await timerWidget.evaluate((el) => parseFloat(getComputedStyle(el).width));
  assert.ok(afterW > beforeW + 20, `widget width increased (${beforeW} -> ${afterW})`);
  results.boardResize = "PASS";

  // Keyboard move (ArrowRight twice)
  await timerWidget.focus();
  const beforeKeyLeft = await timerWidget.evaluate((el) => parseFloat(getComputedStyle(el).left));
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(200);
  const afterKeyLeft = await timerWidget.evaluate((el) => parseFloat(getComputedStyle(el).left));
  assert.equal(Math.round(afterKeyLeft - beforeKeyLeft), 32, "ArrowRight x2 moved widget by 32px");
  results.boardKeyboardMove = "PASS";

  // Touch drag on widget handle
  const beforeTouchTop = await timerWidget.evaluate((el) => parseFloat(getComputedStyle(el).top));
  const handleBox = await timerWidget.locator(".edu-dnd-handle").boundingBox();
  assert.ok(handleBox);
  await pointerDrag(page, handleBox, handleBox.x + 16, handleBox.y + 96, "touch");
  await page.waitForTimeout(250);
  const afterTouchTop = await timerWidget.evaluate((el) => parseFloat(getComputedStyle(el).top));
  assert.ok(Math.abs(afterTouchTop - beforeTouchTop) >= 16, `touch drag moved widget (${beforeTouchTop} -> ${afterTouchTop})`);
  results.boardTouchDrag = "PASS";

  // Zoom test
  await page.getByRole("button", { name: "Zoom ind" }).click();
  await page.waitForTimeout(150);
  assert.ok(await page.getByText("110 %").isVisible(), "zoom indicator updated to 110 %");
  await page.getByRole("button", { name: /Nulstil zoom/i }).click();
  await page.waitForTimeout(150);
  assert.ok(await page.getByText("100 %").isVisible(), "zoom reset to 100 %");
  results.boardZoom = "PASS";

  const persistedWidgetLeft = Math.round(await timerWidget.evaluate((el) => parseFloat(getComputedStyle(el).left)));

  // Capture AFTER screenshots of Eduars Board at 1440, 1920, 768, 3840
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/after-board-1440.png` });

  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/after-board-1920.png` });

  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/after-board-768.png` });

  await page.setViewportSize({ width: 3840, height: 2160 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/after-board-3840.png` });

  // === 3. Seating Chart: grid, unplaced->desk drag, swap, unseat, desk drag, touch, lock, keyboard, undo/redo, Classroom Mode ===
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/da-dk/klasse/pladsplan/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);

  // Create desk grid
  await page.locator("aside button.edu-btn-primary").first().click();
  await page.waitForTimeout(400);
  const desks = page.locator(".edu-desk-card");
  assert.ok((await desks.count()) >= 12, "desk grid created");

  // Drag Alma from unplaced list onto Desk 0
  const almaChip = page.locator(".edu-student-chip", { hasText: "Alma" });
  const desk0 = desks.nth(0);
  const desk1 = desks.nth(1);
  const almaBox = await almaChip.boundingBox();
  const desk0Box = await desk0.boundingBox();
  assert.ok(almaBox && desk0Box);
  await pointerDrag(page, almaBox, desk0Box.x + desk0Box.width / 2, desk0Box.y + desk0Box.height / 2, "mouse");
  await page.waitForTimeout(250);
  assert.equal((await desk0.locator(".edu-desk-student-btn").innerText()).trim(), "Alma", "Alma placed on desk 0");

  // Drag Birk from unplaced list onto Desk 1
  const birkChip = page.locator(".edu-student-chip", { hasText: "Birk" });
  const birkBox = await birkChip.boundingBox();
  const desk1Box = await desk1.boundingBox();
  assert.ok(birkBox && desk1Box);
  await pointerDrag(page, birkBox, desk1Box.x + desk1Box.width / 2, desk1Box.y + desk1Box.height / 2, "mouse");
  await page.waitForTimeout(250);
  assert.equal((await desk1.locator(".edu-desk-student-btn").innerText()).trim(), "Birk", "Birk placed on desk 1");
  results.seatingCrossContainerPlace = "PASS";

  // Swap Alma (desk 0) onto Birk (desk 1)
  const desk0StudentBox = await desk0.locator(".edu-desk-student-btn").boundingBox();
  const freshDesk1Box = await desk1.boundingBox();
  assert.ok(desk0StudentBox && freshDesk1Box);
  await pointerDrag(page, desk0StudentBox, freshDesk1Box.x + freshDesk1Box.width / 2, freshDesk1Box.y + freshDesk1Box.height / 2, "mouse");
  await page.waitForTimeout(250);
  assert.equal((await desk0.locator(".edu-desk-student-btn").innerText()).trim(), "Birk", "desk 0 now has Birk after swap");
  assert.equal((await desk1.locator(".edu-desk-student-btn").innerText()).trim(), "Alma", "desk 1 now has Alma after swap");
  results.seatingSwap = "PASS";

  // Lock desk 0 (Birk)
  await desk0.locator(".edu-desk-lock-btn").click();
  await page.waitForTimeout(200);
  assert.equal(await desk0.getAttribute("data-locked"), "true", "desk 0 locked");
  results.seatingLock = "PASS";

  // Drag Alma from desk 1 back to unplaced drop zone
  const desk1StudentBox = await desk1.locator(".edu-desk-student-btn").boundingBox();
  const unplacedBox = await page.locator('[data-drop-zone="unplaced"]').boundingBox();
  assert.ok(desk1StudentBox && unplacedBox);
  await pointerDrag(page, desk1StudentBox, unplacedBox.x + unplacedBox.width / 2, unplacedBox.y + unplacedBox.height / 2, "mouse");
  await page.waitForTimeout(250);
  assert.equal((await desk1.locator(".edu-desk-student-btn").innerText()).trim(), "—", "desk 1 cleared after unseat");
  assert.equal(await page.locator(".edu-student-chip", { hasText: "Alma" }).count(), 1, "Alma back in unplaced list");
  results.seatingUnseat = "PASS";

  // Undo unseat so Alma is back on desk 1, then assign remaining students for nice screenshots
  await page.getByRole("button", { name: "Fortryd" }).click();
  await page.waitForTimeout(200);
  assert.equal((await desk1.locator(".edu-desk-student-btn").innerText()).trim(), "Alma", "undo restored Alma to desk 1");
  results.seatingUndo = "PASS";

  // Desk mouse drag + touch drag + keyboard move on desk 2
  const desk2 = desks.nth(14);
  const desk2BeforeLeft = await desk2.evaluate((el) => parseFloat(getComputedStyle(el).left));
  const desk2HandleBox = await desk2.locator(".edu-dnd-handle").boundingBox();
  assert.ok(desk2HandleBox);
  await pointerDrag(page, desk2HandleBox, desk2HandleBox.x + 48, desk2HandleBox.y + 32, "touch");
  await page.waitForTimeout(250);
  const desk2AfterTouchLeft = await desk2.evaluate((el) => parseFloat(getComputedStyle(el).left));
  assert.ok(desk2AfterTouchLeft > desk2BeforeLeft + 16, `touch desk drag moved desk 2 (${desk2BeforeLeft} -> ${desk2AfterTouchLeft})`);
  results.seatingTouchDeskDrag = "PASS";

  // Keyboard move on selected desk 2
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(200);
  const desk2AfterKeyLeft = await desk2.evaluate((el) => parseFloat(getComputedStyle(el).left));
  assert.equal(Math.round(desk2AfterKeyLeft - desk2AfterTouchLeft), 16, "ArrowRight moved desk 2 by 16px");
  results.seatingKeyboardMove = "PASS";

  // Assign remaining students with rules button so seating screenshots look full and realistic
  await page.getByRole("button", { name: /Fordel|regler/i }).click();
  await page.waitForTimeout(500);

  // Wait for workspace save to finish
  await page.waitForTimeout(1200);

  // Capture AFTER screenshots of Seating at 1440, 1920, 768, 3840 + Classroom Mode at 1920
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/after-seating-1440.png` });

  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/after-seating-1920.png` });

  // Classroom Mode view screenshot at 1920
  await page.getByRole("button", { name: "Klassevisning" }).click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator(".edu-seating-floor-v2").getAttribute("data-classroom-view"), "true", "Classroom Mode active");
  await page.screenshot({ path: `${OUT}/after-seating-classroom-1920.png` });
  results.seatingClassroomMode = "PASS";
  await page.getByRole("button", { name: "Rediger plan" }).click();
  await page.waitForTimeout(250);

  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/after-seating-768.png` });

  await page.setViewportSize({ width: 3840, height: 2160 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/after-seating-3840.png` });

  await ctx.close();

  // === 4. Fresh browser context (full browser data wipe) -> login -> verify server persistence ===
  const freshCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const freshPage = await freshCtx.newPage();
  await login(freshPage);

  // Verify Board widget position AND favorites/recent survived full browser data clear
  await freshPage.goto(`${BASE}/da-dk/klasse/tavle/`, { waitUntil: "networkidle" });
  await freshPage.waitForTimeout(700);
  const reloadedTimer = freshPage.locator('.edu-widget[data-type="timer"]').last();
  assert.equal(await reloadedTimer.count(), 1, "added timer widget persisted on server");
  const reloadedLeft = Math.round(await reloadedTimer.evaluate((el) => parseFloat(getComputedStyle(el).left)));
  assert.equal(reloadedLeft, persistedWidgetLeft, `persisted widget left matched (${reloadedLeft} === ${persistedWidgetLeft})`);

  const freshPaletteBtn = freshPage.locator(".edu-board-dnd-strip [data-palette-toggle]");
  if (await freshPaletteBtn.isVisible().catch(() => false)) {
    await freshPaletteBtn.click();
    await freshPage.waitForTimeout(200);
  }
  assert.equal(
    await freshPage.locator('.edu-palette-item[data-widget-type="timer"] .edu-palette-star').getAttribute("aria-pressed"),
    "true",
    "timer favorite persisted after clearing browser data",
  );
  assert.equal(
    await freshPage.locator('.edu-palette-item[data-widget-type="dice"] .edu-palette-star').getAttribute("aria-pressed"),
    "true",
    "dice favorite persisted after clearing browser data",
  );
  await freshPage.getByRole("tab", { name: /Favoritter/i }).click();
  await freshPage.waitForTimeout(200);
  assert.equal(await freshPage.locator('.edu-palette-item[data-widget-type="timer"]').count(), 1, "timer shown in Favorites tab after wipe");
  results.boardServerPersistenceAfterWipe = "PASS";

  // Verify Seating locked desk (Birk) persisted after clearing browser data
  await freshPage.goto(`${BASE}/da-dk/klasse/pladsplan/`, { waitUntil: "networkidle" });
  await freshPage.waitForTimeout(700);
  const reloadedDesk0 = freshPage.locator(".edu-desk-card").nth(0);
  assert.equal(await reloadedDesk0.getAttribute("data-locked"), "true", "locked desk persisted after wipe");
  assert.equal((await reloadedDesk0.locator(".edu-desk-student-btn").innerText()).trim(), "Birk", "Birk persisted on locked desk 0 after wipe");
  results.seatingServerPersistenceAfterWipe = "PASS";

  await freshCtx.close();
  console.log("PLAYWRIGHT_VERIFY_RESULTS=" + JSON.stringify(results, null, 2));
} finally {
  await browser.close();
  await pool.end();
}
