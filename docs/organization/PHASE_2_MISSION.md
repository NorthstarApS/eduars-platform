# Eduars — Fase 2 Mission (Versionsstyret reference)

**Dato:** 28. december 2026 (CET)
**Autoritativ kilde:** Ejerens fulde, originale fase 2-mission er gemt ordret i [PHASE_2_MISSION_ORIGINAL.md](PHASE_2_MISSION_ORIGINAL.md). Dette dokument er kun en versionsstyret oversigt; ved enhver uoverensstemmelse gælder [PHASE_2_MISSION_ORIGINAL.md](PHASE_2_MISSION_ORIGINAL.md).
**Godkendelse:** Ejerens fase 2-mission og eksplicit godkendelse til udførelse på evo.
**Status:** Aktiv — første etape (organisation, governance, gæstemigrering/onboarding, modenhedsregister, Command Center-feed og datamodelstrategi).

## Overordnet retning

Fase 1 etablerede backup, private GitHub-repositories (`NorthstarApS/eduars-platform` og `NorthstarApS/numio`), permanent udviklingsmiljø på evo (`/mnt/ai-data2/eduars/`), isolerede worktrees, freeze-register, P0/P1-rettelser og en isoleret releasekandidat (`release/2026-12-28-rc1`).

Fase 2 løfter Eduars fra et teknisk fundament til et sammenhængende, professionelt undervisningsprodukt for lærere før, under og efter undervisningen — uden at røre produktion, frosset staging (`127.0.0.1:4188`), RC1 (`127.0.0.1:4288`), SkoleABC-checkout eller rigtige elevdata.

## Hovedkrav i fase 2

1. **Kilde-ingest og genoptagelse af tidligere missioner (sektion 2 & 13):** Alle tidligere designmissioner (inkl. de 10 Klassekassen-referencebilleder som kvalitetsbenchmark uden kopiering af assets), master prompts, modenhedsregister, Numio/Arcade-missioner og Command Center-opgaver skal kortlægges og genoptages efter afhængigheder og produktværdi.
2. **Seks permanente udviklingsspor (sektion 3), koordineret af Director:** 1 Eduars Platform Engineer, 2 Eduars Design & UX Agent, 3 Eduars Teaching Tools Agent, 4 Eduars Realtime & Numio Agent, 5 Eduars Internationalization Agent, 6 Eduars Independent QA & Control Agent. Hvert spor har permanent mission, ansvarsområde, prioriteret backlog, acceptkriterier, dokumenterede commits, regressionstests, afhængigheder og status i Command Center. Se [README.md](README.md).
3. **Autonom GitHub-adgang og teknisk governance (sektion 4):** To separate ed25519 deploy-nøgler med per-repo SSH-aliaser på evo (registreret på GitHub med skriveadgang efter ejerens godkendelse; se [GITHUB_GOVERNANCE_AND_DEPLOY_KEYS.md](GITHUB_GOVERNANCE_AND_DEPLOY_KEYS.md)), lokale pre-push hooks mod `main`/force-push og CI-workflow.
4. **Verificeret gæstemigrering og tom-konto-onboarding:** Testet i isoleret miljø med egen database og port; afgrænsede fejl rettet med tests.
5. **Gradvis datamodel-migrationsstrategi (sektion 7):** Konkret, faseopdelt plan oven på `docs/WORKSPACE_DATA_MODEL_RECOMMENDATION.md` uden total omskrivning.
6. **Permanent produktmodenhedsregister (sektion 15):** Seks kumulative niveauer pr. modul, bundet til konkret commit-ID og build-hash, ingen kunstige færdiggørelsesprocenter. Tidligere QA-resultater arves aldrig automatisk.
7. **Command Center-integration (sektion 16):** Maskinlæsbart status-feed (`/mnt/ai-data2/eduars/reports/command-center/eduars-status.json`) med generatorscript og ikke-destruktiv integrationspatch til `viniko-dashboard`.
8. **Kommende etaper i fase 2 (ikke i første etape):** Design- og UX-løft mod referencerne med original identitet (Spor 2), fælles drag & drop og færdiggørelse af eksisterende værktøjer (Spor 3), realtime-belastningstest og dyb Numio-integration (Spor 4), redaktionel i18n-færdiggørelse for alle fem sprog (Spor 5), systemmail-/Brevo-hærdning efter ejer-GO (Spor 1) og uafhængig QA (Spor 6).

## Produktionsbeskyttelse (ufravigelig)

- Ingen ændringer i produktion på `eduars.com`, Numio-produktion, frosset staging (`4188`), RC1 (`4288`), SkoleABC-checkout eller betalingssystemer.
- Ingen offentlig eksponering af interne udviklingsmiljøer.
- Ingen direkte push eller ukontrolleret merge til `main`.
- Ingen release uden ejerens udtrykkelige GO.
