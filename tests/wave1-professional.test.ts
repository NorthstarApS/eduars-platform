import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { wheelUsesNameBoard, WHEEL_NAME_BOARD_MIN } from "../src/components/classroom/Wheel.tsx";
import { messages } from "../src/lib/classroom/i18n.ts";

test("Wave 1: 28-student wheel uses a labelled classroom name board, not rim numbers", () => {
  assert.equal(WHEEL_NAME_BOARD_MIN, 13);
  assert.equal(wheelUsesNameBoard(12), false);
  assert.equal(wheelUsesNameBoard(28), true);
  const wheel = readFileSync(new URL("../src/components/classroom/Wheel.tsx", import.meta.url), "utf8");
  const tool = readFileSync(new URL("../src/components/tools/NameWheelTool.tsx", import.meta.url), "utf8");
  assert.match(wheel, /rimPresentation/);
  assert.match(wheel, /data-wheel-rim=\{boardRim \? "board" : "names"\}/);
  assert.match(tool, /data-wheel-name-board="1"/);
  assert.match(tool, /t\.wheel\.namesBoard/);
  assert.match(tool, /rimPresentation=\{wheelUsesNameBoard\(face\.length\) \? "board" : "names"\}/);
  assert.doesNotMatch(tool, /numbered \? i \+ 1/);
});

test("Wave 1: name-board copy exists in Danish and English", () => {
  const da = messages("da");
  const en = messages("en");
  assert.equal(da.wheel.namesBoard, "Navne på hjulet");
  assert.equal(en.wheel.namesBoard, "Names on the wheel");
  assert.match(da.wheel.namesBoardHint, /bagerst i klassen/);
  assert.match(en.seating.mobileHint, /every desk/);
  assert.match(da.wheel.namesBoardCompactHint, /Kompakt navneliste/);
  assert.match(en.wheel.namesBoardCompactHint, /Compact name list/);
});

test("Wave 1: selected wheel result attributes stay on the result panel", () => {
  const tool = readFileSync(new URL("../src/components/tools/NameWheelTool.tsx", import.meta.url), "utf8");
  assert.match(tool, /data-wheel-selected-name=\{current \?\? ""\}/);
  assert.match(tool, /data-wheel-marker=\{String\(currentIndex \+ 1\)\}/);
  assert.match(tool, /t\.wheel\.reset/);
});
