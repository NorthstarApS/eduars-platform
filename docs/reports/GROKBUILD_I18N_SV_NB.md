# GrokBuild: URL-ruter for svensk og norsk bokmål

**Dato:** 29. december 2026  
**Branch:** `feature/grokbuild-i18n`  
**Udgangspunkt:** `origin/develop` `04ff730`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/feature-grokbuild-i18n`  
**Status:** Udviklertestet. Ikke uafhængigt QA-godkendt. `de`, `sv` og `nb` er ikke releaseklare.

## Mål

Tilføj og verificer URL-ruter for svensk `/sv-se/` og norsk bokmål `/nb-no/`, så URL-sproget er autoritativt for alle fem locales: `da-dk`, `en-gb`, `de-de`, `sv-se`, `nb-no`.

## Produktvalg

`PRODUCT_SPECIFICATION.md` siger, at `sv-se` og `nb-no` er UI-sprog i studio, ikke nye marketing-landinger.

Derfor:

- `/sv-se/` og `/nb-no/` resolver i stedet for at 404.
- `/`, sprogvælgeren på marketing-sider, sitemap og hreflang beholder dansk, engelsk og tysk.
- Marketingkopi for `sv-se` og `nb-no` falder tilbage til engelsk. `html lang` er `sv-SE` / `nb-NO`. Siderne er `noindex, nofollow`.
- Studio (`klasse`) og konto bruger de eksisterende `sv`- og `nb`-pakker i `src/lib/classroom/i18n.ts`.
- Mangelbanneret vises, fordi `translationComplete()` stadig er `false` for `de`, `sv` og `nb`.

Der er ikke opfundet en komplet svensk eller norsk marketingoversættelse.

## Hvad der er ændret

- `LOCALES` omfatter nu alle fem URL-sprog. `MARKETING_LOCALES` er stadig `da-dk`, `en-gb`, `de-de`.
- `html lang` følger URL-sproget, også efter classroom-hydration (`sv-SE`, `nb-NO`).
- `uiLangToLocale("sv")` er `sv-se`, og `uiLangToLocale("nb")` er `nb-no`, så sprogvælgeren i studio skriver den rigtige URL.
- Konto-ruter afviser ukendte locales.
- Canonical for en locale-side peger på den locale. Hreflang reklamerer kun for marketing-sprogene.

## Dækning (ærlig tæller)

`i18nCoverage()` på denne branch:

| Sprog | complete | total | translated | fallback |
|---|---|---|---|---|
| da | true | 694 | 694 | 0 |
| en | true | 694 | 674 | 20 |
| de | false | 694 | 694 | 0 |
| sv | false | 694 | 694 | 0 |
| nb | false | 694 | 690 | 4 |

Norsk bokmål falder tilbage til dansk på `dash.phaseBefore`, `dash.phaseDuring`, `dash.favoritesQuick` og `dash.manageClass`. At tælleren siger 694/694 for `de` og `sv` betyder kun, at strengene adskiller sig fra dansk. Det er ikke redaktionel QA.

## Verifikation på denne branch

Isoleret kørsel: database `eduars_grokbuild_i18n`, `127.0.0.1:5293`, `EDUARS_NO_STAGING_ENV=1`, lokal mail, migration 007 anvendt.

| Kontrol | Resultat |
|---|---|
| `npm run typecheck` | Bestået |
| `npm test` | 2 + 127 bestået, 0 fejlet |
| `NODE_ENV=production npm run build` | Bestået |
| GitHub CI | Eduars CI #23 på `c4bfc56` completed successfully (1m 36s), aflæst på den offentlige Actions-side |
| HTTP `/sv-se/`, `/nb-no/`, `/sv-se/klasse/`, `/nb-no/klasse/`, `/sv-se/konto/`, `/nb-no/konto/` | 200 |
| HTTP `/xx-yy/klasse/`, `/sv/klasse/`, `/fi-fi/klasse/` | 404 |
| Browser `/sv-se/klasse/` og `/nb-no/klasse/` ved 1920×1080 og 390 px | Svensk/norsk UI, mangelbanner synligt, `html lang` `sv-SE`/`nb-NO` |
| Browser `/sv-se/konto/` og `/nb-no/konto/` ved 1920×1080 og 390 px | `Logga in på Eduars` / `Logg inn på Eduars` |
| Gemt dansk `uiLang` overskrives af `/sv-se/klasse/` og `/nb-no/klasse/` | Bestået |
| Studio-sprogvælger fra `/da-dk/klasse/` til svensk | Navigerer til `/sv-se/klasse/` |

## Hvad der stadig er uverificeret

- Redaktionel native QA af tysk, svensk og norsk bokmål.
- Fuld oversættelse af resterende danske fallbacks, herunder de fire norske dashboard-strenge.
- Marketingtekster på svensk og norsk. De findes ikke; fallback er engelsk.
- Uafhængig QA. Denne agent godkender ikke egne ændringer som releaseklare.

## Ikke rørt

`main`, `develop`, staging, RC1, produktion, DNS, Cloudflare, SkoleABC checkout, `integrate/grokbuild-phase2-claude-live`, øvrige navngivne worktrees og Numio-processer.
