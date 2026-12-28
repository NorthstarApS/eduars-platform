# Eduars Control — gæstemigrering

28. december 2026, 20:03 Europe/Copenhagen. Uafhængig kontrol. Platformen er **ikke godkendt**. Release er **ikke** godkendt.

Denne kontrol har ikke rettet kode, ikke committet og ikke rørt produktion, `eduars.com`, port 3051 eller secrets. Staging er testet på `http://127.0.0.1:4188/` via den eksisterende tunnel. Egne syntetiske `@example.test`-konti og isolerede Chrome/Playwright-profiler er brugt. Udviklerens konti og den fælles Cursor-browser er ikke brugt som bevis. `docs/EDUARS_GUEST_MIGRATE_CONTROL.md` er læst; beviset er klik i browseren.

## Miljø og build

| Felt | Værdi |
|---|---|
| Miljø | Isoleret staging `http://127.0.0.1:4188/` |
| Health ved afslutning | `ok: true`, `db: true` |
| Afsluttende build-id | `/assets/index-RfwwLIZP.js` |
| Browser | Isoleret Chrome via Playwright, egen profil pr. scenarie |
| Konti i den afsluttende kørsel | `control.guest.a.1798484272570@example.test`, `control.guest.c.1798484272570@example.test`, `control.guest.d.1798484272570@example.test`, `control.guest.e.1798484272570@example.test`, `control.guest.f.1798484272570@example.test`, `control.guest.g.1798484272570@example.test`, `control.guest.b6.1798484599405@example.test` |
| Produktion | Ikke rørt |

Andre agenter deployede undervejs. Build skiftede: `/assets/index-BL15tVem.js` → `/assets/index-C6eVuRY5.js` → `/assets/index-CGaP8yVM.js` → `/assets/index-DvGvdsvR.js` → `/assets/index-RfwwLIZP.js`. Berørte trin er gentaget. Konklusionen nedenfor gælder `/assets/index-RfwwLIZP.js`.

Tidligere kørsler på ældre builds er ikke brugt som afsluttende PASS. `Kun lokalt` og HTTP 200 er ikke brugt som bevis for permanent lagring.

## Resultat pr. trin

