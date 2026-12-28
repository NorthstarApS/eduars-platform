# Eduars regressionstests

28. december 2026. Kørt som autentificeret lærer A. Gæst i «Kun lokalt» tæller ikke.

Kommando lokalt: `node scripts/p0-regression.mjs`  
Kommando staging: `EDUARS_BASE=http://127.0.0.1:4188 EDUARS_P0_ACCOUNTS=.data/p0-staging-accounts.json EDUARS_P0_REGRESSION_OUT=docs/p0-regression-staging.json EDUARS_P0_SHOTS=docs/screenshots/p0-staging node scripts/p0-regression.mjs`

| Test | Lokal | Staging | Evidens |
|---|---|---|---|
| Dashboard åbner rigtig tavle | OK | OK | `docs/screenshots/p0/reg-dashboard-tavle.png`, staging tilsvarende |
| Ingen opdigtede elever | OK | OK | Dashboard viste 7.P0 / 28 elever; lærer B var tom |
| Stationer bruger klassens navne | OK | OK | Elev01–Elev28 |
| Brain break bruger hele listen | OK | OK | 114 i listen |
| Ingen spøgelsesmodstander | OK | OK | 1 køretøj uden elever i rummet |
| Synlig tavletegning | OK efter rettelse | OK | 476 mørke pixels; `docs/screenshots/p0/reg-tavletegning.png` |
| Klassevæg overlever reload | OK | OK | Samme kode, seddel synlig |
| Afstemning kan genoptages | OK | OK | Samme kode efter navigation |
| Grupper 10 / 20 / 35 | OK | OK | Alle elevnavne i holdene |
| Umulige grupperegler | OK | OK | Synlig forklaring |
| 2400 og 1300 blandes ikke | OK | OK | Valgt regel vises |
| Normalsider eksport, slet, gendan | OK | OK | Download + gendannet titel |
| Klasse slet og gendan | OK | OK | `P0-slet` |
| Logout / login | OK | OK | Cache slettet, klasse tilbage |
| Lærer B isoleret | OK | OK | Tomt arbejdsrum |
| Gæsteklasse ved login på eksisterende konto | OK | OK | Dialog + status ikke Gemt; `docs/screenshots/kontrol-aabne-fund-staging/01-gaest-login-advarsel.png` |
| Tom konto uden Min klasse og Godmorgen | OK | OK | `docs/screenshots/kontrol-aabne-fund-staging/02-tom-konto-dash.png` |
| Mobilheader 390 px klasse og tema | OK | OK | `docs/screenshots/kontrol-aabne-fund-staging/04-mobil-390-header.png` |
| i18n nav/dashboard/login/gem-status | OK | OK | de/sv/nb oversat på de flader; banner om ufærdig oversættelse |

Enhedstests: 28/28. Typecheck: ok. Åbne-fund-audit: `node scripts/control-open-findings.mjs`.

Uafhængig kontrol skal gentage disse som ny `@example.test`-lærer på staging, uden at stole på denne agents konti alene.
