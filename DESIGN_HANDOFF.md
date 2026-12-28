# Designkopi — adaptivt layout

Dato: 28. december 2026  
Kildekopi: `/Users/torbenschmidt/Developer/eduars-platform-design`  
Kørende: `http://127.0.0.1:4199/`  
Staging er ikke ændret. Den frosne stagingfil `/assets/index-RfwwLIZP.js` er ikke rørt. Produktion er urørt. Ingen commit.

Dette er en designkopi, ikke den verificerede produktversion. Produktet er ikke færdigt.

## Filer til næste integration

- `src/components/classroom/ToolSplit.tsx`
- `src/components/tools/TimerStudio.tsx`
- `src/components/tools/GroupsTool.tsx`
- `src/components/tools/SeatingTool.tsx`
- `src/components/tools/TypingRaceTool.tsx`
- `src/components/tools/BoardTool.tsx`
- `src/lib/classroom/i18n.ts`
- `src/styles/classroom.css`

`package.json` og `vite.config.ts` i designkopien skal blive på port 4199 og skal ikke samles ind i hovedrepoet.

Tidligere oplevelsesfiler fra forrige runde ligger stadig i designkopien: `src/lib/classroom/storage.ts` (`groupSettings.names`) og `public/illustrations/eduars-racer.svg`.

## Hvad der er ændret

Desktop viser indstillinger og værktøj side om side fra 901 px. Under 901 px kommer værktøjets primære flade først, og indstillinger åbnes som bundark. Tavlens palette er delt i Alle, Favoritter, Senest brugte, Tekst, Tid, Medier og Klassen. Favoritter og senest brugte gemmes kun i browserens localStorage. Klassetilstand skjuler tavlens redigering.

## Koordination

Ingen ny gemmelogik. Auth, gæstemigrering og tom konto er ikke omskrevet. Tavlens favoritter er en lokal UI-præference, ikke kontodata.

## Realtime, ikke Teacher Remote

Teacher Remote er ikke bygget. Live-rum kan allerede åbnes, elever kan gå med via kode, læreren kan genoptage rummet, og klienten poller rumstatus. Det dækker skriveræs, quiz, væg og lektion live. Det er ikke en fjernbetjening til lærerens værktøjer.

## Screenshots

Før: `docs/screenshots/adaptiv-foer/`  
Efter: `docs/screenshots/adaptiv-efter/`
