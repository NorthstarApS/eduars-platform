# Eduars i18n-dækning

28. december 2026. Målt med `i18nCoverage()` i `src/lib/classroom/i18n.ts`. En streng tæller som oversat, når den ikke er identisk med den danske kilde. Identiske ord som «Konto» eller «ja» tæller derfor som fallback, selv når ordet er det samme på målsproget.

Tysk, svensk og norsk er **ikke** færdige oversættelser. `translationComplete()` er stadig kun sand for dansk og engelsk. Mangelbanneret vises for de, sv og nb.

| Sprog | Færdig | Strenge | Oversat | Dansk fallback |
|---|---|---|---|---|
| da | ja | 654 | 654 | 0 |
| en | ja | 654 | 547 | 107 |
| de | nej | 654 | 654 | 0 |
| sv | nej | 654 | 654 | 0 |
| nb | nej | 654 | 654 | 0 |

## Milepælsflader

| Flade | de oversat/total | sv oversat/total | nb oversat/total |
|---|---|---|---|
| Navigation | 63/63 | 63/63 | 63/63 |
| Dashboard | 45/45 | 45/45 | 45/45 |
| Login/konto | 42/42 | 42/42 | 42/42 |
| Gem-status og gæsteadvarsel | 13/13 | 13/13 | 13/13 |
| Grupper | 31/31 | 31/31 | 31/31 |
| Normalsider | 36/36 | 36/36 | 36/36 |
| Tavle | 43/43 | 43/43 | 43/43 |
| Tidstager | 37/37 | 37/37 | 37/37 |
| Quiz | 51/51 | 51/51 | 51/51 |
| Elev-join | 8/8 | 8/8 | 8/8 |
| Brain break | 24/24 | 24/24 | 24/24 |
| Pladsplan | 23/23 | 23/23 | 23/23 |
| Boghylde | 17/17 | 17/17 | 17/17 |
| Skriveræs | 17/17 | 17/17 | 17/17 |
| Video | 22/22 | 22/22 | 22/22 |
| Navnehjul | 4/4 | 4/4 | 4/4 |
| Lektion | 16/16 | 16/16 | 16/16 |
| Lydmåler | 10/10 | 10/10 | 10/10 |
| Trafiklys | 2/2 | 2/2 | 2/2 |
| Tjekliste | 4/4 | 4/4 | 4/4 |
| Taleliste | 7/7 | 7/7 | 7/7 |
| Terninger | 5/5 | 5/5 | 5/5 |
| Fag | 41/41 | 41/41 | 41/41 |
| Ugeplan | 13/13 | 13/13 | 13/13 |
| Øvrige | 80/80 | 80/80 | 80/80 |

Pakkedækningen for de, sv og nb er fuld. Sprogene kaldes ikke færdige, før en browsergennemgang heller ikke finder danske brødtekster. Mangelbanneret bliver stående, så længe `translationComplete()` er falsk.

Skriveværkstedets standardopgave vises på det valgte sprog. Den gemte danske standardtekst ændres ikke.

Denne måling gælder den isolerede kopi `/Users/torbenschmidt/Developer/eduars-platform-i18n`. Staging er ikke deployet herfra.

Engelsk har stadig 107 målte fallbacks, især brain break, pladsplan, boghylde, video og navnehjul. Engelsk er uden for denne sprogrunde.
