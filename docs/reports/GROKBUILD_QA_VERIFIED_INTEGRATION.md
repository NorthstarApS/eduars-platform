# GrokBuild: isoleret integration af uafhængigt verificerede rettelser

**Dato:** 29. december 2026  
**Branch:** `integrate/grokbuild-qa-verified-20261229`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/integrate-grokbuild-qa-verified-20261229`  
**Udgangspunkt:** `origin/develop` `04ff730833cd24611d1c8087bc0447796108a236`  
**Status:** Udviklertestet. Ikke uafhængigt QA-godkendt og ikke releaseklar. Ikke flettet til `develop` eller `main`. Ingen releasekandidat er frosset.

Hemmeligheder, adgangskoder, forbindelsesstrenge og `.env`-værdier er udeladt.

## Tips ved start (fetch først)

| Reference | Forventet | Faktisk efter fetch |
|---|---|---|
| `origin/develop` | `04ff730833cd24611d1c8087bc0447796108a236` | uændret |
| `origin/fix/grokbuild-seating-mobile-names` | `70fd6a16eeebcbb75e49199668a87566417ce91b` | uændret |
| `origin/feature/grokbuild-live-35-lesson` | `70b163d208473ff2d33a3c916497a65198741bab` | uændret |
| `origin/feature/grokbuild-i18n` | `925374935ff4f2d9c6d3303d09d332f1d4800eb0` | uændret |

Ingen tip var flyttet. `3c0fe88` er ancestor af seating-mobile. `e32b290` er ancestor af live-35.

Uafhængig QA, som denne integration bygger på:

- favorites/groups/workspace/wheel PASS på `3c0fe88`
- seating PASS på `70fd6a1`
- live D1/D2 PASS på `e32b290`
- 35-elevs live-lektion VERIFIED på `70b163d`

## Merge-rækkefølge

1. `origin/fix/grokbuild-seating-mobile-names` → `899275d19512554ac9ff859f24ec8f5df8cd87ca` (ingen konflikter)
2. `origin/feature/grokbuild-live-35-lesson` → `4ae22c04067b57b5c88805278d3ebe245f91a9e4`
3. `origin/feature/grokbuild-i18n` → `f065984e4f84ec43d51521178f9f84677a206fb0` (ingen konflikter)

Seating blev merget først, derefter live-35, som instrueret. Diffene viste ikke en bedre rækkefølge: de to branches deler kun `BoardTool.tsx` og `classroom.css`, og seating-adfærden skal være på plads før live-overlay og paletstjerne lægges ovenpå.

## Konflikter

| Fil | Resultat |
|---|---|
| `src/components/tools/BoardTool.tsx` | Auto-merge. Favoritter læses fra `state.boardWidgetFavs`. Tom tavle i lektion viser stadig `lessonChrome` og overlay. |
| `src/styles/classroom.css` | Én konflikt i `.edu-palette-star`. Seating beholdt `padding-top: 16px` og `z-index: 2`. Live-35 beholdt 36×36 px hit target, `line-height: 1` og de separate star-selectors. Seating-CSS og live overlay-min-height er begge med. |
| `src/routeTree.gen.ts` | Kun live-35 ændrede filen. Ingen konflikt. |
| i18n `ClassroomShell.tsx` / `state.tsx` | Auto-merge. `saveDetail` og `uiLangToHtmlLang` er begge bevaret. |

Bevarede verificerede adfærd:

- seating: 28 navne læsbare
- tavlefavoritter fra workspace-state
- live-lektion på ét rum
- quiz Q1 publiceret ved start
- paletstjerne som separat hit target

## i18n

`origin/feature/grokbuild-i18n` **er inkluderet**.

Årsag: merge-tree var ren, test/build bestod, og `/sv-se/` samt `/nb-no/` svarede 200 på den kombinerede build. Kontofiler kæmpede ikke: i18n ændrer layoutet `src/routes/$locale/konto.tsx`, mens live-35 ændrer `konto/index.tsx` og `konto/indloes.tsx`.

i18n-branchen er udviklertestet på sin egen branch. Denne integration gør ikke `de`/`sv`/`nb` releaseklar og erstatter ikke uafhængig QA.

## Ikke merget

- `feature/phase2-oidc-login`: overlapper kontofiler; OAuth-secrets/scope er uafklaret.
- lokale, uverificerede DnD/design-branches.
- intet merge til `develop` eller `main`.

## Isolation

| Item | Værdi |
|---|---|
| Database | `eduars_grokbuild_qa_verified` |
| Port | `127.0.0.1:5302` (ledig før start) |
| Mail | lokal transport |
| Staging-env | `EDUARS_NO_STAGING_ENV=1` |
| Env | uden for repo, mode 600 |
| Brugere | syntetiske `@example.test` |
| Migrationer | additive `001`–`007` plus Better Auth. Ingen nye migrationer i de mergede branches. |

QA-baseline `127.0.0.1:4391` / `eduars_qa_indep_20261229` forblev oppe (`/api/health` 200) og blev ikke brugt. Numio-worktrees og porte `4390`/`5180`/`4295`/`4297`/`4298` er ikke rørt. Staging, RC1, produktion, DNS, Cloudflare og SkoleABC-checkout er ikke rørt. Hovedrepoet står på `main`. `orchestration.db` og viniko-director state er ikke omskrevet.

## Automatiske tjek på den kombinerede kode (`f065984`)

| Kontrol | Resultat |
|---|---|
| `npm ci` | Bestået, med EBADENGINE-advarsler på Node 20 |
| `npm run migrate` | 001–007 + auth |
| `npm run typecheck` | Bestået |
| `npm test` | 2 + 172 bestået, 0 fejlet |
| `NODE_ENV=production npm run build` | Bestået |
| `npm run build:hash` | `8117b62b19c02ce998ae367b85607d7957978aeffe04957a8a7f4818fd740841` (281 filer) |
| `php integrations/skoleabc-woocommerce/tests/run.php` | 51 af 51 |
| Secret-scan af diff mod `origin/develop` | Ingen live nøgler. Ét testhit er en syntetisk webhook-værdi i `tests/p2-access-integrity.test.ts`. |
| Offentlig GitHub CI | Eduars CI #36 på `efd4d25` completed successfully (1m 40s), aflæst på den offentlige Actions-side |

Node 20 matcher CI. TanStack/Nitro advarer om Node >=22.

## Udvikler-smoke på 127.0.0.1:5302

Dette er udvikler-smoke, ikke uafhængig QA. Chromium, syntetisk lærer, klasse `GB-QA-VERIFIED-5A` med `Elev 01`–`Elev 28`. Evidens uden for repo: `/mnt/ai-data2/eduars/reports/grokbuild-qa-verified-20261229/`.

| Kontrol | Resultat | Evidens |
|---|---|---|
| Tavlefavorit overlever reload | PASS | Favoritstjerne `aria-pressed` efter reload; Favoritter viser `Overskrift`. Stjerneklik tilføjede ikke widget. |
| Grupper åbner | PASS | `Grupper` for 28 elever, ingen `settings.saved`-crash. |
| Seating 28 navne ved 1920 | PASS | 28 unikke navne, min. visuel skrift 15.62 px, fit 1.000. |
| Seating 28 navne ved 390 | PASS | 28 unikke navne, min. visuel skrift 12.33 px, fit 0.789, navneliste 28. |
| Hjul: valgt navn matcher markør | PASS | Valgt `Elev 02`, markør `2 · Elev 02`. |
| Live quiz Q1 synlig for elev | PASS | Elev så `GB-QA-Q1 Hvad er 2+2?` som `1 / 1`. |
| Kort live-lektion gem/genåbn | PASS | Lektion startede på ét rum, Q1 synlig for lærer og elev, titel `GB-QA-VERIFIED-LEKTION` synlig efter genåbning. |
| i18n HTTP | PASS | `/sv-se/`, `/nb-no/`, `/sv-se/klasse/`, `/nb-no/klasse/` 200. |

Første smoke-script markerede favorit og lektionsstart som FAIL på grund af for snævre selectors. Favoritfanen og lektionsskærmbilledet viste den rigtige adfærd. Lektionsstart blev gentaget med `.edu-lesson-live-code` og bestod.

## Hvorfor `develop` ikke er flettet

- Denne kørsel må kun pushe integrationsbranchen.
- Den kombinerede build er udviklertestet, ikke uafhængigt QA-godkendt.
- OIDC er stadig uafklaret og overlapper kontofiler.
- Ingen releasekandidat er frosset. Intet er markeret releaseklart.

`develop` forblev `04ff730833cd24611d1c8087bc0447796108a236`. `main` forblev `eac36a8c69e26df6e2e73c0d6bcaa6884e92c153`.

## Næste konkrete opgave

Uafhængig QA af `integrate/grokbuild-qa-verified-20261229` på den navngivne commit og build-hash. Først derefter kan merge til `develop` overvejes, og først når OIDC er afstemt.
