# Rekonstruktion af udviklingshistorikken — Eduars & Numio

**Dato:** 28. december 2026 (CET)  
**Grundlag:** Fuld fil-for-fil sammenligning af de fem arbejdskopier fra `~/Developer/` mod det frosne staging-miljø på `evo` (`/opt/eduars-platform-staging`). Alle oprindelige kopier er sikret urørte i `/mnt/ai-data2/backups/eduars/20261228-213024-CET/`.

## 1. Verifikation mod frosset staging (`/opt/eduars-platform-staging`)

- **Resultat:** `VERIFIED` — Al kildekode (`src/`, `migrations/`, `tests/`, `scripts/`, `public/`, `package.json`, `vite.config.ts`) i hovedkopien `eduars-platform` er **100 % identisk** med `/opt/eduars-platform-staging`.
- **Eneste to forskelle** mellem hovedkopien og `/opt/eduars-platform-staging`:
  1. `EDUARS_RELEASE_CANDIDATE.md` har forskelligt indhold/tidsstempel.
  2. `docs/screenshots/eduars-control-rc-bxdd` findes kun i hovedkopien (ekskluderet fra Git; opbevares i backup og `/mnt/ai-data2/eduars/qa/screenshots/`).
- **Sikkerhedssanering før første push:** `src/server/auth.server.ts:11` indeholdt en hardkodet fallback-hemmelighed (`optionalEnv("BETTER_AUTH_SECRET") || "dev-only-..."`). Denne linje er ændret til `requiredEnv("BETTER_AUTH_SECRET")` i Git-baseline og i alle arkivbranches, så ingen hardkodet hemmelighed nogensinde publiceres til GitHub.

## 2. Sammenligning af de fem arbejdskopier

### A. `eduars-platform` -> `main` (og tag `staging-frozen-BxDdgWFU`)
- **Rolle:** Hovedkodebase for Eduars Platform (TanStack Start, React 19, Nitro, Better Auth, PostgreSQL).
- **Fælles/nyeste kode:** Indeholder `src/lib/classroom/stations.ts`, `src/components/classroom/ToolSplit.tsx`, `public/illustrations/eduars-racer.svg`, `docs/EDUARS_CONTROL_GUEST.md` og `docs/EDUARS_CONTROL_TOOLS.md`.
- **Datamodel:** 4 SQL-migrationer i `migrations/`; 44 tabeller i `eduars_staging`. `stationPlans` gemmes allerede i `workspace_snapshots.state`.

### B. `eduars-platform-design` -> `archive/design`
- **Unikke filer:** `DESIGN_HANDOFF.md`, `public/brand/eduars-logo-clear.png`, samt design-QA screenshots (bevaret i backup/`qa/`).
- **Kodeforskelle:** Ældre udgave af flere filer sammenlignet med `main` (mangler bl.a. `stations.ts`); afvigelser i `StudentJoin.tsx`, `GroupsTool.tsx`, `SeatingTool.tsx`, `TimerStudio.tsx`, `guest-migrate.ts`, `i18n.ts`, `storage.ts`, `classroom.css`, `package.json`, `vite.config.ts`.
- **Konklusion:** Må **ikke** flettes blindt. `DESIGN_HANDOFF.md` og `eduars-logo-clear.png` kan hentes selektivt ind i en fremtidig `design/*`-branch.

### C. `eduars-platform-i18n` -> `archive/i18n`
- **Unikke filer/ændringer:** 654/654 oversatte nøgler for `de`, `sv` og `nb` i `src/lib/classroom/i18n.ts`, opdateret `EDUARS_I18N_COVERAGE.md`, samt `scripts/control-i18n-login-debug.mjs`.
- **Regression/konfliktrisiko:** Kopien er forgrenet før `stations.ts`, `ToolSplit.tsx` og `eduars-racer.svg` blev tilføjet i hovedkopien. Blind merge ville derfor fjerne nyere værktøjsfunktionalitet.
- **Konklusion:** Bevaret urørt på `archive/i18n`. Oversættelserne skal senere flettes selektivt ind (P1) uden at røre nyere komponenter.

### D. `eduars-platform-tools` -> `archive/tools`
- **Unikke filer/ændringer:** `docs/EDUARS_TOOLS_FIX.md`, `scripts/tools-fix-verify.mjs`, samt ændringer i `src/server/workspace.server.ts`, `src/server/env.server.ts`, `scripts/migrate.mjs` og udvalgte værktøjskomponenter.
- **Konflikt/afvist ændring:** `src/server/workspace.server.ts` forsøger at blande `stationPlan` ind i `group_sets.settings`. Da `stationPlans` allerede gemmes i `workspace_snapshots.state` og `group_sets` er write-only, må denne ændring **ikke** flettes ind i `main` (jf. audit og P0.4). Den er bevaret på `archive/tools` som fuld dokumentation.

### E. `numio-game-mode` -> separat repo `NorthstarApS/numio`
- **Rolle:** Selvstændig Arcade / Curve Lab-udviklingskopi for Numio (Node.js server + browser-spilmotor + 7 testscripts i `tests/`).
- **Status:** Udskilt i eget privat repository `NorthstarApS/numio` for at holde arkitekturen ren og uafhængig.
