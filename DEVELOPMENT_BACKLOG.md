# Udviklingsbacklog

28. december 2026. Kursændring: persistent flerbrugerplatform. Intet modul er Release ready. Milepælen er ikke erklæret nået. Browser-bevis i denne runde er gæstelærer med klasse 8.A på `http://127.0.0.1:4177/`.

## Fase 1 — skal og identitet

- [x] Design tokens og tre temaer (Playful/Studio/Focus)
- [x] Klasseskal med klasse, sprog, tema, classroom mode
- [x] Modulregistry drevet hub
- [x] Originale illustrationer på hub-kort (ler-JPEG til de første værktøjer; SVG til nye fagrum)
- [x] Numio-kort bevarer `/numio/`
- [x] i18n da/en/de/sv/nb for skal og værktøjsnøgler (en er mest komplet; de/sv/nb falder tilbage til dansk på nested strenge)
- [x] Marketing-URL'er uændrede, klasse-ruter `noindex`
- [x] Offentlige lokale landingssider under `/{locale}/vaerktoejer/` med dansk tekst og canonical. Ingen søgevolumener opfundet
- [x] Dashboard viser lærerens egne klasser, tavler og lektioner. Tom tilstand opfinder ikke elever

## Fase 2 — de 12 værktøjer

- [x] Tidstager: stationer bruger klassens navne; Start/pause; tomme hold opfindes ikke
- [x] Brain Break med ≥100 originale aktiviteter; hjulet kan vise mere end de første 12; favoritter gemmes
- [x] Grupper med umulighedsforklaring på rigtige elevnavne
- [x] Pladsplan: gitter, sæt og fjern elev, gem pr. klasse
- [x] Boghylden kræver klasse; rygge og månedsplanter kommer fra de bøger, læreren har lagt ind
- [x] Skriveræs uden spøgelsesmodstander; fremgang følger rigtige anslag
- [x] Videovisning: demoklip afspillet; opsætning gemmes i klassetilstanden
- [x] Navnehjul trækker et navn fra 8.A
- [x] Klassequiz: skabeloner mærket, spil, nedtælling, rapport
- [x] Klassevæg: ventende seddel overlever reload; lærer godkender
- [x] Normalsider tæller tekst; PDF/DOCX-upload findes
- [x] Tavle: flere tavler, tjekliste, timer og tegning gemmes

## Fase 3 — time og live

- [x] Lektionsbygger gemmer flere lektioner og kan starte dem
- [x] Ugeplan: «Mandag 8.A» lagt på mandag og startet
- [x] Elev-join med kode; Alma, Bertil og Carla deltog uden konto
- [x] Rum-server med join, reconnect, 30 min idle, 180 min max
- [x] Rum gemmes i `.data/live-rooms.json` uden for public webroot
- [x] Afstemning genoptages, når læreren vender tilbage til værktøjet
- [ ] Live-rum på mere end én maskine
- [ ] Gæstelærer uden token kan genoptage serverens seneste rum

## Fase 4 — fag og mere

- [x] Dansk: ordklasser (kat → navneord, 1/5)
- [x] Sprog: skole → school; scoren stiger ved rigtigt svar
- [x] Historie: tidslinje med Op/Ned og tjek
- [x] Naturfag: Ræv → pattedyr, 1/8
- [x] Geografi: Aalborg → Nordjylland på skematisk kort
- [x] Musik: helnode = 4 slag
- [x] Skriveværksted: kladde overlevede genindlæsning i gæstesessionen
- [x] Numio forbliver matematikrummet
- [ ] Flere tavle-skabeloner
- [ ] Numio Arcade synlig fra hub uden at flytte Arcade
- [ ] Fuld de/sv/nb-dækning på alle nested værktøjsstrenge
- [ ] PDF med CID/ToUnicode-fonter (kun uncompressed + Flate + Tj/TJ/hex nu)
- [ ] Grupperegler gemmes mellem besøg
- [ ] Elev-join følger andet sprog end dansk

## Kvalitetsgæld (blokerer Release ready)

- Ingen WCAG-audit
- PostgreSQL og Better Auth er i gang lokalt og på isoleret staging. Denne runde testede kun gæstelærer med «Kun lokalt». Login, database og entitlements for en indlogget lærer er ikke browser-bevist her
- Browserlager må ikke være eneste lager for en indlogget lærer
- `resumeLiveRoom` kræver teacherToken eller logget ind ejer. Gæst uden token får ikke seneste rum
- E-mail-bekræftelse sendes til lokal outbox, men login kræver den ikke endnu
- Hydration viser kort «Indlæser…» før sessionen er læst
- Klasseskal og elev-join har stadig enkelte hardkodede danske statusord
- Lydmålerens mikrofon blev nægtet i browseren, så live-niveau ikke blev målt
- Fagrummene er lektionsklare øvelser, ikke fulde lærebøger. Geografikortet er skematisk
- Fag-illustrationer er enkle SVG, ikke ler-JPEG som de første hub-kort
- Landingssider findes kun for udvalgte værktøjer med egen søgeintention
- de/sv/nb nested strenge for nye fagrum er ikke oversat; de viser dansk fallback
- Isoleret evo-staging kører på 127.0.0.1:4188. Produktion er ikke ændret
- P1 visuel gennemgang mod referencebilleder er ikke færdig
- Acceptscenarier A-K ejes af et andet spor og er ikke markeret passed her
- Ingen modul er Release ready

## Ikke i køen

- Produktionsskrivning
- Commit/push uden ejer-ordre
- Omskrivning af `VINIKO_MISSION.md`
- SkoleABC-produktion
