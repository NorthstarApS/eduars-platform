# Eduars — Fase 2 Mission (Versionsstyret reference)

**Dato:** 28. december 2026 (CET)
**Kilde:** Ejerens fase 2-mission (t169u) og eksplicit godkendelse til udførelse på evo.
**Status:** Aktiv — første etape (organisation, governance, gæstemigrering/onboarding, modenhedsregister, Command Center-feed og datamodelstrategi).

## Overordnet retning

Fase 1 etablerede backup, private GitHub-repositories (`NorthstarApS/eduars-platform` og `NorthstarApS/numio`), permanent udviklingsmiljø på evo (`/mnt/ai-data2/eduars/`), isolerede worktrees, freeze-register, P0/P1-rettelser og en isoleret releasekandidat (`release/2026-12-28-rc1`).

Fase 2 løfter Eduars fra et teknisk fundament til et sammenhængende, professionelt undervisningsprodukt for lærere før, under og efter undervisningen — uden at røre produktion, frosset staging (`127.0.0.1:4188`), RC1 (`127.0.0.1:4288`), SkoleABC-checkout eller rigtige elevdata.

## Hovedkrav i fase 2

1. **Kilde-ingest og genoptagelse af tidligere missioner (sektion 2 & 13):** Alle tidligere designmissioner (inkl. de 10 Klassekassen-referencebilleder som kvalitetsbenchmark uden kopiering af assets), master prompts, modenhedsregister, Numio/Arcade-missioner og Command Center-opgaver skal kortlægges og genoptages efter afhængigheder og produktværdi.
2. **Seks strukturerede arbejdsspor (sektion 3):** Klar ansvarsfordeling, kodeejerskab (så ingen to spor redigerer samme centrale komponenter samtidigt), prioriteret backlog og acceptkriterier.
3. **Autonom GitHub-adgang og teknisk governance (sektion 4):** To separate ed25519 deploy-nøgler med per-repo SSH-aliaser på evo (afventer ejerens godkendelse før registrering på GitHub), lokale pre-push hooks mod `main`/force-push og CI-workflow.
4. **Verificeret gæstemigrering og tom-konto-onboarding:** Testet i isoleret miljø med egen database og port; afgrænsede fejl rettet med tests.
5. **Gradvis datamodel-migrationsstrategi (sektion 7):** Konkret, faseopdelt plan oven på `docs/WORKSPACE_DATA_MODEL_RECOMMENDATION.md` uden total omskrivning.
6. **Permanent produktmodenhedsregister (sektion 15):** Seks kumulative niveauer pr. modul, bundet til konkret commit-ID og build-hash, ingen kunstige færdiggørelsesprocenter. Tidligere QA-resultater arves aldrig automatisk.
7. **Command Center-integration (sektion 16):** Maskinlæsbart status-feed (`/mnt/ai-data2/eduars/reports/command-center/eduars-status.json`) med generatorscript og ikke-destruktiv integrationspatch til `viniko-dashboard`.
8. **Kommende etaper i fase 2 (ikke i første etape):** Design- og UX-løft mod referencerne, Eduars Board & klasseplan med drag & drop, realtime-belastningstest, dyb Numio-integration, redaktionel i18n-færdiggørelse (`de/sv/nb`) og Brevo-mailhærdning efter ejer-GO.

## Produktionsbeskyttelse (ufravigelig)

- Ingen ændringer i produktion på `eduars.com`, Numio-produktion, frosset staging (`4188`), RC1 (`4288`), SkoleABC-checkout eller betalingssystemer.
- Ingen offentlig eksponering af interne udviklingsmiljøer.
- Ingen direkte push eller ukontrolleret merge til `main`.
- Ingen release uden ejerens udtrykkelige GO.
