# Modulregistry

Kilden til sandhed er `src/lib/classroom/registry.ts`. Statusværdier: Not started · In development · Functionally implemented · Visually reviewed · Tested · Release ready.

Et modul er ikke færdigt, fordi ruten findes. Ingen Release ready uden ejer-GO og visuel gennemgang. Browser-bevis 28. december 2026 på `http://127.0.0.1:4177/da-dk/klasse/`. Klasse 8.A med Alma, Bertil, Carla, Dina, Emil, Freja, Gustav og Helle. Tema Studio, dansk. Gæstesession: «Kun lokalt».

| Id | Navn | Fase | Status | Test |
|---|---|---|---|---|
| hub | Værktøjshub | 1 | Tested | Bibliotek viser 12 kerneværktøjer, ekstra, fagrum, ugeplan og Numio `/numio/`. Dashboard viser 8.A med 8 elever. `docs/screenshots/audit-hub-bibliotek.png`, `audit-dashboard-8a.png` |
| shell | Klasseskal, tema, sprog, klasse | 1 | Functionally implemented | Klasse 8.A, tema og dansk virker. Hydrering viser kort «Indlæser…». Skallen har stadig enkelte hardkodede statusord |
| numio | Numio-indgang | 1 | Tested | `/numio/` åbner den eksisterende matematiktavle. `audit-numio.png` |
| timer | Tidstager | 2 | Tested | Stationer bruger 8.A-navne. Start talte ned. `audit-tidstager-stationer.png` |
| brainbreak | Brain Break | 2 | Tested | Drej, favorit, Start og Kun favoritter. `audit-brainbreak-spin.png`, `audit-brainbreak-start.png` |
| groups | Grupper | 2 | Tested | Bland 8.A i 4 grupper. Konflikt: Alma og Bertil både sammen og hver for sig. `audit-grupper-bland.png`, `audit-grupper-konflikt.png` |
| seating | Pladsplan | 2 | Tested | Gitter, Alma sat og fjernet, Vis på tavlen. `audit-pladsplan-seat.png` |
| bookshelf | Boghylden | 2 | Tested | Vinterhaven tilføjet til 8.A; månedsplante december. `audit-boghylden-plant.png` |
| typing | Skriveræs | 2 | Tested | Klasseræs uden spøgelsesmodstander. Fremgang og 100 % præcision. `audit-skriveraes-race.png`, `audit-skriveraes-progress.png` |
| video | Videovisning | 2 | Tested | Demoklip `/media/eduars-demo.mp4` afspillet. `audit-video-demo.png` |
| namewheel | Navnehjul | 2 | Tested | Drej → Gustav, 1/8. `audit-navnehjul.png` |
| board | Tavle | 2–3 | Tested | Ny tavle, tjekliste, timer og tegning overlevede reload. Dashboard åbner valgt tavle. `audit-tavle-tegn-reload.png`, `audit-dashboard-tavle.png` |
| quiz | Klassequiz | 2 | Tested | Skabeloner mærket Skabelon. Spil, nedtælling, afsløring og rapport. `audit-quiz-play.png`, `audit-quiz-report.png` |
| wall | Klassevæg | 2 | Tested | Seddel «Husk madpakken» ventede, overlevede reload og blev godkendt. `audit-klassevaeg-godkendt.png` |
| normalsider | Normalsider | 2 | Tested | Tekst talte 26 bogstaver. PDF/DOCX-upload findes; CID-fonte mangler. `audit-normalsider.png` |
| lessons | Lektionsflow | 3 | Tested | «Mandag 8.A» valgt. Start fra ugeplan kørte Tidstager. `audit-lektionsflow.png`, `audit-ugeplan-start.png` |
| week | Ugeplan | 3 | Tested | Mandag 8.A tildelt og startet. `audit-ugeplan-start.png` |
| join | Elev-join | 3 | Tested | Alma, Bertil og Carla deltog med kode uden konto. `audit-ordsky-elev.png`, `audit-afstemning-stemme.png`, `audit-exitticket-svar.png` |
| rooms | Live-rum persistens | 3 | Functionally implemented | Afstemning PH8YMV genoptaget efter navigation. Lageret er lokalt på én maskine. Gæst uden token får ikke serverens seneste rum |
| noise | Lydmåler | 4 | Functionally implemented | Start måling. Mikrofon nægtet; ærlig besked og 0 %. `audit-lydmaaler.png` |
| traffic | Trafiklys | 4 | Tested | Tal-lampen satte «Tal». `audit-trafiklys.png` |
| checklist | Tjekliste | 4 | Tested | «Saml bøgerne» tilføjet, hakket og genfundet efter reload. `audit-tjekliste.png` |
| talk | Taleliste | 4 | Tested | Alma → Næste → Bertil, 1/8 |
| poll | Afstemning | 4 | Tested | Bertil stemte Bevægelse. Læreren så 1 stemme efter genåbning. `audit-afstemning-stemme.png` |
| cloud | Ordsky | 4 | Tested | Alma sendte «samarbejde». Skyen viste ordet. `audit-ordsky-elev.png` |
| exit | Exit ticket | 4 | Tested | Carla sendte svar. Læreren så sedlen. `audit-exitticket-svar.png` |
| dice | Terninger | 4 | Tested | Kast 4+3, sum 7 |
| dansk | Dansk | 4 | Tested | kat → navneord, 1/5 |
| sprog | Sprog | 4 | Tested | skole → school, «Rigtigt.», score 1 med det samme. `audit-sprog-score.png` |
| historie | Historie | 4 | Tested | Tjek rækkefølgen gav «Ikke helt…» på blandet liste. `audit-historie-tjek.png` |
| naturfag | Naturfag | 4 | Tested | Ræv → pattedyr, 1/8. `audit-naturfag-raev.png` |
| geografi | Geografi | 4 | Tested | Aalborg → Nordjylland, «Rigtigt.» `audit-geografi-aalborg.png` |
| musik | Musik | 4 | Tested | Helnode → 4, «Rigtigt.» `audit-musik-helnode.png` |
| skriv | Skriveværksted | 4 | Tested | Kladde «I dag gik turen anderledes.» overlevede reload. `audit-skriv-kladde.png` |
| landings | Offentlige værktøjssider | 1 | Functionally implemented | Tidligere canonical-tjek. Ikke genåbnet i denne runde |
| subjects | Fagrum samlet | 4 | Functionally implemented | Øvelserne virker. De er ikke fulde lærebøger |

Ingen rækker er Release ready.
