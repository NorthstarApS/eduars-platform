# Branchstrategi — Eduars Platform

Denne branchstrategi gælder for `NorthstarApS/eduars-platform` og tilsvarende for `NorthstarApS/numio`.

## Faste branches

| Branch | Formål | Regler |
|---|---|---|
| `main` | Stabil, beskyttet hovedlinje | Ingen direkte commits. Kræver review/godkendelse. |
| `develop` | Løbende integration af afprøvede rettelser og features | Udgangspunkt for nye `fix/*`, `feature/*`, `design/*` og `qa/*` branches. |

## Kortlivede arbejdsbranches

- `fix/<kort-navn>` — P0/P1 fejlrettelser (f.eks. `fix/p0-1-conflict-handling`, `fix/p0-2-auth-and-rate-limit`).
- `feature/<kort-navn>` — Nye funktioner og moduler.
- `design/<kort-navn>` — Designsystem, kontrast, responsivitet og layout.
- `qa/<kort-navn>` — Regressionstests og QA-kontrolscripts.
- `release/<version-eller-dato>` — Frosset releasekandidat til uafhængig QA.

## Arkivbranches (bevaret historik)

- `archive/design` — Unikt arbejde fra `~/Developer/eduars-platform-design` (bl.a. `DESIGN_HANDOFF.md` og `public/brand/eduars-logo-clear.png`).
- `archive/i18n` — Unikt arbejde fra `~/Developer/eduars-platform-i18n` (654/654 oversatte nøgler for `de/sv/nb`, `EDUARS_I18N_COVERAGE.md`, debug-script).
- `archive/tools` — Unikt arbejde fra `~/Developer/eduars-platform-tools` (inkl. `docs/EDUARS_TOOLS_FIX.md`, `scripts/tools-fix-verify.mjs` samt den afviste `workspace.server.ts`-ændring, bevaret som dokumentation).

## Frosset staging-reference

- Tag: `staging-frozen-BxDdgWFU`
- Build-artefakt: `/assets/index-BxDdgWFU.js`
- SHA-256: `13dbfa97bc4a6b6fe76b4b9f2128c3d0d1ff8b1c5ae47c17d5cc573c38edcd3c`
