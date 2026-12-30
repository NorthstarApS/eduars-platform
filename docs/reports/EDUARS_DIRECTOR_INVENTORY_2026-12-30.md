# Eduars Director-inventar — 30. december 2026

**Rolle:** Director  
**Integrationsbranch:** `integrate/eduars-20261231-director`  
**Udgangspunkt efter fetch:** GrokBuilds nyeste head `fix/grokbuild-wave2-quiz-reports-viewport` @ `f813a0e6b9351a8ea627466f8dda73b9340a3f49`  
**Fetch:** Udført 30. december 2026. Ingen af de navngivne spor havde flyttet sig fra de forventede SHA'er. GrokBuild havde dog nyere commits efter `feature/grokbuild-wave2-exit`.

Denne liste dokumenterer beslutningen for hvert spor. Intet arbejde er slettet. Release, `develop` og `main` er ikke ændret.

## Fetch-kontrol af navngivne spor

| Spor | Forventet | Efter fetch | Flyttet? |
|---|---|---|---|
| `feature/grokbuild-wave2-exit` | `7cfe267136c6691a28d2558c44973508d84dd9c6` | samme | nej |
| `release/2026-12-30-rc3` | `d8ce85c` | `d8ce85cb9f500bb5f473b32692d76f25596357ef` | nej |
| `fix/grokbuild-wave4-remain` | `c6e1ea2` | `c6e1ea2af284bd787c34d270134688ba5de542b0` | nej |
| `feature/grokbuild-wave3-gaps` | `a5a50ab` | `a5a50abacbe56e28a256c8f1d4a35b0c720895c5` | nej |
| `fix/grokbuild-live-samekind-cap` | `6035b48` | `6035b48d4b52d8fdd771502fce6bb3240eff346b` | nej |
| `feature/claude-platform-system-mail` | `9a4429ecdfd03631d2d967562d1934798a48be54` | samme | nej |
| `feature/phase2-oidc-login` | `aadad7fa07550fc4d43756f4f90b9b9154bd8149` | samme | nej |
| `feature/phase2-dnd-board-seating` | `6a5558a2a18cc973c1d4980677529ecfc208cfd7` | samme, kun lokal | nej |
| `feature/phase2-realtime-loadtest` | `20d7a55` | `20d7a5559ebc3111aba79da30f1ca9f0f2c54a5a` | nej |
| Numio `main`/`develop` | `f3de244` | `f3de24424bec7e1701ec5121ebe6ec873a64ace9` | nej |

`d8ce85c`, `c6e1ea2`, `a5a50ab` og `6035b48` er indeholdt i både `7cfe267` og `f813a0e`.

## Nyere GrokBuild-commits efter wave2-exit

Prompten pegede på `7cfe267` som GrokBuild-head. Efter fetch er den nyeste GrokBuild-linje:

| Commit | Branch | Indhold | CI | QA |
|---|---|---|---|---|
| `486f2a9` | `feature/grokbuild-wave2-skriveraes` | Skriveræs i lektion, 390-opsætning | success `52713182337` | `WAVE2` skriveræs-QA findes |
| `0eb2be9` | `fix/grokbuild-wave2-quiz-report-answers` | Quizrapport gemmer faktiske svar | success `52778464765` | uafhængig QA-mappe findes |
| `f813a0e` | `fix/grokbuild-wave2-quiz-reports-viewport` | Quizrapporter males i første Klassequiz-viewport | success `52785958157` | ingen uafhængig QA-mappe fundet for viewport-tippen |

**Beslutning:** Integrationsbranchen starter på `f813a0e`, fordi det er GrokBuilds nyeste head, og fordi `7cfe267`, skriveræs og quizrapport-svar er forfædre. At starte på `7cfe267` ville efterlade senere GrokBuild-arbejde uden for basen.

## Hovedspor der skal flettes

| Branch | Commit | Indhold | CI | QA | Beslutning |
|---|---|---|---|---|---|
| `fix/grokbuild-wave2-quiz-reports-viewport` | `f813a0e` | Nyeste GrokBuild inkl. RC3 og wave 1–2 | success | viewport-QA mangler; exit-QA PASS på `7cfe267`, ikke arvet | **med** som base |
| `feature/claude-platform-system-mail` | `9a4429e` | Elevprivatliv, tabt arbejde, delt computer, live-gemning, systemmail | success `52629129560` | udviklertestet, ikke uafhængigt godkendt | **med**, flettes først |
| `feature/phase2-oidc-login` | `aadad7f` | Google/Microsoft OIDC, mock-tests | success `52541114599` | CI grøn; rigtige OAuth-klienter er ejerbeslutning | **med**, flettes som nr. 2 |
| `feature/phase2-dnd-board-seating` | `6a5558a` | Fælles træk og slip for tavle og bordplan | lokal, ikke pushet | lokal | **med**, flettes som nr. 3 |
| `feature/numio-eduars-host-adapter` | `b7bc3ba` | Isoleret Numio-vært i Eduars | lokal | ikke uafhængigt lukket | **med**, flettes som nr. 4 |
| `feature/phase2-realtime-loadtest` | `20d7a55` | Lasttestværktøjer og sektionsrapport | success `52408316383` | målinger skal gentages på integrationsbuild | **delvist**: værktøjer med efter hovedfletningerne; gamle tal arves ikke |
| `save/numio-adapter-uncommitted-math-20261230` | gemt kopi | Ucommittede `public/numio/math/*` plus ændrede serving-filer fra adapter-worktree | ikke kørt | ikke QA | **med senere** hvis matematiksporet skal ind i Eduars; original worktree urørt |
| Numio `rc/numio-math-suite-p7` | `1799e49` | Matematiksuite inkl. p6b-singularitetsskip | lokal Numio-branch | QA fandt flade over singularitet på p6b; p7 skal gen-QA | **delvist**: Numio skal virke alene; Eduars-serving følger efter adapter |
| `design/phase2-dashboard-tools` | `e693f8b` | Dashboard/værktøjsbibliotek niveau 2 | lokal | udviklertestet | **allerede i basen** (forfader til `f813a0e`) |

