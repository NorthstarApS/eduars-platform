# EDUARS — Permanent Overdragelsesrapport til GrokBuild og Viniko Director

**Dato:** 28. december 2026 (Europe/Copenhagen, CET / UTC+1)  
**Udarbejdet af:** Grok Bot (Phase 1: Project Recovery, Git Foundation, P0/P1 & RC1 QA)  
**Status:** `PENDING_INDEPENDENT_QA` *(Releasekandidat RC1 er klar til uafhængig QA — ikke godkendt som releaseklar endnu)*

---

## 1. Repository-struktur og permanent udviklingsmiljø på `evo`

Udviklingen er nu permanent forankret på `evo` (`10.0.0.10`) under `/mnt/ai-data2/eduars/` og uafhængig af MacBook (`~/Developer` er urørt):

- **Private GitHub-repositories (NorthstarApS):**
  - `https://github.com/NorthstarApS/eduars-platform` (primært repository)
  - `https://github.com/NorthstarApS/numio` (standalone Numio, commit `f3de244`)
- **Mappestruktur på `evo`:**
  - `/mnt/ai-data2/eduars/repos/eduars-platform` — primært lokalt Git-repository
  - `/mnt/ai-data2/eduars/dev/develop-integration` — integrationsworktree på `develop` (port `4277`, database `eduars_dev`, `/mnt/ai-data2/eduars/dev/dev.env`)
  - `/mnt/ai-data2/eduars/worktrees/` — isolerede Git-worktrees pr. opgave/branch
  - `/mnt/ai-data2/eduars/qa/rc-2026-12-28/` — isoleret releasekandidat RC1 (`app/`, `rc1.env`, `build-hash.json`, `qa-results.json`, `RC1_QA_REPORT_2026-12-28.md`)
  - `/mnt/ai-data2/eduars/qa/screenshots/rc-2026-12-28/` — Playwright-skærmbilleder fra RC1-QA
  - `/mnt/ai-data2/eduars/reports/` — overdragelses- og statusrapporter
  - `/mnt/ai-data2/backups/eduars/20261228-213024-CET/` — skrivebeskyttet, checksum-verificeret backup af alle 5 oprindelige kopier + staging + database
- **Frosset staging (URØRT):** `/opt/eduars-platform-staging`, port `4188`, `eduars-platform-staging.service`, database `eduars_staging`. Må ikke genstartes eller overskrives uden godkendelse.

---

## 2. Branch-oversigt og commits

| Branch | Formål | Seneste commit | Status |
|---|---|---|---|
| `main` | Beskyttet hovedlinje (uændret siden Git-etablering) | `eac36a8` | Urørt (kræver uafhængig godkendelse før merge) |
| `develop` | Integrationsbranch (P0 + P0-hærdning + P1 + docs) | *(se git log)* | Alle 66 automatiske tests PASS |
| `release/2026-12-28-rc1` | Frosset releasekandidat RC1 | `99f3f52` | 7/7 Playwright browser-QA PASS (`PENDING_INDEPENDENT_QA`) |
| `fix/p0-1-workspace-conflict` | P0.1 Konfliktdetektion, dialog & lokal backup | `f7b12dc` | Flettet i `develop` |
| `fix/p0-2-auth-security` | P0.2 Auth-secrets, hashet live-token, rate limits | `14f48c5` | Flettet i `develop` |
| `feature/p0-3-system-mail` | P0.3 Eduars Brevo-transport, skabeloner & leveringsstatus | `52dc968` | Flettet i `develop` |
| `fix/p0-4-station-plan` | P0.4 Stationsplan i `workspace_snapshots`, isolerede grupper | `7cab114` | Flettet i `develop` |
| `fix/p0-5-live-rooms` | P0.5 Individuel live-rum-persistens & idempotente events | `f0fcc1b` | Flettet i `develop` |
| `fix/p0-hardening` | P0-gennemgang: `npm test` alle tests, fuld `.output`-hash, streng revision, proxy-sikre klasselokalets rate limits, multi-tab resume, polling backoff, welcome/security mails & outbox-redaktion | *(se git log)* | Flettet i `develop` |
| `fix/p1-url-locale` | P1.1 URL-sprog styrer app-sproget på `klasse` & `konto` | `4c7ef1e` | Flettet i `develop` |
| `design/p1-contrast` | P1.2 Fix af `styles.css:58` link-kaskade & WCAG AA CTA-kontrast | `a09eb8b` | Flettet i `develop` |
| `fix/p1-mobile-topbar-classes` | P1.3 Mobil topbar (390px) & altid synlig klasseoprettelse | `4bd0d41` | Flettet i `develop` |
| `fix/p1-desktop-topbar-overlap` | P1.3b Fix af `.edu-date` overlap ved 1440px fundet i RC1-QA | `3daf6cd` | Flettet i `develop` og `rc1` |
| `feature/p1-i18n-verified` | P1.4 Verificerede engelske oversættelser + i18n-verifikationsliste | `5e0aa4f` | Flettet i `develop` |
| `feature/p1-tool-persistence` | P1.5 Permanent serverlagring af tjekliste, video, Brain Break-favoritter & tavle-widgets + engangsmigrering | *(se git log)* | Flettet i `develop` |
| `archive/design`, `archive/i18n`, `archive/tools` | Skrivebeskyttede arkivbranches fra de 3 sidekopier | `af0a36e`, `5c11bf8`, `2e3bf15` | Bevaret urørt |

