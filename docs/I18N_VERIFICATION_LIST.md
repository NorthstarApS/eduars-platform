# Eduars i18n — Verificerede vs. uverificerede oversættelser (P1.4)

**Dato:** 28. december 2026  
**Branch:** `feature/p1-i18n-verified`  
**Reference:** Sammenligning mellem `develop` og `archive/i18n` (`5c11bf8`)

## 1. Gennemgang af `archive/i18n`

En fuld fil-for-fil-sammenligning mellem `develop` og `archive/i18n` (`5c11bf8`) viser:

- `archive/i18n` indeholder **0** nye oversættelsesnøgler i forhold til `develop`. Alle 654 nøgler for `de`, `sv` og `nb` fra `archive/i18n` var allerede indeholdt i hovedkopien (`main`/`develop`), som derudover har 31 nyere nøgler (i alt 685 nøgler).
- `archive/i18n` er en ældre arbejdskopi, der mangler senere rettelser i bl.a. `BoardTool.tsx`, `GroupsTool.tsx`, `SeatingTool.tsx`, `TimerStudio.tsx`, `StudentJoin.tsx` og `classroom.css`. Disse ældre filer er **ikke** flettet ind.

## 2. Verificerede oversættelser (integreret)

| Sprog | Status | Dækning | Bemærkning |
|---|---|---|---|
| `da` (Dansk) | **VERIFIED** (`translationComplete("da") === true`) | 685 / 685 | Kildesprog. |
| `en` (Engelsk) | **VERIFIED** (`translationComplete("en") === true`) | 685 / 685 (inkl. ~18 ægte fællesord/brands som `eduars.`, `Start`, `Pause`, `Offline`, `Brain Break`, `Numio`, `Exit ticket`, `Video`, `Whiteboard`) | 90 tidligere danske fallback-strenge i `brain`, `seating`, `books`, `video`, `wheel`, `live` og `exit` er oversat og verificeret i P1.4. |

## 3. Uverificerede / ekskluderede oversættelser (kræver redaktionel QA)

Følgende sprogpakker findes i `src/lib/classroom/i18n.ts`, men er **ekskluderet fra verificeret/releaseklar status** (`translationComplete() === false`, så mangelbanneret vises ærligt i UI):

| Sprog | Status | Årsag til ekskludering / åbent punkt |
|---|---|---|
| `de` (Tysk) | **UNVERIFIED** (685/685 strenge indlæst, men ikke modersmåls-QA'et) | `/de-de/klasse/` bruger nu tysk UI via URL-locale (P1.1), men hele ordlisten kræver redaktionel gennemgang af tyskfaglig/modersmålstalende før `translationComplete("de")` må sættes til `true`. |
| `sv` (Svensk) | **EXCLUDED / UNVERIFIED** | 685/685 maskin-/udkaststrenge uden redaktionel QA, og ingen `/sv-se/` URL-rute etableret endnu. |
| `nb` (Norsk bokmål) | **EXCLUDED / UNVERIFIED** | 685/685 maskin-/udkaststrenge uden redaktionel QA, og ingen `/nb-no/` URL-rute etableret endnu. |
