import assert from "node:assert/strict";
import test from "node:test";
import { localeToUiLang, uiLangToLocale } from "../src/lib/classroom/themes.ts";
import { emptyState } from "../src/lib/classroom/storage.ts";
import { messages } from "../src/lib/classroom/i18n.ts";
import { applyUrlLocale } from "../src/components/classroom/state.tsx";

test("P1.1: URL locale maps cleanly to UiLang and back", () => {
  assert.equal(localeToUiLang("da-dk"), "da");
  assert.equal(localeToUiLang("en-gb"), "en");
  assert.equal(localeToUiLang("de-de"), "de");
  assert.equal(localeToUiLang("sv-se"), "sv");
  assert.equal(localeToUiLang("nb-no"), "nb");
  assert.equal(uiLangToLocale("da"), "da-dk");
  assert.equal(uiLangToLocale("en"), "en-gb");
  assert.equal(uiLangToLocale("de"), "de-de");
  assert.equal(uiLangToLocale("sv"), "sv-se");
  assert.equal(uiLangToLocale("nb"), "nb-no");
});

test("P1.1: applyUrlLocale overrides stored Danish uiLang when visiting /de-de/klasse/ or /en-gb/klasse/", () => {
  const storedDanish = emptyState("da");
  assert.equal(storedDanish.uiLang, "da");

  const german = applyUrlLocale(storedDanish, localeToUiLang("de-de"));
  assert.equal(german.uiLang, "de");
  assert.notEqual(messages(german.uiLang).room, messages("da").room);
  assert.equal(messages(german.uiLang).newClass, "Neue Klasse");

  const english = applyUrlLocale(storedDanish, localeToUiLang("en-gb"));
  assert.equal(english.uiLang, "en");
  assert.equal(messages(english.uiLang).newClass, "New class");
});

test("P1.1: applyUrlLocale overrides stored Danish uiLang when visiting /sv-se/klasse/ or /nb-no/klasse/", () => {
  const storedDanish = emptyState("da");

  const swedish = applyUrlLocale(storedDanish, localeToUiLang("sv-se"));
  assert.equal(swedish.uiLang, "sv");
  assert.equal(messages(swedish.uiLang).newClass, "Ny klass");

  const norwegian = applyUrlLocale(storedDanish, localeToUiLang("nb-no"));
  assert.equal(norwegian.uiLang, "nb");
  assert.equal(messages(norwegian.uiLang).newClass, "Opprett klasse");
});