| Trin | Forventet | Faktisk | Build-id | Screenshot | Status |
|---|---|---|---|---|---|
| 1. Gæst opretter materialer | Klasse, tavle, lektion og normalside oprettes som gæst. Data ligger lokalt før login. | Status `Kun lokalt`. Klasse `G1-KLASSE-1798484272570`, tavle `G1-TAVLE-1798484272570` med overskrift, lektion `G1-LEKTION-1798484272570` og normalside `G1-SIDE-1798484272570` blev oprettet. Lager: `localStorage`-nøglerne `eduars.classroom.v1` og `eduars.classroom.owner=guest`. `eduars.guest.pending.v1` fandtes ikke før login. Uden login svarede `GET /api/workspace` 401. PostgreSQL blev ikke åbnet. | `/assets/index-RfwwLIZP.js` | `docs/screenshots/eduars-control-guest/1798484272570-01-gaest-materialer.png` | PASS |
| 2. Ny konto, gem alle | Dialog med de faktiske materialer. Status ikke `Gemt` før valg. Gem alle. Genåbn fra separat profil. | Dialogen `Gæstens materialer er ikke gemt på kontoen` listede klasse, tavle, lektion og normalside. Status `Ikke gemt — vælg først`. Efter `Gem alle` blev status `Gemt`. Separat profil, slettet lager og nyt login genfandt alle fire materialer, også normalsiden. | `/assets/index-RfwwLIZP.js` | `1798484272570-02-dialog-ny-konto.png`, `1798484272570-02-efter-gem-alle.png`, `1798484272570-02-genaabn-separat-profil.png`, `1798484272570-02-normalside-efter-genaabn.png` | PASS |
| 3. Eksisterende konto, samme tavlenavn | Behold begge. Kontoens tavle må ikke overskrives. | Konto C havde `K3-KLASSE-…`, tavlen `SAMME-TAVLE-…` med `KONTO-INDHOLD-…` og en lektion. Gæst havde andet materiale med samme tavlenavn og `GAEST-INDHOLD-…`. Dialogen viste kontoens materialer, navnekonflikt og `Behold begge`. Status `Ikke gemt — vælg først`. Efter gem lå begge klasser, begge lektioner og tavlerne `SAMME-TAVLE-…` samt `SAMME-TAVLE-… (gæst)`. Kontoens overskrift var uændret. | `/assets/index-RfwwLIZP.js` | `1798484272570-03-konto-foer-gaest.png`, `1798484272570-03-dialog-konflikt.png`, `1798484272570-03-efter-behold-begge.png`, `1798484272570-03-konto-tavle-indhold.png`, `1798484272570-03-tavler-efter-merge.png` | PASS |
| 4. Gem valgte, omdøb, annuller | Valgte materialer gemmes. Efter annuller ligger gæstedata i browseren, og kontoen er uændret. | Efter login og omdøbningsfelt blev `Annuller` valgt. Konto D viste kun `K4-KLASSE-…` og `K4-TAVLE-…`. Status forblev `Ikke gemt — vælg først`. `eduars.guest.pending.v1` fandtes stadig. `Fortsæt gæstemigrering` åbnede dialogen igen. `Gem valgte` gemte den omdøbte klasse `G4-OMDOBT-…` og gæstetavlen. Gæstens lektion og normalside blev sprunget over. | `/assets/index-RfwwLIZP.js` | `1798484272570-04-efter-annuller.png`, `1798484272570-04-fortsaet-efter-annuller.png`, `1798484272570-04-efter-gem-valgte.png` | PASS |
| 5. Netværk, dobbeltklik, luk browser | Prøv igen efter fejl. Ingen dublet. Dialog kommer igen efter lukket browser. | `/api/guest-migrate` blev afbrudt i browseren uden at stoppe staging. Status `Synkroniseringsfejl`, knap `Prøv igen`, gæstematerialer stadig i dialogen. Efter `Prøv igen` lå materialerne på kontoen. Dobbeltklik på `Gem alle` gav én klasse og én tavle. Lukket profil midt i dialogen viste dialogen igen med `Ikke gemt — vælg først`. | `/assets/index-RfwwLIZP.js` | `1798484272570-05-netvaerksfejl.png`, `1798484272570-05-efter-proev-igen.png`, `1798484272570-05-dobbeltklik-gem.png`, `1798484272570-05-dialog-foer-luk.png`, `1798484272570-05-dialog-efter-genaabn.png` | PASS |
| 6. Kort P0 | Gemt klasse overlever slettet lager og nyt login. Lærer B ser ikke lærer A's klasse. | `G1-KLASSE-1798484272570` kom tilbage efter slettet `localStorage`/`sessionStorage` og login i ny profil. Lærer B så tomt rum: `Ingen klasser endnu`. B's workspace indeholdt ikke A's klasse. | `/assets/index-RfwwLIZP.js` | `1798484272570-06-a-efter-slettet-lager.png`, `1798484272570-06-laerer-b.png` | PASS |

## Hvor gæstedata lå før login

Før login lå gæstens klasse, tavle, lektion og normalside i den isolerede browsers `localStorage`:

- `eduars.classroom.v1` — klasserumstilstanden
- `eduars.classroom.owner` = `guest`

`GET /api/workspace` uden session svarede 401. Kontrollen har ikke læst database-credentials og har ikke printet tokens, cookies eller bekræftelseslinks.

## Hvad kontrollen gjorde

1. Læste health og build-id. Gentog trin, når staging skiftede build.
2. Oprettede gæstematerialer i isoleret profil og kortlagde lageret uden at printe secrets.
3. Oprettede ny `@example.test`-konto, bekræftede via staging `/api/mail/preview`, krævede dialog før gem, gemte alle og genåbnede fra separat profil.
4. Loggede ind på eksisterende konto med egen klasse og tavle, migrerede gæst med samme tavlenavn og valgte behold begge.
5. Annullerede en migrering, tjekkede pending-lager og konto, fortsatte og gemte kun valgte materialer efter omdøbning.
6. Afbrød kun browserens kald til `/api/guest-migrate`, brugte `Prøv igen`, dobbeltklikkede gem og lukkede browseren midt i dialogen.
7. Slettede lager, loggede ind igen og lod en ny lærer B forsøge at se lærer A's klasse.

## Afgrænsning

- Fuld P0 med 28 elever, grupperegler, 2400/1300, quiz og klassevæg er ikke gentaget her. Kun den korte P0 i opgaven er kørt.
- Kontrolinstruksens punkt om gæstepayload med normalside til ukendt klasse er ikke kørt som separat API-kald.
- PostgreSQL er ikke læst. Manglende gæsterække i databasen før login er derfor kun underbygget af 401 uden session og lokalt gæstelager.
- Staging blev ikke genstartet. Produktion er ikke rørt.
- Ingen kode er rettet. Ingen commit.

## Konklusion

På `/assets/index-RfwwLIZP.js` holdt trin 1–6 i denne uafhængige kørsel med egne konti og isolerede profiler.

**Platformen godkendes ikke. Release godkendes ikke.**
