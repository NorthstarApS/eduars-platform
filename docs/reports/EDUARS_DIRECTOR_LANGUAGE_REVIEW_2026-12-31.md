# Director language review 2026-12-31

Work branch: `fix/director-language-ui-20261231`  
Base: QA-approved `642cf21`  
RC branch `release/2026-12-31-director-rc` stays at `642cf21` and was not moved.

`translationComplete` was not set to true for German, Swedish or Norwegian.  
No language is declared finished.

## What was reviewed

Visible marketing and classroom chrome on an isolated Vite server for:

- da-dk
- en-gb
- de-de
- sv-se
- nb-no

Pages opened after the review crawl:

- marketing home, about, Numio, geometry
- `/vaerktoejer/` and `/vaerktoejer/tidstager/`
- classroom home and timer
- classroom name wheel, groups, seating, quiz, board and standard pages

This is a director pass for clear UI errors. It is not a native editorial review.

## Indexing kept honest

| Locale | Marketing robots | Classroom robots |
|---|---|---|
| da-dk | index, follow | noindex, nofollow |
| en-gb | index, follow | noindex, nofollow |
| de-de | noindex, nofollow | noindex, nofollow |
| sv-se | noindex, nofollow | noindex, nofollow |
| nb-no | noindex, nofollow | noindex, nofollow |

`MARKETING_LOCALES` remains da-dk, en-gb and de-de. Swedish and Norwegian were not added to marketing hreflang or the sitemap.

## Clear errors found on 642cf21

1. Marketing header tagline was hardcoded English `Better tools. Better teaching.` on da, de, sv and nb.
2. Numio screenshot alt texts were English on every locale.
3. The Numio FAQ heading was hardcoded `FAQ`.
4. German about still said the slogan was `Better tools. Better teaching.`
5. `/vaerktoejer/` and the eight tool landings were Danish on en, de, sv and nb.
6. sv-se and nb-no marketing copy fell back to English while `html lang` was `sv-SE` / `nb-NO`.
7. German timer reset said `Zurück`.
8. Swedish timer tabs said `Stationerna` and `Dagsplanen`.
9. Norwegian empty-class label said `Ingen klasse ennå her`, and the day-plan tab said `Dagsplanen`.

## Fixes on this work branch

- Header tagline now uses the locale home heading.
- Screenshot alts and the FAQ heading come from locale copy.
- German about uses `Bessere Werkzeuge. Besserer Unterricht.`
- Tool landing pages are localized for all five URL locales. Slugs stay Danish.
- Swedish and Norwegian marketing packs now have visible Swedish and Norwegian chrome. They remain unfinished and noindex.
- Classroom labels above were corrected. Shared Nordic spellings that match Danish, such as `Stationer` and `Dagsplan`, are counted as correct in coverage rather than as Danish fallback.

## Remaining visible gaps

These stay open. They are not marked finished.

- No native editorial review exists for de-de, sv-se or nb-no marketing or classroom text.
- Classroom de, sv and nb still show the translation-gap banner.
- Theme names `Playful`, `Studio` and `Focus` stay as theme ids, with localized age labels.
- German timer tab `Countdown` is a German loanword.
- Marketing language switcher still lists only da, en and de, matching `MARKETING_LOCALES`.
- The unlocalized root `/` remains an English language chooser for Danish, English and German.
- Tool landing URLs still use Danish slugs such as `/vaerktoejer/tidstager/`.
- Numio FAQ still says the board language menu has Danish, English and German.
- Classroom coverage for de, sv and nb is still incomplete, even where a browser pass found localized headings.

## Design

The original Eduars expression was kept: cream paper ground, purple actions, classroom clay cards and the existing mascot. No Envato purchase was made. Lucide remains temporary and is imported only through `src/components/ui/EduIcons.tsx`. No generic SaaS restyle was applied.

## Verification on this branch

- `tsc --noEmit` passed.
- Isolated Vite on the worktree served the five locales.
- Playwright crawl of the reviewed pages found the localized headings, taglines, tool landings and robots values above.
- Full `npm test` with the isolated environment: 328 ts tests passed, plus the existing mjs inventory tests.

A new independent QA is required for this product-code commit. This report is not that QA, and it is not a release approval.

## Still requires owner GO

- Native editorial approval of de, sv and nb.
- Setting `translationComplete` to true for any new language.
- Indexing German, Swedish or Norwegian marketing.
- Adding sv-se or nb-no to marketing locales, hreflang or sitemap.
- Licensed icon or illustration purchase, including Envato.
- Moving `release/2026-12-31-director-rc`.
- Merge to develop, main or release.
- Staging unfreeze, production, checkout, payment, DNS or secrets.
