import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("inventory only markets verified features in copy", () => {
  const inventory = JSON.parse(readFileSync(new URL("../docs/numio-feature-inventory.json", import.meta.url)));
  const verified = inventory.features.filter((f) => f.status === "VERIFIED").map((f) => f.id);
  assert.ok(verified.includes("compass"));
  assert.ok(verified.includes("graphs"));
  assert.equal(inventory.features.find((f) => f.id === "calculus").status, "NOT_IMPLEMENTED");
  assert.equal(inventory.features.find((f) => f.id === "timer").status, "NOT_IMPLEMENTED");
});

test("math examples are correct", () => {
  assert.equal(50 + 60 + 70, 180);
  assert.equal(3 ** 2 + 4 ** 2, 5 ** 2);
  // 2x+1 = -x+4 => x=1, y=3
  assert.equal(2 * 1 + 1, 3);
  assert.equal(-1 + 4, 3);
  // x^2 - 4 = 0 => x = ±2; vertex (0,-4)
  assert.equal(0 ** 2 - 4, -4);
  // box 6*3*4 = 72; surface 2*(18+24+12)=108
  assert.equal(6 * 3 * 4, 72);
  assert.equal(2 * (6 * 3 + 6 * 4 + 3 * 4), 108);
});
