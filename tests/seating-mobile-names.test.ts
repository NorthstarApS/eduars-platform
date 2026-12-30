import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  gridSizeForCount,
  seatingFloorFit,
  seatingFloorFitLegacy,
  seatingFloorSize,
  seatingMobileColumns,
  seatingUsesMobileReflow,
  seatingUsesNarrowPan,
  seatingVisualNamePx,
  SEATING_MIN_VISUAL_NAME_PX,
  SEATING_NAME_CSS_PX,
} from "../src/lib/classroom/seating.ts";

function desksForCount(count: number) {
  const size = gridSizeForCount(count);
  const desks = [];
  for (let r = 0; r < size.rows; r++) {
    for (let c = 0; c < size.cols; c++) {
      desks.push({ x: 16 + c * 128, y: 78 + r * 118 });
    }
  }
  return desks;
}

test("QA-P2-003: 3c0fe88 scale-to-fit shrinks 28 names below 8 px at 390 px", () => {
  const floor = seatingFloorSize(desksForCount(28));
  const legacy = seatingFloorFitLegacy(354, 620, floor.width, floor.height);
  const visual = seatingVisualNamePx(legacy, SEATING_NAME_CSS_PX);
  assert.ok(floor.width >= 900, `expected wide 28-desk floor, got ${floor.width}`);
  assert.ok(visual < 8, `legacy 390 px visual name size should reproduce the defect, got ${visual}`);
});

test("QA-P2-003: readable floor fit keeps 28 names at least 12 px at 390 px", () => {
  const floor = seatingFloorSize(desksForCount(28));
  const fit = seatingFloorFit({
    availW: 354,
    availH: 620,
    floorW: floor.width,
    floorH: floor.height,
    nameCssPx: SEATING_NAME_CSS_PX,
    minVisualPx: SEATING_MIN_VISUAL_NAME_PX,
  });
  const visual = seatingVisualNamePx(fit, SEATING_NAME_CSS_PX);
  assert.ok(visual >= 12, `390 px visual name size ${visual} is below 12 px`);
  assert.ok(fit > seatingFloorFitLegacy(354, 620, floor.width, floor.height));
});

test("QA-P2-003: desktop floor fit stays 1 so 1366 and 1920 names stay full size", () => {
  const floor = seatingFloorSize(desksForCount(28));
  const fit1366 = seatingFloorFit({
    availW: 980,
    availH: 620,
    floorW: floor.width,
    floorH: floor.height,
    nameCssPx: SEATING_NAME_CSS_PX,
  });
  const fit1920 = seatingFloorFit({
    availW: 1500,
    availH: 860,
    floorW: floor.width,
    floorH: floor.height,
    nameCssPx: SEATING_NAME_CSS_PX,
  });
  assert.equal(fit1366, 1);
  assert.equal(fit1920, 1);
  assert.ok(seatingVisualNamePx(fit1366) >= 15);
});

test("QA-P2-003: seating tool uses readable fit and exposes a 28-name list", () => {
  const src = readFileSync(new URL("../src/components/tools/SeatingTool.tsx", import.meta.url), "utf8");
  assert.match(src, /seatingFloorFit/);
  assert.doesNotMatch(src, /setFit\(Math\.min\(1, availW \/ floorWidth, availH \/ floorHeight\)\)/);
  assert.match(src, /data-seating-name-list/);
  assert.match(src, /setAssign\(desk\.studentId\)/);
});

test("Wave 1: 390 px seating keeps the spatial floor and pans so every desk is reachable", () => {
  assert.equal(seatingUsesMobileReflow(390), false);
  assert.equal(seatingUsesMobileReflow(1366), false);
  assert.equal(seatingUsesMobileReflow(1920), false);
  assert.equal(seatingUsesNarrowPan(390), true);
  assert.equal(seatingUsesNarrowPan(1366), false);
  assert.equal(seatingMobileColumns(390), 3);
  const src = readFileSync(new URL("../src/components/tools/SeatingTool.tsx", import.meta.url), "utf8");
  assert.match(src, /data-seating-spatial="1"/);
  assert.match(src, /data-seating-mobile-reflow="0"/);
  assert.match(src, /seatingUsesNarrowPan/);
  assert.match(src, /left: desk\.x/);
  const css = readFileSync(new URL("../src/styles/classroom.css", import.meta.url), "utf8");
  assert.match(css, /data-seating-narrow-pan="1"/);
  assert.match(css, /overflow-x: auto/);
});
