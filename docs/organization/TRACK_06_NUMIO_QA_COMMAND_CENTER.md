# Spor 6 — Numio-integration, Uafhængig QA, Modenhedsregister & Command Center

**Ansvarlig i nuværende opsætning:** GrokBot / GrokBuild (køres i isolerede worktrees — ingen permanent autonom baggrundsagent).
**Kodeejerskab:** `docs/maturity/*`, `docs/FREEZE_REGISTER.md`, `docs/freeze-register.json`, `docs/organization/*`, `scripts/generate-command-center-status.mjs`, QA-rapporter under `/mnt/ai-data2/eduars/reports/`.

## Prioriteret backlog

1. **[P0 — Udført i etape 1]** Permanent produktmodenhedsregister (`docs/maturity/PRODUCT_MATURITY_REGISTER.md` + `.json`) bundet til commit og build-hash.
2. **[P0 — Udført i etape 1]** Maskinlæsbart Command Center-feed (`/mnt/ai-data2/eduars/reports/command-center/eduars-status.json`) + generatorscript + integrationspatch til `viniko-dashboard`.
3. **[P0 — Igangværende parallelt]** Indsamle resultat fra den uafhængige QA-worker på RC1 (`release/2026-12-28-rc1`) og opdatere freeze- og modenhedsregistret på baggrund af dens evidens.
4. **[P1 — Etape 3]** Konkret arkitektur- og integrationsplan for dyb **Numio-integration** (baseret på `NorthstarApS/numio` `docs/ARCADE-STATUS.md`, `docs/EDUARS-PREP.md` og `docs/MISSION-02.md`): fælles session/SSO, deling af matematikopgaver og Curve Lab/Regnesprint direkte fra Eduars-tavlen.

## Acceptkriterier

- Ingen udvikler må godkende egne ændringer til modenhedsniveau 6.
- Enhver ny build nulstiller/re-verificerer uafhængig QA-status; ingen automatisk arv af tidligere godkendelser.
- Ingen kunstige færdiggørelsesprocenter i hverken markdown eller JSON-feeds.
