# GrokBuild: live-quiz payload og tavle-palet

**Dato:** 29. december 2026  
**Branch:** `fix/grokbuild-live-quiz-palette`  
**Udgangspunkt:** `origin/integrate/grokbuild-phase2-claude-live` `5673d6ecfb406e2db775dcacb348088af9f5b5e7`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/fix-grokbuild-live-quiz-palette`  
**Status:** Udviklertestet. Ikke uafhængigt QA-godkendt og ikke releaseklar. Ikke flettet til `develop` eller `main`.

Uafhængig QA af det frosne commit afviste release på D1 og D2. Denne branch retter kun de to fejl.

## Isolation

| Item | Værdi |
|---|---|
| Database | `eduars_grokbuild_quiz_palette` |
| Port | `127.0.0.1:5295` |
| Mail | lokal transport |
| Staging-env | `EDUARS_NO_STAGING_ENV=1` |
| Migrationer | `001`–`007` plus Better Auth |

QA-baseline på port `4391` og databasen `eduars_qa_indep_20261229` er ikke rørt. `integrate-grokbuild-phase2-claude-live`, `qa-grokbuild-phase2-claude-live`, `fix-grokbuild-qa-20261229`, i18n, OIDC og Numio-worktrees er ikke ændret. Hovedrepoet står på `main`.

## D1 — live quiz sendte forkert eller tom payload

**Reproduceret på `5673d6e`:** Læreren startede `QA-QUIZ-LIVE-2Q` og så spørgsmål 1. Det nye rum havde titel `QA-QUIZ-A` og tomt første spørgsmål. Eleven så tom `1 / 1`. Efter **Næste** så eleven spørgsmål 2. Skift til en anden quiz uden at lukke rummet beholdt rumkoden og den gamle payload.

**Årsag:**

1. `RoomLobby` genoptager et eksisterende quizrum fra `localStorage` eller lærerens seneste rum, men publicerede ikke den quiz, læreren lige havde valgt.
2. `QuizTool` opdaterede kun live-payload i lektionstilstand, eller når læreren trykkede **Afslør** / **Næste**. Derfor så eleven først det rigtige spørgsmål efter **Næste**.
3. **Luk rum** satte `handle` til `null`. Auto-start-effekten kørte igen og åbnede straks et nyt rum med den quiz, der stadig blev vist. Næste **Spil** genoptog det leftover-rum.

**Rettelse:**

- Når et quizrum genoptages, skriver `RoomLobby` den aktuelle quiz til rummet, før læreren og eleverne bruger det.
- `QuizTool` publicerer titel, spørgsmål, `qIndex` og `reveal`, så snart et selvstændigt quizrum er åbent.
- Et udtrykkeligt **Luk rum** genåbner ikke automatisk et nyt rum.

**Accept efter rettelsen, egen browser-retest på `127.0.0.1:5295`:**

- Start af `QA-QUIZ-LIVE-2Q` publicerede den quiz og spørgsmål 1 med det samme.
- Eleven så `QA-QUIZ-Q1-Hvad er 2+2?` uden at læreren trykkede **Næste**.
- Skift til skabelonen “Hvordan lærer vi bedst?” opdaterede samme rumkode. Eleven så det nye spørgsmål og ikke den forrige quiz.
- Afstemning kunne åbnes, en elev kunne stemme, og læreren så stemmen.

## D2 — favoritstjerne dækkede tilføj-widget

**Reproduceret på `5673d6e` ved 1920×1080:** Midtklik på **Overskrift** ramte `button.edu-palette-star`. Stjernen målte 88×52 over en knap på 115×84. Midtklik tilføjede ikke widgetten.

**Årsag:** Paletten er `nav.edu-dock`. Reglen `.edu-dock button` sætter `min-width: 88px`, `min-height: 52px` og `padding: 10px 12px`. Den overstyrede stjernens 32×32-mål, så stjernen dækkede midten af tilføj-knappen.

**Rettelse:** `.edu-dock button.edu-palette-star` sætter stjernen til 36×36 med `padding: 0`, så den forbliver et selvstændigt hit-mål i hjørnet.

**Accept efter rettelsen:**

- Midtklik på **Overskrift** ramte tilføj-knappen og tilføjede overskriften.
- Klik midt på stjernen ramte stjernen og tilføjede ikke en widget.
- Tastatur **Enter** på tilføj-knappen tilføjede en widget.
- Ved 390 px kunne paletten åbnes, og **Overskrift** kunne tilføjes.

## Automatiske tjek på denne branch

| Tjek | Resultat |
|---|---|
| Regressionstest `tests/p2-live-quiz-palette.test.ts` på `5673d6e` | 4 fejlede, som krævet |
| Samme test efter rettelsen | 4 bestået |
| `npm run typecheck` | Bestået |
| `npm test` | 2 + 147 bestået, 0 fejlet |
| `NODE_ENV=production npm run build` | Bestået |

Offentlig GitHub Actions: Eduars CI run `52557880625` på `f6c425d` er completed successfully. Typecheck, migrationer, tests og production build bestod.

## Afgrænsning

Denne branch gør ikke nogen modul releaseklar. `docs/maturity/*` er ikke ændret. Produktion, staging, RC1, DNS, Cloudflare og SkoleABC-checkout er ikke rørt.
