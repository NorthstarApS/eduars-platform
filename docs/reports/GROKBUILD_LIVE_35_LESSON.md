# GrokBuild: fuld live-lektion med 35 elever

**Dato:** 29. december 2026  
**Branch:** `feature/grokbuild-live-35-lesson`  
**Udgangspunkt:** `origin/fix/grokbuild-live-quiz-palette` `e32b29097d97050fc5979edf2db40b601a305d0c`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/feature-grokbuild-live-35-lesson`  
**Status:** Udviklertestet. Ikke uafhængigt QA-godkendt og ikke releaseklar. Ikke flettet til `develop` eller `main`.

QA-P1-002 kræver en komplet undervisningsrejse, ikke kun 35 joins. Denne branch retter de live-fejl, der blokerede rejsen, og gennemfører rejsen i et isoleret miljø.

## Isolation

| Item | Værdi |
|---|---|
| Database | `eduars_grokbuild_live_35` |
| Port | `127.0.0.1:5300` |
| Mail | lokal transport |
| Staging-env | `EDUARS_NO_STAGING_ENV=1` |
| Migrationer | `001`–`007` plus Better Auth |
| Elever | syntetiske kaldenavne `Elev 01`–`Elev 35` |
| Lærere | `gb-live35-teacher-a-20261229@example.test` og `…-b-…` |

QA-baseline `127.0.0.1:4391` / `eduars_qa_indep_20261229` forblev oppe (`/api/health` 200) og blev ikke brugt. Numio-porte, staging, produktion, DNS, Cloudflare og SkoleABC-checkout er ikke rørt. `fix/grokbuild-seating-mobile-names` er ikke merget. Hovedrepoet står på `main`.

## Fejl der blokerede rejsen

På `e32b290` kunne læreren starte en lektion og få en rumkode, men:

1. Uden en tavle returnerede `BoardTool` den tomme tavle-side og viste ikke lektionens værktøj. Quiz, væg, afstemning, ordsky og exit ticket blev derfor ikke vist.
2. `WallTool`, `PollTool` og `WordCloudTool` åbnede egne rum. Eleverne sad i lektionens rum.
3. `LessonLiveProvider` overskrev poll- og cloud-payload med kun titel og aktivitet, så eleverne manglede spørgsmål og svarmuligheder.
4. Klassetilstand skjulte ordskyens promptfelt, fordi panelet ikke var `keep`.
5. `publicRoom` sendte kun de seneste 200 events. En 35-elevs lektion med quiz, sedler, stemmer, ord og exit-svar overstiger det vindue.
6. REST havde join/poll/open, men ikke elevsvar eller afbrydelse. Rejsen brugte både browser og de nye REST-ruter.

Rettelserne ligger i `BoardTool`, `WallTool`, `StudioExtras`, `LessonLive`, `QuizTool`, `LessonFlowTool`, `rooms.ts` og `/api/live/event` plus `/api/live/leave`. Lektionens quiz foretrækker lærerens egen quiz. Afslut lektion gemmer `teaching_runs.status = ended`.

## Den gennemførte rejse

Produktionsbuild på `127.0.0.1:5300`. Lærer A loggede ind i Chromium. Tre elever brugte rigtige browsersider på `/deltag/<kode>/`. De øvrige 32 joinede og svarede via HTTP fra samme adresse. `EDUARS_TRUST_PROXY` var slået fra, så alle klienter delte nøglen `direct`.

Rumkode for den målte lektion: `QAQEFS`. Samtidig klasse B: `WZBT4Y`.

| Trin | Resultat | Evidens |
|---|---|---|
| 1. Lærer opretter lektion | PASS | `GB-LIVE35-LEKTION` med quiz, væg, afstemning, ordsky og exit ticket. Start tog 865 ms. |
| 2. 35 elever joiner | PASS | 35/35 i rummet. 3 UI-joins ca. 1,2 s. 32 HTTP-joins p50 7 ms, p95 13 ms, max 24 ms, 0 fejl. |
| 3. Quiz med faktiske svar | PASS | Eleverne så `GB-LIVE35-Q1 Hvad er 2+2?`. 35 svar i `live_session_events`: option 1 (`4`) × 33, option 0 (`3`) × 2. **33 korrekte**, 2 forkerte. HTTP-svar p50 10 ms, p95 15 ms. |
| 4. Klassevæg med sedler og moderation | PASS | 35 sedler. Lærer-UI viste afventende sedler og godkendte sedler på væggen. Snapshot gemte 34 godkendte sedler. |
| 5. Afstemning | PASS | Spørgsmål og muligheder nåede eleverne. 35 stemmer. Lærer-UI viste 30 / 5. |
| 6. Ordsky | PASS | 35 ord. Skyen viste `sammen`, `lytte`, `forklare`, `pause`, `øve`. |
| 7. Exit ticket | PASS | 35 svar. Lærer-UI viste elevsvar. |
| 8. Én elev mister forbindelsen | PASS | `Elev 01` markeret afbrudt. Lærer-UI: `35 · 34 forbundet`. 36 ms. |
| 9. Eleven genforbinder | PASS | Samme elev-id, 35 elever, forbundet igen. 709 ms inkl. ny browserside. |
| 10. Lærer fortsætter undervisningen | PASS | Efter genforbindelse skiftede lektionen til exit ticket. |
| 11. Lektion afsluttes | PASS | Lærer-UI vendte tilbage til lektionsflow. |
| 12. Resultater gemmes | PASS | `teaching_runs` for `les_H8FWH784` ended. Workspace-snapshot revision 48: 1 lektion `GB-LIVE35-LEKTION`, 3 quizrapporter hver med `answerCount` 35, 34 godkendte sedler. Live-events for `QAQEFS`: 35 join, 35 answer, 35 note, 35 vote, 35 word, 35 exit, 1 leave, 3 reconnect. |
| 13. Lektion genåbnes i ny profil efter rigtigt login | PASS | Ny Chromium-kontekst, nyt login, ikke kopieret session. Lektionen `GB-LIVE35-LEKTION` og tre rapporter `GB-LIVE35-QUIZ: 1 spørgsmål · 35 svar` var synlige. Login tog 1888 ms. |

35 HTTP-joins alene er ikke brugt som bevis. Hvert aktivitetstrin krævede svar, moderation eller synligt lærerresultat.

## Ekstra belastning

| Kontrol | Resultat | Måling |
|---|---|---|
| To samtidige klasser | PASS | A `QAQEFS` 35 elever og B `WZBT4Y` 35 elever samtidigt. Join B p50 6 ms, p95 11 ms, 231 ms for 35 joins. |
| Fælles skole-IP | PASS | Alle joins og svar fra samme lokale adresse, proxy-trust slået fra. 0 × 429. |
| Afbrudt forbindelse | PASS | Elev 02 sat offline og genindlæst. |
| Servergenstart | PASS | SIGTERM og ny proces. Health efter 411 ms. Rum B havde stadig 35 elever. |

Samlet HTTP-fejlrate i den målte rejse: **0 / 258 = 0 %**.

## Automatiske tjek

| Tjek | Resultat |
|---|---|
| `npm run typecheck` | Bestået |
| `npm test` | 2 + 153 bestået, 0 fejlet |
| `NODE_ENV=production npm run build` | Bestået |
| Secret-scan af diff | Ingen nøgler eller forbindelsesstrenge |

Regression: `tests/p2-live-35-lesson.test.ts`.

Offentlig GitHub Actions: Eduars CI run `52571752672` på `3585f52` er completed successfully. Typecheck, migrationer, tests og production build bestod.

## Residualer til uafhængig QA

- Ved lektionens afslutning viste gem-pillen `Synkroniseringsfejl`. Snapshot revision 48 og den nye profil havde alligevel lektion, quizrapporter og 34 godkendte sedler. QA skal gentage afslutning og gem.
- Efter genåbning i ny profil stod kontoen i klassetilstand, så lektionsbibliotekets sidepanel var skjult. Selve lektionen var synlig. QA skal skifte til Lærerværksted og bekræfte materialerne.
- Snapshot efter rejsen havde 71 sedler i `wallPending`. Det er rester fra tidligere kørsler i samme isolerede database plus den aktuelle lektion. De 34 godkendte sedler matcher den målte væg.
- Ordskyens promptfelt er smalt i lektionsoverlayet. Den publicerede prompt var stadig korrekt.
- `live_session_students` gemmer ikke `connected`. Efter genstart kan en afbrudt elev se forbundet ud. Rejsens genstart målte rum B, som ikke havde en afbrudt elev.
- Favoritstjerne R1 fra palet-QA er ikke en del af denne branch.

## Afgrænsning

Denne branch gør ikke live-modulet releaseklart. `docs/maturity/*` er ikke ændret. Uafhængig QA skal gentage hele 35-elevs rejsen på en frossen commit, med rigtige svar, reconnect, gem og genåbning i ny profil.

## Hvad independent QA skal genteste

1. Lærer opretter lektion uden først at oprette tavle.
2. 35 elever joiner samme lektionskode.
3. Quiz viser det startede spørgsmål, og klassen svarer.
4. Væg, afstemning, ordsky og exit ticket bruger samme lektionsrum.
5. Én elev afbrydes og genforbinder; læreren fortsætter.
6. Lektion afsluttes, resultater gemmes, server kan genstartes.
7. Ny browserprofil, rigtigt login, lektion og resultater genåbnes.
8. To samtidige klasser og fælles IP.
