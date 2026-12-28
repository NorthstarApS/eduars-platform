# Acceptkriterier

Et modul kan først kaldes **Tested**. **Release ready** kræver desuden visuel gennemgang og ejer-GO til produktion.

## Generelt

1. En lærer kan åbne værktøjet og udføre den primære opgave uden dummy-knapper.
2. Tom tilstand forklarer, at der ingen data er — den opfinder ikke en klasse.
3. Tastatur kan nå alle primære handlinger.
4. `prefers-reduced-motion` stopper dekorativ animation. Funktionel tid og hjul-resultat vises stadig.
5. Classroom Mode kan læses på afstand: tid og navne er store.
6. Ingen hardkodet dansk/engelsk i komponenter. `t()` eller tilsvarende.
7. Ingen elev-e-mail, ingen tracking-scripts i elev-UI.
8. Numio `/numio/` åbner den eksisterende tavle.

## Værktøjsspecifikt

| Modul | Skal virke |
|---|---|
| Tidstager | Start/pause/nulstil. +1 min. Stationer roterer hold. Dagsplan skifter blok. Stopur tæller op. Tale kan slås fra. Fuld skærm. Tid følger vægur, ikke interval-drift. |
| Brain Break | Drej vælger en aktivitet. Filtre ændrer hjulet. Favorit gemmes. Start kører timer. Katalog ≥ 100. |
| Grupper | Størrelse og antal. Fravær. Sammen/især. Lås. Byt. Fortryd. Print. Konflikttekst når regler ikke kan opfyldes. |
| Pladsplan | Tilføj/flyt borde. Placer elever. Gem pr. klasse. |
| Boghylden | Tilføj bog. Hylden viser rygge. Mål-bjælke. Ingen falsk indhold. |
| Skriveræs | Tegnfarve følger rigtige/forkerte anslag. Køretøj position = fremskridt. æøå tæller. |
| Video | YouTube og lokal fil. Pause ved indtastet tid. Spørgsmål vises. |
| Navnehjul | Drej rammer et navn fra klassen. Kan udelade allerede trukne. |
| Quiz | Opret spørgsmål. Spil. Elev med kode kan svare. Afsløring. |
| Væg | Elev-seddel venter. Lærer godkender. Afvis fjernes. |
| Normalsider | Tekst, PDF, DOCX. Regeltekst synlig. Dansk standard er 2400 anslag inklusive mellemrum. 1300 bogstaver er en valgbar regel. De to regler blandes ikke. |
| Tavle | Flere sider. Træk og resize. Tegn. Baggrund. Widget kan tilføjes og slettes. Gemmes lokalt. |

## Testkommandoer

```
npm run typecheck
npm test
npm run build
```

Browserrejser dokumenteres med skærmbilleder i `docs/screenshots/`.
