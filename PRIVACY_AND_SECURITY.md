# Privatliv og sikkerhed

28. december 2026. Dette dokument påstår ikke GDPR-overholdelse.

## Børn

Eduars bruges af skoleelever. Standard er: ingen elevkonto, ingen e-mail, intet CPR, intet foto-krav.

## Hvad der gemmes hvor

| Data | Sted | Bemærkning |
|---|---|---|
| Klasseliste, tavler, bøger, quiz-udkast, pladsplan, lektioner, ugeplan, skrivekladde | Lærerens browser (`localStorage`) | Forsvinder ved rydning af webdata. Kun denne browser på denne maskine |
| Lærerens rum-håndtag (kode + teacherToken) | `localStorage` og `sessionStorage` | Gør det muligt at genoptage efter genindlæsning. Ikke en konto |
| Elevkaldenavn og rum-events | Hukommelse + lokal fil `.data/live-rooms.json` (ikke webroot) | Overlever process-genstart. Udløber 30 min idle / 180 min max. Ikke multi-maskine. Lærer-genoptagelse kan spørge den lokale server om seneste rum af samme type |
| Lokal videofil / PDF / DOCX | Kun i hukommelse / blob på lærerens enhed | Uploades ikke |
| Mikrofon til lydmåler | Analyser i øjeblikket | Ingen optagelse, ingen upload, ingen buffer der gemmes |

## Elev-UI

Ingen analytics, ingen ads, ingen tredjeparts-webfonts, ingen sociale pixels. `noindex`.

## Mikrofon

Lydmåleren måler niveau med `AnalyserNode`. `MediaRecorder` bruges ikke. Stop fjerner tracks.

## Rumkoder

Seks tegn fra et utvetydigt alfabet. Gætværk er muligt. Det er et klasseværelsesværktøj, ikke et hemmeligt arkiv. Læreren kan lukke rummet. Ingen personfølsomme felter i rum-payload.

## YouTube

Kun når læreren indsætter et link. Eleven ser det, læreren har valgt. Privacy-enhanced indlejring (`youtube-nocookie.com`) når afspilning startes.

## Produktion

Ingen hemmeligheder i klientkoden. Ingen nye nøgler i dette spor. Staging isoleres fra `eduars-com-ssr.service` på port 3051.
