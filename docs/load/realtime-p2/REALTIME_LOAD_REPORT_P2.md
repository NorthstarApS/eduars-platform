# Eduars fase 2, sektion 11 — belastningstest af live-rum

Dato: 29. december 2026 (CET). Spor 4, Eduars Realtime & Numio Agent.
Grundlag: `develop` @ `7c1d75f`, branch `feature/phase2-realtime-loadtest`.

## Miljø

- Isoleret worktree `/mnt/ai-data2/eduars/worktrees/feature-phase2-realtime-loadtest`.
- Egen database `eduars_load_p2`, egen env-fil `/mnt/ai-data2/eduars/load-p2/load.env` (rettigheder 600, uden for Git), kun lokal mail.
- Produktionsbuild på `127.0.0.1:4888`. Kun syntetiske lærere (`@example.test`) og elever (`Elev-<klasse>-<nr>`).
- Ikke rørt: dnd-worktree (4588), Claude-worktree (4688), RC1, staging, produktion og andre tjenester.
- Harness: `scripts/realtime-load-harness.mjs`. Det bruger den rigtige live-API: REST `/api/live/open`, `/api/live/join`, `/api/live/poll` samt de server functions, browserne bruger (`pollLiveRoom`, `postLiveEvent`, `patchLiveRoom`).
- Hver elev og lærer poller hvert 900 ms som klienterne. Hver elev sender én stemme. Læreren skifter spørgsmål (`seq`) hvert 10. sekund.
- Målevinduet i steady state er 60 sekunder pr. trin.

## To IP-scenarier

- **Delt skole-IP (rate limits slået til, standard):** Uden betroet proxy får alle klienter nøglen `direct`, så alle deler én rate-limit-bucket. Det svarer til mange elever bag én skole-IP. Join er begrænset til 180/min og open til 20/min.
- **Distinct IP (rate limits stadig slået til):** Kun testinstansen blev startet med `EDUARS_TRUST_PROXY=1`, og hver syntetisk klasse sendte sin egen `X-Forwarded-For`. Det måler kapacitet, når klasser kommer fra forskellige skoler. Kontrolleret: 21 opens fra én forwarded IP gav 429 på den 21., mens en anden IP fik 200.
- Rate limits blev ikke slået fra i nogen kørsel.

## Resultater pr. trin

### Delt skole-IP, limits slået til

| Klasser × elever | Samtidige joins lykkedes | 429 ved samtidig join | Elever i steady state | Steady state | req/s | p50 / p95 / p99 ms | Fejl (ikke 429) | App-CPU (% af én kerne) | App RSS MB |
|---|---|---|---|---|---|---|---|---|---|
| 1 × 35 | 35/35 | 0 | 35 | 60 s | 39,6 | 3,3 / 5,2 / 13,9 | 0 | 6,7 | 114 |
| 2 × 35 | 70/70 | 0 | 70 | 60 s | 79,1 | 2,6 / 4,6 / 12,7 | 0 | 10,7 | 113 |
| 10 × 35 | 110/350 | 240 (68,6 %) | 331 efter pacede retries | 60 s | 373,4 | 3,4 / 14,1 / 30,5 | 0 | 40,9 | 118 |
| 25 × 35 | 180/875 | 695 (79,4 %) | 854 efter pacede retries | 60 s | 956,5 | 8,0 / 43,9 / 82,1 | 0 | 72,2 | 149 |
| 50 × 35 (join-fase uden retries) | 180/1750 | 1570 (89,7 %) | 180 | 60 s | 255,0 | 3,2 / 11,7 / 71,7 | 0 | 27,1 | 207 |

Varighed: 1 og 2 klasser tog ca. 63 s i alt. 10 klasser tog 258 s i alt, heraf 131 s til pacede join-retries. 25 klasser tog 667 s i alt, heraf 296 s til pacede retries. 50 klasser med delt IP tog 195 s i alt, heraf 122 s til at åbne rum på grund af open-grænsen på 20/min. Selve målevinduet var 60 s i alle trin.

De første kørsler med delt IP brugte pacede retries, så steady state kunne måles. Det gjorde opsætningen langsom. 50-klassers kørsel med delt IP blev stoppet under opsætningen og kørt igen uden retries.

### Distinct IP pr. klasse, limits stadig slået til

| Klasser × elever | Samtidige joins | req/s | p50 / p95 / p99 ms | Fejl / 429 | App-CPU (% af én kerne) | PG-CPU (% af én kerne) | App RSS MB | DB-transaktioner/s | DB-forbindelser | Åbn rum / join-burst / steady / i alt |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 × 35 | 35/35 | 39,5 | 3,3 / 5,3 / 18,3 | 0 / 0 | 9,6 | ~0 | 118 | 67 | 12 | 0,05 s / 0,25 s / 62 s / 63 s |
| 2 × 35 | 70/70 | 79,3 | 2,0 / 4,4 / 16,0 | 0 / 0 | 11,5 | ~0 | 119 | 74 | 12 | 0,07 s / 0,36 s / 61 s / 63 s |
| 10 × 35 | 350/350 | 395,3 | 3,1 / 14,2 / 24,7 | 0 / 0 | 37,0 | ~0 | 127 | 97 | 12 | 0,09 s / 0,83 s / 62 s / 66 s |
| 25 × 35 | 875/875 | 990,0 | 5,0 / 31,5 / 98,3 | 0 / 0 | 63,7 | ~0 | 185 | 131 | 12 | 0,12 s / 1,8 s / 62 s / 69 s |
| 50 × 35 | 1750/1750 | 1619,8 | 264,7 / 745,1 / 3158,3 | 0 / 0 | 100,8 | 19,4 | 301 | 280 | 12 | 0,13 s / 2,5 s / 61 s / 76 s |

