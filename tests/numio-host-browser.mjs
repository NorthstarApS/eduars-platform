import pkg from "/mnt/ai-data2/eduars/worktrees/investigate-numio-eduars-iso/node_modules/playwright/index.js";
const { chromium } = pkg;
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";

const base = process.env.BASE || "http://127.0.0.1:4390";
const shotDir = process.env.SHOTS || "/mnt/ai-data2/eduars/reports/numio-math-suite-01/screenshots/host-adapter";
mkdirSync(shotDir, { recursive: true });

const results = [];
function record(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) throw new Error(name + (detail ? ": " + detail : ""));
}

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium-browser",
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (err) => errors.push(String(err)));

async function ensureBoard() {
  await page.goto(base + "/da-dk/klasse/tavle/", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    localStorage.removeItem("eduars.classroom.v1");
    localStorage.removeItem("mathetavle-v1");
  });
  await page.reload({ waitUntil: "networkidle" });
  const add = page.getByRole("button", { name: "Ny tavle" }).first();
  if (await add.isVisible().catch(() => false)) await add.click();
  await page.waitForSelector(".edu-board-overlays, .edu-dock-btn", { timeout: 10000 });
}

async function dismissIntro(frame) {
  const intro = frame.locator("#introNo");
  if (await intro.isVisible().catch(() => false)) await intro.click();
}

async function overlayFrame() {
  const handle = await page.waitForSelector("iframe.edu-numio-overlay", { timeout: 10000 });
  const frame = await handle.contentFrame();
  assert.ok(frame, "overlay iframe missing");
  await frame.waitForSelector("#mathWorkshopBtn", { timeout: 10000 });
  await frame.waitForFunction(() => window.MT && window.NumioMath, { timeout: 10000 });
  await dismissIntro(frame);
  return frame;
}

async function widgetFrames() {
  await page.waitForSelector(".edu-widget[data-type=numio] iframe.edu-numio-widget", { timeout: 10000 });
  const widgets = page.locator(".edu-widget[data-type=numio] iframe.edu-numio-widget");
  const count = await widgets.count();
  const frames = [];
  for (let i = 0; i < count; i++) {
    const handle = await widgets.nth(i).elementHandle();
    const frame = await handle.contentFrame();
    await frame.waitForFunction(() => window.MT && window.NumioMath, { timeout: 10000 });
    await dismissIntro(frame);
    frames.push(frame);
  }
  return frames;
}

async function buildTriangle(frame, labels = ["A", "B", "C"]) {
  await frame.click("#mathWorkshopBtn");
  await frame.waitForSelector("#mathWorkshop:not([hidden])", { timeout: 8000 });
  return frame.evaluate((labs) => {
    const k = window.NumioMath.kernel;
    for (const o of k.getDocument().objects.slice()) k.deleteCascade(o.id);
    const A = k.addFreePoint(0, 0, { label: labs[0] });
    const B = k.addFreePoint(4, 0, { label: labs[1] });
    const C = k.addFreePoint(0, 3, { label: labs[2] });
    const poly = k.addPolygon([A.id, B.id, C.id]);
    k.emit();
    const doc = k.getDocument();
    return { revision: doc.revision, count: doc.objects.length, area: k.getEval(poly.id).value.area, instanceId: doc.instanceId };
  }, labels);
}

