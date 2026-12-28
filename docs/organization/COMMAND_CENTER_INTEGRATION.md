# Viniko Command Center — Eduars-integration (Sektion 16)

**Dato:** 28. december 2026 (CET)

## 1. Sådan virker `viniko-dashboard` i dag (verificeret read-only)

- **Frontend:** `~/Developer/viniko-dashboard/src/command/EduarsMaturity.tsx` (rute `/eduars`) henter `GET /eduars-maturity` via `stagingGet<Registry>("/eduars-maturity")`.
- **Lokal dev-middleware:** `scripts/staging-middleware.mjs:214` læser `private-snapshot/eduars-maturity.json`.
- **PHP BFF:** `bff/lib/command_ops.php:221` læser `eduars-maturity.json` via `viniko_staging_read('eduars-maturity.json')`.

## 2. Nyt maskinlæsbart feed på evo

Generatorscript i repoet: `scripts/generate-command-center-status.mjs`

Output på evo:
- `/mnt/ai-data2/eduars/reports/command-center/eduars-status.json` (fuldt organisations-, git-, worktree-, RC-, QA-, modenheds-, design-, blocker- og næste-handlinger-feed)
- `/mnt/ai-data2/eduars/reports/command-center/eduars-maturity.json` (100 % kompatibel med `viniko-dashboard`s eksisterende `EduarsMaturity.tsx`-skema)

## 3. Hvad `viniko-dashboard` mangler for fuld integration (ikke overskrevet)

`~/Developer/viniko-dashboard` og kørende Director-services er **ikke** ændret. En ikke-destruktiv integrationspatch ligger klar i:
`/mnt/ai-data2/eduars/reports/command-center/viniko-dashboard-integration.patch`

Den tilføjer:
1. En ny read-only rute `GET /eduars-status` i `scripts/staging-middleware.mjs` og `bff/lib/command_ops.php`, som læser `eduars-status.json`.
2. Synkronisering (copy/symlink eller cron-job på evo) fra `/mnt/ai-data2/eduars/reports/command-center/{eduars-status,eduars-maturity}.json` til dashboardets snapshot-mappe.
3. Valgfri udvidelse af `EduarsMaturity.tsx` til at vise aktive spor, branches, worktrees, blokerede opgaver og næste handlinger fra `/eduars-status`.