## Allerede indeholdt i GrokBuild-basen

Alle GrokBuild wave 1–4 branches, P0/P1-fixes fra 28.–30. december, `develop` `04ff730`, RC2, RC3, `feature/grokbuild-i18n`, live-35-spor og `design/p1-contrast` er forfædre til `f813a0e`. De tages med via basen. Deres QA-godkendelser arves ikke.

## Divergerede spor med dokumenteret beslutning

| Branch | Commit | Beslutning | Hvorfor |
|---|---|---|---|
| `archive/design` | `af0a36e` | **forkastet som merge**, bevaret som arkiv | Historisk arbejdskopi. Må ikke flettes blindt. |
| `archive/i18n` | `5c11bf8` | **forkastet som merge**, bevaret som arkiv | Samme. Oversættelser er allerede videreført i senere i18n-arbejde, men arkivet flettes ikke. |
| `archive/tools` | `2e3bf15` | **forkastet som merge**, bevaret som arkiv | Indeholder den afviste `workspace.server.ts`-ændring. |
| `release/2026-12-28-rc1` | `99f3f52` | **forkastet som merge** | Frossen, QA-afvist RC. Må ikke ændres. |
| `qa/*` rapportbranches | flere | **delvist** | Kun rapporter/evidens. Produktkode kommer fra feature/fix-sporene. QA-kendelser arves ikke. |
| `integrate/phase2-claude-platform` | `9f5c5e3` | **allerede i develop/base-historik** | Ældre Claude-integration. Ny Claude-head `9a4429e` er nyere og skal flettes. |
| `integrate/grokbuild-phase2-claude-live` | `5673d6e` | **forkastet som ny base** | Ældre kombination. Nyere GrokBuild og nyere Claude findes. |
| `integrate/grokbuild-qa-verified-20261229` | `92d5372` | **forkastet som ny base** | RC2-kilde. Senere GrokBuild-waves er nyere. |
| `feature/numio-math-geometry` | `6e3d6bc` | **delvist** | Divergeret fra p7; `geometry-host` og `geometry-p1b` er i p7. p7 er den samlede Numio-kandidat. |
| `rc/numio-eduars-p7` | `ef00ba3` | **delvist** | Eduars-RC med adapter + P7 serving-kopi, baseret på gammel `develop`. Indholdet skal ind via adapter + gemt math-kopi, ikke ved at bruge den gamle RC som base. |
| `main` | `eac36a8` | **ikke mål endnu** | Kræver ejerens GO. |

## Lokale worktrees med ikke-committede filer

Disse worktrees er **ikke** ryddet:

| Worktree-spor | Ucommitted | Handling |
|---|---|---|
| Numio-adapter | ændrede `public/numio/engine.js`, `i18n.js`, `index.html` og untracked `public/numio/math/` | Kopieret til `save/numio-adapter-uncommitted-math-20261230`. Original urørt. |
| `feature/numio-math-3d-p6b` | `node_modules` | Ikke produktkode. Urørt. |
| `fix/phase2-rc1-qa-defects` | `.gb19/` logs, scripts, skærmbilleder, mail-outbox | QA-rester. Ikke committet. Urørt. Mailindhold er ikke læst ind i rapporten. |
| `feature/grokbuild-wave2-quiz-naeste` | `.write-test` | Lokal testfil. Urørt. |
| `tmp-dnd-v2-before` | `.tmp-v2-shots.mjs` | Midlertidigt script. Urørt. |

## P0 observeret på GrokBuild-basen før fletning

På `f813a0e` returnerer `publicRoom()` alle elevers id og navn samt de seneste events. `studentViewRoom()` fjerner kun events af typen `note`. `GET /api/live/poll` uden `studentId` returnerer `publicRoom`. Claude-sporet kræver `x-eduars-teacher-token` for hele klassen og giver eleven kun egne data. Det er en P0-fejl, som skal være væk efter Claude-fletningen og en manuel gennemgang.

## Ejerbeslutninger (Director træffer dem ikke)

- Omfang af kontosletning
- Separat Brevo-konto til Eduars og testmodtager
- DNS/DMARC
- `EDUARS_TRUST_PROXY` i produktion
- Hvilke SkoleABC-produkter der giver adgang
- Hvor længe elevsvar gemmes
- Rigtige Google/Microsoft OAuth-klienter
- Envato-køb
- Om repositories skal gøres private igen
- Release-GO til `main`/`release` og produktionsudrulning
- Command Center live `/dashboard`

## Næste skridt

1. Flet Claude, kør hele testpakken, gennemgå live-privatliv manuelt.
2. Flet OIDC, løs kendte kontofil-konflikter, bevar SkoleABC-kode og user id.
3. Flet træk og slip, derefter Numio-adapteren.
4. Luk P0/P1, kør lasttest på den nye build, uafhængig QA på slutcommit.
