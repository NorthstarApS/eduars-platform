# Eduars — P0 Verifikationsrapport (P0.1–P0.5)

**Dato:** 28. december 2026 (Europe/Copenhagen, CET / UTC+1)  
**Udført af:** Grok Bot (isoleret udviklings- og testkørsel på `evo`)  
**Release-status:** `NOT RELEASE READY` *(ingen selvgodkendelse; afventer P1 samt uafhængig QA på isoleret releasekandidat)*  
**Frosset staging (`/opt/eduars-platform-staging`, `eduars_staging`):** Urørt, ikke genstartet.  
**`main`-branch:** Urørt på `eac36a8`.

---

## 1. Oversigt over P0-branches og individuelle kørsler

| Opgave | Branch | Commit-ID | Build-artefakt & SHA-256 | Testmiljø (isoleret DB) | Forventet resultat | Faktisk resultat | Status |
|---|---|---|---|---|---|---|---|
| **P0.1** Beskyttelse mod datatab | `fix/p0-1-workspace-conflict` | `f7b12dcd067ec36918da5cc8670e7cd2ee516021` | `index-BXtWb26Y.js` (`a80baf68...78f587`) | `evo`, `eduars_test_p01` | Stale revision udløser konflikt uden lydløs overskrivning; lokal backup, dialog og gendannelse virker | 4/4 nye tests + 35/35 eksisterende tests bestået; build + typecheck OK | **PASS** |
| **P0.2** Login og sikkerhed | `fix/p0-2-auth-security` | `14f48c5fdc2a67e63a2d6b356038ee66f43d2840` | `index-BxDdgWFU.js` (`13dbfa97...cd3c`) | `evo`, `eduars_test_p02` | Streng secret-validering, hashet `teacherToken` (ingen klartekst i DB/disk), rate limit `429`, testflag blokeret i prod, lærerisolation | 5/5 nye tests + 35/35 eksisterende tests bestået; build + typecheck OK | **PASS** |
| **P0.3** Systemmails (lokal sink + mock Brevo) | `feature/p0-3-system-mail` | `52dc968b0b2f31a644d9001dc686efdcfaee0a67` | `index-BxDdgWFU.js` (`13dbfa97...cd3c`) | `evo`, `eduars_test_p03` | Additiv `005`-migration, Brevo v3-transport m. Eduars-variabler, skabeloner, status og fejlhåndtering uden nøglelæk | 3/3 nye tests + 35/35 eksisterende tests bestået; ingen rigtig mail sendt | **PASS** *(mock/sink)* |
| **P0.3** Systemmails (reel Brevo-levering) | `feature/p0-3-system-mail` | `52dc968b0b2f31a644d9001dc686efdcfaee0a67` | `index-BxDdgWFU.js` (`13dbfa97...cd3c`) | Ekstern Brevo API | Reel e-maillevering til autoriseret testmodtager | Ikke udført: ingen autoriseret testmodtager angivet, og separat Eduars Brevo-nøgle/SPF/DKIM ikke opsat | **UNVERIFIED / BLOCKED** |
| **P0.4** Stationsplan og grupper | `fix/p0-4-station-plan` | `7cab11401bc86b73c4f1bc7cfa7b48602224f501` | `index-BxDdgWFU.js` (`13dbfa97...cd3c`) | `evo`, `eduars_test_p04` | `stationPlans` gemmes i `workspace_snapshots.state`; `group_sets.settings` urørt; `archive/tools` bevaret; roadmap dokumenteret | 1/1 ny test + 35/35 eksisterende tests bestået; build + typecheck OK | **PASS** |
| **P0.5** Live-rum | `fix/p0-5-live-rooms` | `f0fcc1b9733cfab3780412b4444f6eeecf8f08b9` | `index-BxDdgWFU.js` (`13dbfa97...cd3c`) | `evo`, `eduars_test_p05` | Additiv `006`-migration, individuel rum-persistens i transaktion, idempotent event-append, enkelt-rum reconnect, `closed_at`-persistens | 3/3 nye tests + 35/35 eksisterende tests bestået; build + typecheck OK | **PASS** |

---

## 2. Kombineret integration på `develop`

- **Integrationscommit (før QA-resumé):** `335435f244e5dca11489e1f0ab11917971bfed52`
- **Build-artefakt & SHA-256:** `.output/public/assets/index-BXtWb26Y.js` — `a80baf689ff863a99aed53c33b37dcbd2369a181d4b00cc39852a37c6d78f587`
- **Testmiljø:** `evo`, `/mnt/ai-data2/eduars/dev/develop-integration`, dedikeret database `eduars_dev`, port `4277`, `dev.env` uden for Git (`chmod 600`).
- **Migrationer anvendt:** `001`–`004` + additive `005_mail_delivery_status.sql` og `006_live_rooms_integrity.sql`.
- **Kombinerede testresultater:**
  - `npm run typecheck`: **PASS**
  - `npm run build`: **PASS**
  - `npm test` (eksisterende 35 tests): **PASS** (35/35)
  - `tests/p0-1-workspace-conflict.test.ts`: **PASS** (4/4)
  - `tests/p0-2-auth-security.test.ts`: **PASS** (5/5)
  - `tests/p0-3-system-mail.test.ts`: **PASS** (3/3, lokal sink + mocket Brevo)
  - `tests/p0-4-station-plan.test.ts`: **PASS** (1/1)
  - `tests/p0-5-live-rooms.test.ts`: **PASS** (3/3, inkl. verificeret hashet `teacherToken` + individuel persistens)
  - **Total:** **51/51 automatiske tests PASS** (0 fail, 0 skipped).

---

## 3. Åbne blokeringer og næste skridt

1. **Reel Brevo-levering (P0.3) er `UNVERIFIED / BLOCKED`:** Kræver separat Eduars Brevo API-nøgle (`EDUARS_BREVO_API_KEY`), DNS-verifikation (SPF/DKIM/DMARC på `eduars.com`) og en eksplicit godkendt testmodtager.
2. **Browser-QA på UI-dialog for P0.1:** `WorkspaceConflictDialog` er bygget og integreret i `ClassroomShell.tsx`, men live browser-QA (screenshots på desktop/mobil) afventer den uafhængige QA-fase (sektion 10) på isoleret releasekandidat.
3. **Næste fase:** P1-rettelser (URL-sprog, kontrast, mobil-topbar, klasseoprettelse på mobil, verificerede oversættelser, serverlagring af tjeklister/videoforløb/Brain Break-favoritter) i nye isolerede branches fra `develop`.
