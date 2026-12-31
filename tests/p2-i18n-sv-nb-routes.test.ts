import assert from "node:assert/strict";
import test from "node:test";
import { copyFor } from "../src/lib/copy.ts";
import { i18nCoverage, messages, translationComplete } from "../src/lib/classroom/i18n.ts";
import { localeToUiLang, uiLangToHtmlLang, uiLangToLocale } from "../src/lib/classroom/themes.ts";
import { langFromLocale } from "../src/lib/account-texts.ts";
import { hreflangLinks, marketingRobots, seoHead, softwareJsonLd } from "../src/lib/seo.ts";
import { HREFLANG, LOCALES, MARKETING_LOCALES, isLocale, isMarketingLocale } from "../src/lib/site.ts";

test("five URL locales are accepted and unknown locales are rejected", () => {
  assert.deepEqual([...LOCALES], ["da-dk", "en-gb", "de-de", "sv-se", "nb-no"]);
  for (const locale of LOCALES) {
    assert.equal(isLocale(locale), true);
  }
  assert.equal(isLocale("sv"), false);
  assert.equal(isLocale("nb"), false);
  assert.equal(isLocale("nn-no"), false);
  assert.equal(isLocale("fi-fi"), false);
});

test("marketing landings stay da-dk, en-gb and de-de", () => {
  assert.deepEqual([...MARKETING_LOCALES], ["da-dk", "en-gb", "de-de"]);
  assert.equal(isMarketingLocale("sv-se"), false);
  assert.equal(isMarketingLocale("nb-no"), false);
  assert.equal(isMarketingLocale("da-dk"), true);
});

test("URL locale maps to classroom and account UI language for all five locales", () => {
  assert.equal(localeToUiLang("da-dk"), "da");
  assert.equal(localeToUiLang("en-gb"), "en");
  assert.equal(localeToUiLang("de-de"), "de");
  assert.equal(localeToUiLang("sv-se"), "sv");
  assert.equal(localeToUiLang("nb-no"), "nb");
  assert.equal(langFromLocale("sv-se"), "sv");
  assert.equal(langFromLocale("nb-no"), "nb");
  assert.equal(uiLangToLocale("sv"), "sv-se");
  assert.equal(uiLangToLocale("nb"), "nb-no");
  assert.equal(uiLangToHtmlLang("sv"), "sv-SE");
  assert.equal(uiLangToHtmlLang("nb"), "nb-NO");
  assert.equal(uiLangToHtmlLang("da"), "da-DK");
});

test("html lang and hreflang cover studio locales without inventing marketing hreflang", () => {
  assert.equal(HREFLANG["sv-se"], "sv-SE");
  assert.equal(HREFLANG["nb-no"], "nb-NO");
  const hrefs = hreflangLinks("/").map((link) => link.hrefLang);
  assert.deepEqual(hrefs, ["da-DK", "en-GB", "de-DE", "x-default"]);
  assert.equal(hrefs.includes("sv-SE"), false);
  assert.equal(hrefs.includes("nb-NO"), false);
});

test("sv-se and nb-no marketing routes resolve with localized chrome, stay incomplete and noindex", () => {
  assert.equal(copyFor("sv-se").htmlLang, "sv-SE");
  assert.equal(copyFor("nb-no").htmlLang, "nb-NO");
  assert.equal(copyFor("sv-se").home.h1, "Bättre verktyg. Bättre undervisning.");
  assert.equal(copyFor("nb-no").home.h1, "Bedre verktøy. Bedre undervisning.");
  assert.notEqual(copyFor("sv-se").home.h1, copyFor("en-gb").home.h1);
  assert.notEqual(copyFor("nb-no").home.h1, copyFor("en-gb").home.h1);
  assert.equal(copyFor("da-dk").home.h1, "Bedre værktøjer. Bedre undervisning.");
  assert.equal(copyFor("de-de").about.body[0].includes("Bessere Werkzeuge. Besserer Unterricht."), true);
  assert.equal(copyFor("de-de").about.body[0].includes("Better tools. Better teaching."), false);
  assert.equal(marketingRobots("sv-se"), "noindex, nofollow");
  assert.equal(marketingRobots("nb-no"), "noindex, nofollow");
  assert.equal(marketingRobots("de-de"), "noindex, nofollow");
  assert.equal(marketingRobots("da-dk"), "index, follow");
  assert.equal(marketingRobots("en-gb"), "index, follow");
  const head = seoHead({ locale: "sv-se", path: "/", title: "t", description: "d" });
  assert.equal(head.meta.find((item) => "name" in item && item.name === "robots")?.content, "noindex, nofollow");
  const german = seoHead({ locale: "de-de", path: "/", title: "t", description: "d" });
  assert.equal(german.meta.find((item) => "name" in item && item.name === "robots")?.content, "noindex, nofollow");
  assert.equal(softwareJsonLd("nb-no", "Numio").inLanguage, "nb-NO");
});

test("sv and nb classroom packs remain incomplete and keep the translation-gap banner", () => {
  assert.equal(translationComplete("de"), false);
  assert.equal(translationComplete("sv"), false);
  assert.equal(translationComplete("nb"), false);
  assert.ok(messages("sv").translationGap.length > 0);
  assert.ok(messages("nb").translationGap.length > 0);
  const sv = i18nCoverage("sv");
  const nb = i18nCoverage("nb");
  assert.equal(sv.complete, false);
  assert.equal(nb.complete, false);
  assert.ok(sv.total > 0);
  assert.ok(nb.total > 0);
});