Skrivninger ved 50 klasser (distinct IP): `postLiveEvent` p50 2551 ms, p95 13483 ms. `patchLiveRoom` p50 1174 ms, p95 13344 ms. Poll p95 var 713 ms.

PostgreSQL-CPU for kørslerne med delt IP er ikke brugbar, fordi backend-pid'er blev fundet forkert (negative værdier). Den blev rettet før kørslen med distinct IP. RAM: mindst ca. 20,8 GB tilgængelig under alle trin. Load average på evo lå mellem ca. 4 og 13, primært fra andre tjenester (lokale LLM-servere). Ingen sikkerhedsgrænse blev nået.

## Korrekthed

- **Tabte og dublerede events:** 0 tabte og 0 dubletter i alle trin. Antal gemte stemmer i `live_session_events` svarede til antal sendte.
- **Isolation mellem rum:** 0 overtrædelser. Hver poll blev kontrolleret for rumkode, markør, elevnavne og event-markører. Kontrollerede polls: 2395 / 4793 / 22701 / 58426 (delt IP) og op til 97570 (distinct IP, 50 klasser).
- **Genforbindelse (samme studentId):** 1, 2 og 10 klasser: samme id for alle, ingen dublerede elever. Ved 25 klasser med delt IP gav 576 af 1336 reconnect-forsøg 429. Ved 50 klasser med distinct IP fejlede 1581 af 1750 samtidige reconnects med en anden fejl end 429. Et senere enkelt reconnect lykkedes (200). Årsagen er ikke isoleret. Elevtallet var uændret, og der kom ingen dubletter.
- **Genstart af egen testinstans:** Nedetid bekræftet, serveren var klar igen efter 687 ms. Alle 50 rum fra 50-klassers trinnet havde samme elevtal som i databasen, og en ny elev kunne joine bagefter (200).
- **Browser:** En lærer loggede ind og startede en quiz (`Spil`). En elev joinede via `/deltag/<kode>` i en separat browserkontekst, og læreren så eleven. Lærerens klik på `Næste` ændrede elevens visning fra spørgsmål 1/2 til 2/2 efter 648 ms.

## Fund

1. **Delt skole-IP blokeres af join- og open-grænserne.** 180 joins/min pr. IP betyder, at 10 klasser kun fik 110 af 350 samtidige joins igennem, 25 klasser 180 af 875 og 50 klasser 180 af 1750. Open-grænsen på 20/min forsinkede åbningen af 50 rum med ca. 2 minutter. Polling blev ikke ramt, fordi den tælles pr. IP + rumkode (3000/min).
2. **Levering fra lærer til elev er for det meste ca. ét poll-interval (p50 0,5–0,6 s), men nogle lærerhandlinger blev først synlige efter ca. 11 s.** Det gjaldt fx `seq` 3 i en diagnostisk kørsel med 2 klasser, mens `seq` 1, 2 og 4 lå på 0,5–0,9 s. En isoleret probe uden belastning viste lærerændringer efter 40–86 ms. Årsagen er ikke fastlagt. Mulig sammenhæng: `join` kalder `readyLive()` uden kode, som genindlæser alle rum fra PostgreSQL, og `mergeRooms` overskriver payload i hukommelsen. Det er en hypotese, ikke verificeret.
3. **Flaskehals:** Node-processen er enkelttrådet og nåede ca. 100 % af én kerne ved 50 klasser (ca. 1620 req/s). Samtidig blev skrivninger (`postLiveEvent`, `patchLiveRoom`) meget langsomme (p95 ca. 13 s), fordi hver skrivning gemmer hele rummet i en transaktion med en forespørgsel pr. elev og event. PostgreSQL var ikke flaskehalsen (19 % af én kerne, højst 12 forbindelser).
4. Samtidige reconnects i stor skala fejlede ved 50 klasser (se ovenfor).

## Anbefaling: polling vs. SSE vs. WebSocket

- **Behold polling (900 ms) indtil videre.** Op til 25 klasser × 35 elever er poll-p95 32 ms og der er 0 fejl. Polling matcher den nuværende trafik, som næsten kun er server-til-klient-tilstand.
- **SSE er det bedste næste skridt, hvis skalaen skal over 25–50 klasser.** Det fjerner de ca. 1600 polls/s ved 50 klasser og kan give lavere leveringstid end poll-intervallet. Det kræver ikke tovejskommunikation.
- **WebSocket giver ikke en dokumenteret fordel** for denne brug, fordi elever kun sender enkelte svar.
- **Før et transportskifte bør skrivevejen optimeres:** undgå at genindlæse alle rum ved join, gør persistens inkrementel, og undersøg forsinkelsen på ca. 11 s og reconnect-fejlene. Ellers flytter SSE ikke flaskehalsen ved skrivninger.
- Ingen omskrivning af realtime er foretaget.

## Næste handling

1. Undersøg den periodiske forsinkelse på ca. 11 s fra lærerhandling til elevvisning og reconnect-fejlene ved 50 klasser.
2. Afklar med Spor 1, om join/open-rate-limits skal tage højde for skoler bag én NAT-IP, fx pr. rumkode som ved poll, uden at svække beskyttelsen mod misbrug.
3. Lad Spor 6 lave uafhængig QA af resultaterne.
4. Branchen holdes ude af `develop`, indtil resultaterne er gennemgået.

Rå resultater ligger i `docs/load/realtime-p2/` på branchen og er kopieret til `/workspace/eduars-phase2/realtime/`.
