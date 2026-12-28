# Eduars funktionel audit

28. december 2026. Udført som autentificeret lærer. Platformen er **ikke** godkendt.

## Konti

Staging, mail preview kun for `@example.test`:

- Lærer A: `p0.laerer.a.1798480576132@example.test`
- Lærer B: `p0.laerer.b.1798480576132@example.test`
- Institutionsadmin: `p0.admin.1798480576132@example.test` med rollen `institution_admin`

Adgangskoder ligger kun i gitignored `.data/`. De gentages ikke her.

## Lærer A-rejse på staging

1. Login
2. Klasse `7.P0` med 28 syntetiske elever
3. Grupperegler sammen/hver for sig, antal grupper, lås, undgå gentagelser
4. Gemt sammensætning `Hold 7.P0`
5. Normalside med dansk 2400-regel
6. Tavle `P0 tavle` og lektion `P0 lektion`
7. Quiz og klassevæg startet; elever deltog i browser
8. Undervisning afsluttet
9. Browser lukket, lokale data slettet
10. Staging genstartet
11. Login fra separat profil fandt klasse, regler, gemt hold, tekst, tavle og lektion
12. Tysk, svensk og norsk viste ærlig mangel-banner
13. Lærer B så ikke A’s klasse

Database for lærer A efter rejsen: `7.P0`, 28 elever, 2 regler, 1 gemt sammensætning, mode `count`, `avoidRepeats=true`, dokument `P0 normalside`, regel `da-2400-chars`, 2 tavler, 1 lektion.

## Modulbevægelser

| Handling | Resultat |
|---|---|
| Opret / rediger klasse | Holdt |
| Autosave til `Gemt` | Holdt for de kørte flader |
| Reload | Holdt |
| Browserlukning + ny profil | Holdt efter slettet lager |
| Logout / login | Holdt; lokal cache slettes |
| Slet / gendan klasse | Holdt for `P0-slet` |
| Slet / gendan normalside | Holdt |
| Ejerskab | Lærer B afvist |
| Servergenstart | Holdt for workspace og klassevæg |
| Entitlement | Kontosiden viste adgangskilder; udløb blev ikke destruktivt testet |
| Grupper 10 / 20 / 35 | Holdt i browser |
| Umulige grupperegler | Forklaring: samme elever kan ikke både være sammen og hver for sig |
| Private regler i præsentation | Ikke vist |
| 2400 vs 1300 | Valgt regel vises; facit blandes ikke |
| Import / eksport normalsider | Holdt på staging |
| Tekst til ekstern AI | UI siger at teksten bliver på Eduars; ingen AI-kald i normalsidekoden |

## Fejl fundet og rettet i denne P0-runde

- Tavletegning forsvandt, fordi widget-træk stjal pointeren fra tegnefeltet. Tegning ignorerer nu canvas-træk, og stregen gemmes.
- Live-rum mistede events ved Postgres-rehydrate. Events gemmes og flettes.
- Første snapshot for ny lærer blev ikke altid gemt. Tom konto persisteres.
- Resume af lokal audit duplikerede regler og dokumenter. Staging-rejsen blev kørt forfra og gav 2 regler og 1 dokument.

## Åbne kontrolfund rettet 28.12 aften

Kørt som ny autentificeret `@example.test`-lærer på lokal 4177 og staging 4188. Script: `scripts/control-open-findings.mjs`. Rapport: `docs/screenshots/kontrol-aabne-fund-staging/report.json`.

| Fund | Staging-bevis |
|---|---|
| Gæsteklasse ved login på eksisterende konto | Dialog nævner Gæsteklasse; status `Ikke gemt — vælg først`; efter merge vises både Konto-klasse og Gæsteklasse. `docs/screenshots/kontrol-aabne-fund-staging/01-gaest-login-advarsel.png`, `01-gaest-efter-merge.png` |
| Tom konto | Header `Ingen klasse`; ingen Godmorgen; tavle siger ingen tavle endnu. `02-tom-konto-dash.png`, `02-tom-konto-tavle.png` |
| Normalsider 2400 og 1300 | Spec og UI viser dansk 2400 som standard og 1300 som valgbar regel. `03-normalsider-regler.png`, `03-normalsider-1300.png` |
| Mobilheader 390 px | Klasse- og temavælger synlige. E-mail ombrydes. Handlingsknapper ligger inden for 390 px. `docs/screenshots/kontrol-sprog-390-staging/04-mobil-390-header.png` |
| i18n | Tysk, svensk og norsk: resterende værktøjer og skriveværkstedets standardopgave vises på målsproget; banner siger oversættelsen ikke er færdig. `docs/screenshots/kontrol-resterende-vaerktoejer-staging/`. Dækning: `EDUARS_I18N_COVERAGE.md` |

## Stadig åbent

- Tysk, svensk og norsk er ikke færdige oversættelser. Pakkedækningen er 654/654, men sprogene kaldes ikke færdige, før staging-gennemgangen heller ikke finder danske brødtekster.
- Mobilheader ved 390 px viser klasse og tema, men layoutet er stadig trangt.
- Tavlen fylder ikke 1920 i bredden.
- Flersproces-realtime er ikke kørt; kun genstart af én staging-proces.
- Entitlement-udløb er ikke gennemført som selvstændig rejse.
- Designagentens visuelle redesign er ikke merget ind.