try {
  const served = await fetch(base + "/numio/").then((r) => r.text());
  const hash = createHash("sha256").update(served).digest("hex");
  record("isolated /numio/ is not production hash 503029eb", !hash.startsWith("503029eb"), hash);

  await ensureBoard();
  await page.locator(".edu-board-overlays .edu-dock-btn", { hasText: "Numio" }).click();
  let frame = await overlayFrame();
  const overlaySrc = await page.locator("iframe.edu-numio-overlay").getAttribute("src");
  record("overlay iframe uses mtInstance", Boolean(overlaySrc && overlaySrc.includes("mtInstance=overlay%3A") || overlaySrc?.includes("mtInstance=overlay:")), overlaySrc || "");
  const featureMarks = await frame.evaluate(() => ({
    workshop: document.getElementById("mathWorkshopBtn")?.textContent || "",
    game: Boolean(document.getElementById("gameMode")),
  }));
  record("overlay loads feature Numio", featureMarks.workshop.includes("Matematikværksted") && featureMarks.game, JSON.stringify(featureMarks));

  const built = await buildTriangle(frame);
  record("overlay geometry created", built.area === 6 && built.count >= 4, JSON.stringify(built));
  await page.screenshot({ path: shotDir + "/overlay-geometry.png" });

  await page.getByRole("button", { name: "Luk værktøj" }).click();
  await page.waitForSelector("iframe.edu-numio-overlay", { state: "detached", timeout: 5000 });
  const storedAfterClose = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem("eduars.classroom.v1") || "null");
    const docs = st?.numio?.overlayDocs || {};
    const first = Object.values(docs)[0];
    if (!first?.numioDoc) return null;
    const parsed = JSON.parse(first.numioDoc);
    return { rev: first.numioRev, math: parsed.mathDoc?.objects?.length || 0, keys: Object.keys(docs) };
  });
  record("overlay close persisted mathDoc", Boolean(storedAfterClose && storedAfterClose.math >= 4), JSON.stringify(storedAfterClose));

  await page.locator(".edu-board-overlays .edu-dock-btn", { hasText: "Numio" }).click();
  frame = await overlayFrame();
  await frame.waitForFunction(() => (window.NumioMath?.kernel.getDocument().objects.length || 0) >= 4, { timeout: 8000 });
  const restored = await frame.evaluate(() => {
    const doc = window.NumioMath.kernel.getDocument();
    const poly = doc.objects.find((o) => o.kind === "polygon");
    return { count: doc.objects.length, area: poly ? window.NumioMath.kernel.getEval(poly.id).value.area : null, instanceId: doc.instanceId };
  });
  record("overlay reopen restored construction", restored.area === 6 && restored.count >= 4, JSON.stringify(restored));
  if (await frame.locator("#mathWorkshop").isHidden()) await frame.click("#mathWorkshopBtn");
  await frame.waitForSelector("#mathWorkshop:not([hidden])", { timeout: 8000 });
  await page.screenshot({ path: shotDir + "/overlay-reopen.png" });

  if (await frame.locator("#mathWorkshop").isHidden()) await frame.click("#mathWorkshopBtn");
  await frame.waitForSelector("#mathWorkshop:not([hidden])", { timeout: 8000 });
  await frame.locator("#mwInsert").click({ force: true });
  await frame.waitForFunction(() => document.getElementById("mathWorkshop").hidden, { timeout: 5000 });
  await frame.waitForFunction(() => JSON.parse(window.MT.getState()).objs.some((o) => o.t === "mathfig"), { timeout: 5000 });
  await page.getByRole("button", { name: "Luk værktøj" }).click();
  await page.locator(".edu-board-overlays .edu-dock-btn", { hasText: "Numio" }).click();
  frame = await overlayFrame();
  const fig = await frame.evaluate(() => {
    const st = JSON.parse(window.MT.getState());
    const item = (st.objs || []).find((o) => o.t === "mathfig");
    return item ? { hasDoc: Boolean(item.mathDoc && item.mathDoc.objects.length >= 3) } : null;
  });
  record("mathfig insert/reopen", Boolean(fig?.hasDoc), JSON.stringify(fig));

  await frame.evaluate(() => {
    const figObj = JSON.parse(window.MT.getState()).objs.find((o) => o.t === "mathfig");
    if (figObj && window.NumioMath) {
      window.NumioMath.loadDocument(figObj.mathDoc);
      window.NumioMath.open();
    }
  });
  await frame.waitForSelector("#mathWorkshop:not([hidden])");
  const figReopen = await frame.evaluate(() => window.NumioMath.kernel.getDocument().objects.length);
  record("reopen specific mathfig document", figReopen >= 4, String(figReopen));
  await frame.click("#mwBack");
  await frame.waitForFunction(() => document.getElementById("mathWorkshop").hidden);
  await dismissIntro(frame);
  const legacy = await frame.evaluate(() => {
    const pen = document.querySelector("[data-tool=pen]");
    return { pen: Boolean(pen), visible: pen ? getComputedStyle(pen).display !== "none" : false };
  });
  record("legacy board tools visible after workshop", legacy.pen && legacy.visible, JSON.stringify(legacy));
  await frame.click("[data-tool=pen]");
  const beforeDraw = await frame.evaluate(() => JSON.parse(window.MT.getState()).objs.length);
  const box = await frame.locator("#cv").boundingBox();
  if (box) {
    await page.mouse.move(box.x + 40, box.y + 40);
    await page.mouse.down();
    await page.mouse.move(box.x + 90, box.y + 70);
    await page.mouse.up();
  }
  const drew = await frame.evaluate(() => JSON.parse(window.MT.getState()).objs.length);
  record("legacy pen still draws after workshop", drew > beforeDraw, "before=" + beforeDraw + " after=" + drew);

  const shared = await page.evaluate(() => localStorage.getItem("mathetavle-v1"));
  record("embed did not write shared mathetavle-v1", shared == null || shared === "", String(shared));

  // revision conflict: open older live doc, host must keep stored newer revision
  const beforeConflict = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem("eduars.classroom.v1") || "null");
    const docs = st?.numio?.overlayDocs || {};
    const first = Object.values(docs)[0];
    return first ? { rev: first.numioRev, math: JSON.parse(first.numioDoc).mathDoc.objects.length } : null;
  });
  await frame.evaluate(() => {
    const live = JSON.parse(window.MT.getState());
    live.mathDoc = { ...live.mathDoc, revision: 0, objects: [] };
    live.objs = [];
    window.MT.open(JSON.stringify(live));
  });
  await page.getByRole("button", { name: "Luk værktøj" }).click();
  const afterConflict = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem("eduars.classroom.v1") || "null");
    const docs = st?.numio?.overlayDocs || {};
    const first = Object.values(docs)[0];
    return first
      ? {
          rev: first.numioRev,
          math: JSON.parse(first.numioDoc).mathDoc.objects.length,
          conflict: Boolean(first.numioConflictDoc),
        }
      : null;
  });
  record(
    "revision conflict does not silently overwrite",
    Boolean(beforeConflict && afterConflict && afterConflict.rev === beforeConflict.rev && afterConflict.math === beforeConflict.math && afterConflict.conflict),
    JSON.stringify({ beforeConflict, afterConflict }),
  );

  await page.locator(".edu-board-overlays .edu-dock-btn", { hasText: "Numio" }).click();
  frame = await overlayFrame();
  const afterConflictReopen = await frame.evaluate(() => window.NumioMath.kernel.getDocument().objects.length);
  record("conflict reopen keeps stored construction", afterConflictReopen >= 4, String(afterConflictReopen));
  const conflictBanner = await page.locator(".edu-numio-conflict").count();
  record("conflict banner visible", conflictBanner >= 1, "count=" + conflictBanner);
  await page.getByRole("button", { name: "Luk værktøj" }).click();

  // two widgets isolated
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll(".edu-widget-palette .edu-dock-btn")].find((node) => (node.textContent || "").includes("Numio"));
    if (!btn) throw new Error("Numio palette button missing");
    btn.click();
    btn.click();
  });
  const frames = await widgetFrames();
  record("two numio widgets mounted", frames.length >= 2, "count=" + frames.length);
  const srcs = await page.locator(".edu-widget[data-type=numio] iframe").evaluateAll((nodes) => nodes.map((n) => n.getAttribute("src")));
  record("widget iframes have distinct mtInstance", srcs.length >= 2 && srcs[0] !== srcs[1] && srcs.every((s) => s && s.includes("mtInstance=")), JSON.stringify(srcs));

  const w0 = await buildTriangle(frames[0], ["A", "B", "C"]);
  const w1empty = await frames[1].evaluate(() => window.NumioMath.kernel.getDocument().objects.length);
  record("widget B stays empty while A has geometry", w0.area === 6 && w1empty === 0, JSON.stringify({ w0, w1empty }));
  const w1 = await buildTriangle(frames[1], ["D", "E", "F"]);
  const labels = await Promise.all(
    frames.map((f) => f.evaluate(() => window.NumioMath.kernel.getDocument().objects.filter((o) => o.kind === "point").map((o) => o.label).sort().join(""))),
  );
  record("two widgets keep separate documents", labels[0] === "ABC" && labels[1] === "DEF", JSON.stringify(labels));
  await page.screenshot({ path: shotDir + "/two-widgets.png" });

  await page.waitForFunction(() => {
    const st = JSON.parse(localStorage.getItem("eduars.classroom.v1") || "null");
    const widgets = st?.boards?.[0]?.pages?.[0]?.widgets?.filter((w) => w.type === "numio") || [];
    return widgets.length >= 2 && widgets.every((w) => typeof w.data?.numioDoc === "string" && w.data.numioDoc.includes("mathDoc"));
  }, { timeout: 8000 });
  const widgetPersist = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem("eduars.classroom.v1") || "null");
    const widgets = st?.boards?.[0]?.pages?.[0]?.widgets?.filter((w) => w.type === "numio") || [];
    return widgets.map((w) => {
      const doc = w.data?.numioDoc ? JSON.parse(w.data.numioDoc) : null;
      return {
        id: w.id,
        w: w.w,
        h: w.h,
        rev: w.data?.numioRev ?? null,
        labels: (doc?.mathDoc?.objects || []).filter((o) => o.kind === "point").map((o) => o.label).sort().join(""),
      };
    });
  });
  record(
    "widget docs persist separately in widget.data",
    widgetPersist.length >= 2 && widgetPersist[0].labels !== widgetPersist[1].labels && widgetPersist.every((w) => w.labels.length === 3),
    JSON.stringify(widgetPersist),
  );

  const widgetFrame = frames[0];
  await widgetFrame.click("#mathWorkshopBtn").catch(() => undefined);
  const overflow = await widgetFrame.evaluate(() => {
    const top = document.querySelector(".mw-top");
    return {
      inner: { w: window.innerWidth, h: window.innerHeight },
      workshop: document.getElementById("mathWorkshopBtn")?.textContent || "",
      topScroll: top ? top.scrollWidth > top.clientWidth + 1 : null,
      bodyScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      header: top ? { scrollWidth: top.scrollWidth, clientWidth: top.clientWidth } : null,
    };
  });
  const logical = widgetPersist[0] || {};
  record(
    "720x520 widget loads feature Numio",
    Boolean(logical.w >= 720 && logical.h >= 520 && overflow.workshop.includes("Matematikværksted") && overflow.inner.w > 0),
    JSON.stringify({ logical, overflow }),
  );
  await page.screenshot({ path: shotDir + "/widget-720.png" });

  writeFileSync(shotDir + "/results.json", JSON.stringify({ hash, results, errors, overflow }, null, 2));
  if (errors.length) console.log("pageerrors", errors);
} catch (err) {
  await page.screenshot({ path: shotDir + "/failure.png", fullPage: true }).catch(() => undefined);
  writeFileSync(shotDir + "/results.json", JSON.stringify({ results, errors, error: String(err) }, null, 2));
  console.error(err);
  process.exitCode = 1;
} finally {
  await browser.close();
}
