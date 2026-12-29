# Eduars i18n — Verificerede vs. uverificerede oversættelser (P1.4)

**Dato:** 29. december 2026  
**Branch:** `feature/grokbuild-i18n`  
**Udgangspunkt:** `origin/develop` `04ff730`  
**Reference:** Sammenligning mellem `develop` og `archive/i18n` (`5c11bf8`), plus URL-ruter for svensk og norsk bokmål.

## 1. Gennemgang af `archive/i18n`

En fuld fil-for-fil-sammenligning mellem `develop` og `archive/i18n` (`5c11bf8`) viser:

- `archive/i18n` indeholder **0** nye oversættelsesnøgler i forhold til `develop`. Alle 654 nøgler for `de`, `sv` og `nb` fra `archive/i18n` var allerede indeholdt i hovedkopien (`main`/`develop`), som derudover har 31 nyere nøgler (i alt 685 nøgler).
- `archive/i18n` er en ældre arbejdskopi, der mangler senere rettelser i bl.a. `BoardTool.tsx`, `GroupsTool.tsx`, `SeatingTool.tsx`, `TimerStudio.tsx`, `StudentJoin.tsx` og `classroom.css`. Disse ældre filer er **ikke** flettet ind.

På `develop` `04ff730` tæller `i18nCoverage()` **694** bladstrenge. Tallet er steget siden P1.4, fordi senere spor har tilføjet nøgler.

## 2. Verificerede oversættelser (integreret)

| Sprog | Status | Dækning | Bemærkning |
|---|---|---|---|
| `da` (Dansk) | **VERIFIED** (`translationComplete("da") === true`) | 694 / 694 | Kildesprog. |
| `en` (Engelsk) | **VERIFIED** (`translationComplete("en") === true`) | 674 / 694 oversat; 20 fællesord/brands (`eduars.`, `Start`, `Pause`, `Offline` m.fl.) | 90 tidligere danske fallback-strenge i `brain`, `seating`, `books`, `video`, `wheel`, `live` og `exit` er oversat og verificeret i P1.4. |

## 3. Uverificerede / ekskluderede oversættelser (kræver redaktionel QA)

Følgende sprogpakker findes i `src/lib/classroom/i18n.ts`, men er **ekskluderet fra verificeret/releaseklar status** (`translationComplete() === false`, så mangelbanneret vises ærligt i UI):

| Sprog | Status | Årsag til ekskludering / åbent punkt |
|---|---|---|
| `de` (Tysk) | **UNVERIFIED** (694/694 strenge adskiller sig fra dansk i dækningstælleren, men ikke modersmåls-QA'et) | `/de-de/klasse/` bruger tysk UI via URL-locale (P1.1). Hele ordlisten kræver redaktionel gennemgang, før `translationComplete("de")` må sættes til `true`. |
| `sv` (Svensk) | **UNVERIFIED** (`translationComplete("sv") === false`) | `/sv-se/` URL-ruter er tilføjet. 694/694 strenge adskiller sig fra dansk i dækningstælleren, men pakken er ikke redaktionelt QA'et. Mangelbanneret vises. |
| `nb` (Norsk bokmål) | **UNVERIFIED** (`translationComplete("nb") === false`) | `/nb-no/` URL-ruter er tilføjet. 690/694 strenge adskiller sig fra dansk; 4 dashboard-strenge falder stadig tilbage til dansk (`dash.phaseBefore`, `dash.phaseDuring`, `dash.favoritesQuick`, `dash.manageClass`). Pakken er ikke redaktionelt QA'et. Mangelbanneret vises. |

## 4. URL-ruter

| Locale | Rute | Status |
|---|---|---|
| `da-dk` | `/da-dk/` | Virker. Marketing + studio. |
| `en-gb` | `/en-gb/` | Virker. Marketing + studio. |
| `de-de` | `/de-de/` | Virker. Marketing + studio. Oversættelsen er stadig uverificeret. |
| `sv-se` | `/sv-se/` | **Ruter tilføjet.** Studio og konto bruger svensk UI. Marketingkopi falder tilbage til engelsk og er `noindex`. Ikke en ny marketing-landing. |
| `nb-no` | `/nb-no/` | **Ruter tilføjet.** Studio og konto bruger norsk bokmål. Marketingkopi falder tilbage til engelsk og er `noindex`. Ikke en ny marketing-landing. |

URL-sproget er autoritativt på `klasse` og `konto` for alle fem locales. `translationComplete` forbliver `false` for `de`, `sv` og `nb`. Ingen af de tre sprog er releaseklare.
