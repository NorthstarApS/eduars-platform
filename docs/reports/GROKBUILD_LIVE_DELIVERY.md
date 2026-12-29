# GrokBuild: live-undervisning, levering og skole-IP

**Dato:** 29. december 2026
**Branch:** `fix/grokbuild-live-delivery`
**Udgangspunkt:** `origin/develop` `04ff730`
**Status:** Udviklertestet. Ikke uafhængigt QA-godkendt og ikke releaseklar. Polling er beholdt.

## Hvad der er ændret og hvorfor

Belastningstesten på `feature/phase2-realtime-loadtest` viste to problemer:

1. Ved 10 og 25 samtidige klasser kunne lærerens ændring tage omkring 10–11 sekunder at nå eleverne, og nogle ændringer blev ikke registreret.
2. Join var begrænset til 180 pr. minut pr. IP, og åbning af rum til 20 pr. minut. En skole bag én fælles IP blev derfor blokeret.

Årsagen til forsinkelsen og de tabte ændringer var, at join, svar og lærerens `patchLiveRoom` kaldte `ready()` uden rumkode. Det genindlæste **alle** åbne rum fra PostgreSQL. `mergeRooms` skrev derefter den gemte payload oven i hukommelsen. Hvis lærerens ændring endnu ikke var gemt, forsvandt den. Under belastning tog den fulde genindlæsning flere sekunder, og eleverne så den gamle tilstand.

Rettelsen:

- Rumhandlinger genindlæser kun det rum, de arbejder på.
- En ældre kopi fra databasen må ikke overskrive en nyere ændring i hukommelsen.
- Join tælles pr. IP og rumkode (120 pr. minut) og har et loft pr. IP på 2500 pr. minut. Ukendte koder er stadig begrænset til 20 pr. minut.
- Åbning af rum er hævet til 120 pr. minut pr. IP, så flere lærere på samme skole kan starte samtidigt.

## Måling efter rettelsen

Isoleret produktionsbuild på `127.0.0.1:5288`, database `eduars_grokbuild_live`, lokal mail, syntetiske elever. Alle klienter kom fra samme adresse, uden betroet proxy.

| Klasser × elever | Rum åbnet | Joins | Leveringer | Ikke set inden 15 s | p50 / p95 / max |
|---|---|---|---|---|---|
| 10 × 35 | 10, 0 × 429 | 350/350 | 40/40 | 0 | 34 / 50 / 51 ms |
| 25 × 35 | 25, 0 × 429 | 875/875 | 100/100 | 0 | 62 / 95 / 99 ms |

Browser: en syntetisk elev joinede `/deltag/<kode>`, læreren skiftede spørgsmål, og eleven så det nye spørgsmål efter 1292 ms. Det svarer til ét poll-interval på 900 ms plus visning.

## Afprøvet på denne branch

| Kontrol | Resultat |
|---|---|
| `npm run typecheck` | Bestået |
| `npm test` | 2 + 124 bestået, 0 fejlet |
| `NODE_ENV=production npm run build` | Bestået |
| `npm run build:hash` | `5d19ed0ce33e4d1e73fb149a11b487854570d8e6299d414e9fd9742e5db86fd5` |
| GitHub CI | Ikke aflæst endnu på denne branch |

Regressionstests: `tests/p2-live-delivery.test.ts`.

## Kendte begrænsninger

- Målingen dækker 10 og 25 klasser, ikke 50. Ved 50 klasser var Node-processen tidligere tæt på én kerne.
- Server functions til join har stadig ingen egen rate limit. REST-ruterne har.
- `EDUARS_TRUST_PROXY` er stadig slået fra i testen, så alle klienter deler nøglen `direct`. Det matcher en skole bag én IP, men ikke produktion bag proxy.
- Polling på 900 ms er uændret.

## Ejerbeslutninger

`EDUARS_TRUST_PROXY` i produktion skal stadig fastsættes. Denne branch må ikke flettes til `develop` uden gennemgang.

## Næste skridt

1. Uafhængig gennemgang af `fix/grokbuild-live-delivery`.
2. Sprog: `feature/grokbuild-i18n`.
3. Numio trin 1: `feature/grokbuild-numio-documents`.

`main`, `develop`, staging, RC1 og produktion er ikke ændret.
