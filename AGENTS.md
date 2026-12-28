# AGENTS.md — Arbejdsregler for udviklingsagenter på Eduars

Dette dokument gælder for **GrokBot, GrokBuild, Cursor og alle fremtidige udviklingsagenter**, der arbejder på `NorthstarApS/eduars-platform` og på serveren `evo` (`/mnt/ai-data2/eduars/`).

## 1. Grundprincipper

- **Primært udviklingssted:** `/mnt/ai-data2/eduars/` på `evo` (`10.0.0.10`). Udvikling må ikke afhænge af lokale mapper på MacBook.
- **Isoleret arbejde:** Enhver agent SKAL arbejde i sin egen branch og helst i sin egen Git-worktree under `/mnt/ai-data2/eduars/worktrees/<branch-navn>`.
- **Ingen overskrivning:** Ingen agent må pushe direkte til `main`, bruge `git push --force` på fælles branches, slette andres branches eller overskrive andres ucommittede arbejde.
- **Sporbarhed:** Alle ændringer skal være små, afgrænsede, dokumenterede og sporbare gennem commits.

## 2. Branchstrategi

- `main`: Beskyttet hovedlinje. Kun gennemgåede og godkendte ændringer må flettes hertil.
- `develop`: Integrationsbranch for verificerede ændringer før releasekandidater.
- `release/*`: Frosne releasekandidater klar til uafhængig QA.
- `feature/*`: Nye funktioner (f.eks. `feature/teacher-remote`).
- `fix/*`: Afgrænsede fejlrettelser (f.eks. `fix/p0-conflict-dialog`, `fix/p0-auth-secret`).
- `design/*`: Visuelle og UI-forbedringer.
- `qa/*`: Testscripts, automatiserede regressionstests og QA-opdateringer.
- `archive/*`: Skrivebeskyttede historiske spor fra tidligere arbejdskopier (`archive/design`, `archive/i18n`, `archive/tools`). Må aldrig overskrives eller flettes blindt.

## 3. Oprettelse af isoleret worktree på evo

```bash
cd /mnt/ai-data2/eduars/repos/eduars-platform
git fetch --all
git worktree add /mnt/ai-data2/eduars/worktrees/fix-p0-eksempel -b fix/p0-eksempel develop
```

Når opgaven er afsluttet og gennemgået, fjernes worktreen rent med `git worktree remove`.

## 4. Hemmeligheder og persondata

- Commit **aldrig** `.env`, `.data/`, databasedumps, API-nøgler, session secrets, private nøgler, elevdata eller QA-skærmbilleder med rigtige brugerdata.
- `BETTER_AUTH_SECRET` må **aldrig** have en hardkodet reserveværdi i kildekoden. Brug altid `requiredEnv("BETTER_AUTH_SECRET")`.
- Kør secret-scan før hvert push.

## 5. Miljø- og produktionsbeskyttelse

- **Frosset staging (`/opt/eduars-platform-staging`, port `4188`, `eduars-platform-staging.service`):** Må IKKE genstartes, flyttes eller ændres under udvikling.
- **Produktion (`eduars.com`):** Må IKKE ændres uden udtrykkelig skriftlig godkendelse fra Torben Schmidt.
- **Nye releasekandidater:** Skal altid køre i en ny, isoleret port og separat PostgreSQL-database.

## 6. Freeze-register og uafhængig QA

- Enhver ny build, der skal testes eller udrulles, skal registreres i `docs/FREEZE_REGISTER.md` og `docs/freeze-register.json` med Commit-ID, Build-ID, Build-hash og databaseversion.
- **Ingen arvet godkendelse:** En ny build arver **aldrig** automatisk tidligere QA-godkendelser.
- En udviklingsagent må ikke godkende sine egne ændringer som releaseklare.
