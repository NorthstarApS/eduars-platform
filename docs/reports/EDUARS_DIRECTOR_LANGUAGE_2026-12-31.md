# Director language status 2026-12-31

Work branch: `fix/director-language-ui-20261231`  
Base: `642cf21`

`translationComplete` was not set to true for any new language.

The documented visible-gap review is in `docs/reports/EDUARS_DIRECTOR_LANGUAGE_REVIEW_2026-12-31.md`.

## Current flags

`translationComplete` is true only for Danish and English classroom UI. German, Swedish and Norwegian stay false. The classroom shell still shows the translation-gap notice for those languages.

## Indexing

| Locale | Marketing robots | Classroom review |
|---|---|---|
| da-dk | index, follow | Source language |
| en-gb | index, follow | Marked complete in code, still needs editorial review before any release claim |
| de-de | noindex, nofollow | Classroom pack is not marked complete. Marketing stays reachable and is kept out of the sitemap until classroom German is reviewed |
| sv-se | noindex, nofollow | Classroom pack is not marked complete. Marketing chrome is now Swedish, still unfinished and noindex |
| nb-no | noindex, nofollow | Classroom pack is not marked complete. Marketing chrome is now Norwegian, still unfinished and noindex |

Swedish, Norwegian and German marketing pages stay noindex. No language is declared finished.

## Clear UI errors corrected on this work branch

- Marketing header tagline follows the locale heading.
- Screenshot alt texts and the Numio FAQ heading follow locale copy.
- German about uses the German slogan.
- Tool landing pages are localized.
- Swedish and Norwegian marketing pages no longer fall back to English chrome.
- Clear classroom label errors on German reset, Swedish timer tabs and Norwegian empty-class/day-plan labels were corrected.

No language is declared finished in this report.
