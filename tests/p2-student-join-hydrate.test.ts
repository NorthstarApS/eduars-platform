import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const join = readFileSync("src/components/classroom/StudentJoin.tsx", "utf8");

test("student join first paint matches the server and keeps a typed nickname", () => {
  assert.match(join, /useState<UiLang>\("da"\)/, "Join page must start in Danish so hydration matches the server HTML");
  assert.doesNotMatch(join, /useState<UiLang>\(\(\) => detectStudentLang/, "Language must not be detected during the first client render");
  assert.match(join, /nameInput/, "Join must keep a ref to the nickname field");
  assert.match(join, /nameInput\.current\?\.value/, "Join must read the typed nickname from the field, not only React state");
  assert.match(join, /defaultValue=""/, "Nickname field must stay uncontrolled until the typed value is kept");
  assert.doesNotMatch(join, /<input value=\{name\}/, "A controlled empty nickname is wiped when the page hydrates");
  assert.match(join, /disabled=\{!clientReady\}/, "Join stays unavailable until the client can keep the typed name");
});
