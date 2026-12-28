# Gæstemigrering — instruks til uafhængig kontrol

28. december 2026. Platform & Data godkender ikke eget arbejde. Funktionen er **ikke** færdig, før en uafhængig kontrol har gentestet den.

Miljø: `http://127.0.0.1:4188/`  
Build under seneste kørsel: `/assets/index-BL15tVem.js`  
Script: `EDUARS_BASE=http://127.0.0.1:4188 node scripts/guest-migrate-control.mjs`

## Kontrollen skal genteste med egne `@example.test`-konti

1. Kortlæg gæstelager: opret klasse som gæst og læs `localStorage`. Forvent `eduars.classroom.v1` og `eduars.classroom.owner=guest`. Ingen gæsteklasse i PostgreSQL før login.
2. Ny konto: gæst med klasse, tavle, lektion og normalside. Opret konto, bekræft, log ind. Forvent dialog med de faktiske materialer, status ikke Gemt. Gem alle. Forvent materialerne på kontoen efter reload og slettet cache.
3. Eksisterende konto med egne klasser og tavler. Log ind som gæst med andet materiale, også tavle med samme navn. Forvent dialog, behold begge, ingen overskrivning.
4. Gem valgte, omdøb, annuller. Efter annuller skal kontoens data være uændret, og `eduars.guest.pending.v1` skal stadig findes. Fortsæt migrering bagefter.
5. Afbryd netværk mod `/api/guest-migrate`, prøv igen. Gæstedata må ikke forsvinde før bekræftet svar.
6. Dobbeltklik Gem alle. Ingen dubletklasse.
7. Luk browser ved åben dialog, åbn samme profil, log ind. Dialogen skal komme igen.
8. Send gæstepayload med normalside der peger på ukendt klasse. Forvent 400.
9. P0-datasti: 28 elever, grupperegler, 2400/1300, tavle, lektion, lærer B isoleret.

Afvis «Kun lokalt» som bevis for permanent lagring. HTTP 200 er ikke bevis.