---

## 3. Gennemførte ændringer (P0, P0-hærdning & P1)

1. **P0.1 Datatabsbeskyttelse:** Server-side streng revisionskontrol (`revision !== serverRev` -> `409`), `WorkspaceConflictDialog` i `ClassroomShell.tsx` med 3 valg (behold lokal, flet, brug server + lokal gendannelseskopi).
2. **P0.2 Login & sikkerhed:** Ingen hardkodede reservehemmeligheder; SHA-256-hashede lærertokens i `live_sessions` (aldrig klartekst); multi-tab `issueTeacherToken()` så en ny fane ikke låser den første fane ude; proxy-sikker `clientIpFromRequest()` (`EDUARS_TRUST_PROXY` krævet før `X-Forwarded-For` stoles på); klasselokale-dimensionerede rate limits (180 joins/min, 3000 polls/min pr. IP+rumkode, stramme grænser for ugyldige koder).
3. **P0.3 Systemmails:** Separat Eduars Brevo v3-transport i `mail.server.ts` med leveringsstatus i `mail_outbox` (additiv migration `005`), velkomstmail efter e-mailbekræftelse og sikkerhedsnotifikation efter kodeordsnulstilling i `auth.server.ts`, samt automatisk redaktion af følsomme auth-links i `mail_outbox` ved reel Brevo-transport.
4. **P0.4 Stationsplan & grupper:** `stationPlans` forbliver i `workspace_snapshots.state` uden at røre `group_sets.settings`. Langsigtet datamodel-anbefaling dokumenteret i repoet.
5. **P0.5 Live-rum:** Individuel rum-persistens i transaktion (additiv migration `006`), idempotente events, samt klient-polling i `RoomLobby.tsx` og `StudentJoin.tsx` med fejlhåndtering og eksponentiel backoff (900ms -> 10s).
6. **Build-hash & testrunner:** `scripts/build-hash.mjs` (`npm run build:hash`) hasher hele `.output/` (både klient og server); `npm test` kører alle `tests/*.test.mjs` og `tests/*.test.ts` (66/66 PASS).
7. **P1.1–P1.5:** URL-locale styrer sproget (`/de-de/klasse/` -> tysk, `/en-gb/klasse/` -> engelsk); WCAG AA-kontrast (min. 6.14:1 på primære CTA'er); 390px mobil topbar uden overflow og med direkte adgang til klasseoprettelse; 90 manglende engelske nøgler oversat og `docs/I18N_VERIFICATION_LIST.md` oprettet; permanent serverlagring af tjekliste, videoforløb, Brain Break-favoritter og tavle-widget-favoritter/seneste med sikker engangsmigrering fra `localStorage`.

---

## 4. Testresultater & RC1-status

- **Automatiske tests (`npm test` på `develop`):** **66/66 PASS** (0 fail, 0 skipped).
- **Playwright browser-QA på isoleret RC1 (`http://127.0.0.1:4288`, db `eduars_rc1`, commit `99f3f52`, build-hash `6b41477c52a5fa119e897259f44042a8292d113ebab5ec58fa633fad87982362`):**
  - **7/7 gennemførte browser-tests PASS** (URL-locale, CTA-kontrast, mobil topbar + klasseoprettelse, login + lokal mailverifikation, konfliktdialog + flet, frisk-session serverpersistens for tjekliste/video/Brain Break-favoritter, live-rum smoke + hashet token i PostgreSQL).
  - **1 BLOCKED:** Reel Brevo-afsendelse (afventer separat `EDUARS_BREVO_API_KEY`, DNS SPF/DKIM/DMARC på `eduars.com` og godkendt testmodtager).
  - **1 UNVERIFIED:** Modersmåls-/redaktionel QA af `de`, `sv` og `nb` oversættelser.
- **Freeze-register:** Opdateret i `docs/freeze-register.json` og `docs/FREEZE_REGISTER.md` med status `PENDING_INDEPENDENT_QA`.

---

## 5. Åbne problemer og begrænsninger

1. **GitHub-adgang direkte fra `evo`:** `evo` har ingen GitHub-credentials; push er udført via MacBook `gh`-login. En scoped deploy key til de to private repos kan oprettes på `evo` ved godkendelse.
2. **Branch protection på `main`:** GitHub Free tillader ikke branch protection rules på private repos; beskyttelse håndhæves derfor procesmæssigt via `AGENTS.md`.
3. **Reel Brevo-levering (P0.3):** `BLOCKED` indtil separat Eduars Brevo-nøgle, DNS-verifikation på `eduars.com` og godkendt testmodtager foreligger.
4. **Oversættelser (`de`/`sv`/`nb`):** Kræver redaktionel QA før `translationComplete()` kan sættes til `true`, og `/sv-se/` + `/nb-no/` mangler stadig URL-ruter.
5. **Uafhængig QA-godkendelse af RC1:** RC1 (`release/2026-12-28-rc1`, port `4288`) afventer ejerens/uafhængig QA-gennemgang før eventuel promotion til staging eller `main`.

---

## 6. Arkitekturbeslutninger

- **Workspace-sandhedskilde:** `workspace_snapshots.state` (JSONB med optimistisk låsning via `revision`) er autoritativ kilde for både `stationPlans` og værktøjsdata (`checklist`, `videoSetup`, `brainFavs`, `boardWidgetFavs`, `boardWidgetRecent`). `projectState()` forbliver skrive-skyggespejl uden at overskrive brugerdata.
- **Additive migrationer:** Kun additive SQL-migrationer (`005_mail_delivery_status.sql`, `006_live_rooms_integrity.sql`); ingen destruktive ændringer.
- **Produktionsbuild-krav:** `vite build` SKAL altid køres med `NODE_ENV=production` for at undgå `jsxDEV`-runtimefejl i Nitro SSR.

---

## 7. Sådan fortsætter GrokBuild og Director direkte fra GitHub og `evo`

1. **Hent seneste kode på `evo`:**
   ```bash
   cd /mnt/ai-data2/eduars/repos/eduars-platform
   git status
   git worktree add /mnt/ai-data2/eduars/worktrees/<opgave> -b fix/<opgave> develop
   ```
   (Eller klon `https://github.com/NorthstarApS/eduars-platform` i GrokBuild og opret en branch fra `develop`.)
2. **Kør tests og fuld build-hash:**
   ```bash
   set -a && source /mnt/ai-data2/eduars/dev/dev.env && set +a
   npm run typecheck
   npm test
   NODE_ENV=production npm run build
   npm run build:hash
   ```
3. **Næste anbefalede opgaver (Phase 2):**
   - Uafhængig QA-gennemgang af RC1 på `127.0.0.1:4288` (eller promotion til staging efter ejerens GO).
   - Opsætning af separat `EDUARS_BREVO_API_KEY` + DNS på `eduars.com` og verifikation af rigtig maillevering til godkendt testmodtager.
   - Redaktionel gennemgang af tysk (`de`), svensk (`sv`) og norsk (`nb`) samt oprettelse af `/sv-se/`- og `/nb-no/`-ruter.
   - Beslutning om scoped GitHub deploy key på `evo` til direkte push/pull.
