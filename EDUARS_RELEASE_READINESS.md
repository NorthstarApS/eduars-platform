# Eduars release readiness

28. december 2026.

**Status: NOT RELEASE READY**

P0-dataintegritet er demonstreret på isoleret staging for en autentificeret lærer. Det gør ikke platformen færdig.

## Hvad der er klar nok til uafhængig gentest

- Login med bekræftet `@example.test`-konto
- Klasse, grupperegler, gemte hold og normalsider på kontoen
- Anden browserprofil efter slettet lager og staging-genstart
- Lærer B ser ikke lærer A’s data
- Tidligere regressioner for tavle, stationer, brain break, skriveræs, væg og afstemning
- Ærlige mangler for tysk, svensk og norsk
- Lydmåler med lokale tilstande og uden optagelse
- Live-væg efter procesgenstart
- Gæsteklasse ved login på eksisterende konto kræver valg; status siger ikke Gemt før valget
- Tom konto viser Ingen klasse og ingen opdigtet Godmorgen-tavle
- Produktspecifikationen beskriver 2400 og 1300 som to adskilte regler
- Mobilheader ved 390 px beholder klasse- og temavælger, og e-mail samt handlingsknapper klippes ikke
- Grupper, normalsider, tavle, tidstager, quiz og elev-join er oversat for de/sv/nb uden at sprogene kaldes færdige

## Hvad der blokerer release

- Tysk, svensk og norsk kaldes ikke færdige. Pakkedækningen er målt til 654/654, men sprogene er først færdige efter fuld dækning og en browsergennemgang uden danske brødtekster. Mangelbanneret bliver stående
- Mobilskal er funktionelt rettet ved 390 px, men stadig trang; 1920-tavle og lektionsklip er uløste
- Entitlement-udløb, flersproces-realtime og fuld modul-for-modul persistens for alle fagværktøjer er ikke færdige
- Designagentens visuelle arbejde kan stadig lande i hovedrepoet; uafhængig kontrol skal genteste efter hver visuel ændring
- Produktion er urørt og må ikke tages som bevis

## Drift

- Lokal: `http://127.0.0.1:4177/`
- Staging: `http://127.0.0.1:4188/` bundet til localhost
- Backup før denne deploy: `/var/lib/eduars-staging/backups/eduars-platform-staging-20261228-195039.tgz` og `eduars-staging-db-20261228-195039.dump`
- Ingen commit, ingen push, ingen produktionsændring, ingen betaling

## Uafhængig kontrol skal genteste

1. Opret egne `@example.test`-konti og bekræft via preview
2. Log ind på staging som lærer, opret klasse med 28 elever
3. Sæt grupperegler, lås, gem sammensætning, skift browserprofil
4. Skriv normalsidetekst, skift regel, eksportér, importér, slet lager
5. Start tavle, lektion, quiz og væg; lad en elev deltage
6. Genstart staging, log ind igen, find data
7. Skift til tysk, svensk og norsk og kræv ærlig mangel eller rigtig oversættelse
8. Log ind som anden lærer og kræv afvisning
9. Gentag regressionstabellen i `EDUARS_REGRESSION_TESTS.md`
10. Afvis «Kun lokalt» som bevis for permanent funktionalitet
