# P0.3 — Systemmails og Brevo-vurdering (Eduars)

**Dato:** 28. december 2026 (CET)  
**Branch:** `feature/p0-3-system-mail`

## 1. Read-only vurdering af Vinikos eksisterende mailinfrastruktur

- Viniko anvender allerede **Brevo** til transaktions- og nyhedsbrevsmails med **separate, brand-isolerede konti og nøglefiler** (dokumenteret i Viniko BI-oversigten: `brevo.env`, `sportstar-brevo.env` og `wowkidz-brevo.env` i `/root/secure-creds/` med mode `600` på `ms-a2`, alle på free tier med 300 mails/dag).
- Ingen eksisterende nøgleværdier er læst eller kopieret.
- **Konklusion:** Eduars kan med fordel anvende Brevos HTTPS v3 Transactional Email API (`POST https://api.brevo.com/v3/smtp/email`), men **skal** have sin egen isolerede Eduars-konfiguration og separat API-nøgle for at holde `kids_school`-domænet 100 % adskilt fra øvrige Viniko-brands og webshops.

## 2. Eduars-specifik konfiguration (uden for Git)

| Variabel | Formål | Standard |
|---|---|---|
| `EDUARS_MAIL_TRANSPORT` | `local` (lokal outbox/sink) eller `brevo` | `local` |
| `EDUARS_BREVO_API_KEY` | Dedikeret Eduars Brevo API-nøgle (mode `600`, aldrig i Git) | *(tom)* |
| `EDUARS_MAIL_FROM_EMAIL` | Verificeret afsenderadresse på Eduars-domæne | `noreply@eduars.com` |
| `EDUARS_MAIL_FROM_NAME` | Afsendervisning | `Eduars` |
| `EDUARS_MAIL_REPLY_TO` | Valgfri svaradresse | *(tom)* |
| `EDUARS_BREVO_API_URL` | Brevo endpoint (kan peges mod lokal mock i test) | `https://api.brevo.com/v3/smtp/email` |

## 3. Implementerede systemmails og leveringsstatus

- **Migration `005_mail_delivery_status.sql` (additiv):** Udvider `mail_outbox` med `template`, `provider`, `status` (`queued` | `local_sink` | `sent` | `failed`), `provider_message_id`, `attempts`, `last_error`, `sent_at`, `updated_at`.
- **Skabeloner (dansk tekst + HTML):**
  - E-mailbekræftelse (`sendVerificationMail`)
  - Nulstilling af adgangskode (`sendPasswordResetMail`)
  - Magic link-login (`sendMagicLinkMail`)
  - Velkomstmail (`sendWelcomeMail`)
  - Sikkerhedsmeddelelse (`sendSecurityNoticeMail`)
- **Fejlhåndtering:** HTTP 4xx/5xx, netværksfejl, timeout og manglende API-nøgle logges i `mail_outbox.last_error` med `status = 'failed'`, og evt. API-nøgle redigeres altid til `[REDACTED]`.

## 4. Verifikationsstatus

- **Lokal sink + mocket Brevo-provider:** `PASS` (verificeret i `tests/p0-3-system-mail.test.ts` mod isoleret PostgreSQL-database `eduars_test_p03`).
- **Reel e-maillevering via Brevo:** `UNVERIFIED / BLOCKED` — ingen autoriseret testmodtager er angivet endnu, og separat Eduars Brevo API-nøgle + SPF/DKIM/DMARC på `eduars.com` er endnu ikke opsat. Ingen rigtig e-mail er sendt.

---

# Fase 2: genforsøg, misbrugsbeskyttelse og maskering

**Dato:** 28. december 2026. **Branch:** `feature/claude-platform-system-mail`. Hvor teksten ovenfor siger noget andet, gælder dette afsnit.

## 5. Leveringsstatus

| Status | Betydning | Sendes igen? |
|---|---|---|
| `queued`, `sending` | På vej | – |
| `retry` | Brevo har med sikkerhed ikke modtaget mailen (ingen forbindelse, 429 eller 503) | Ja, efter 30 sek., 2 min. og 10 min. Højst 4 forsøg |
| `sent` | Brevo har accepteret mailen. Det er ikke bevis for, at den er nået frem | Nej |
| `local_sink` | Gemt af testtransporten | Nej |
| `unknown` | Timeout, anden 5xx eller nedbrud under afsendelse. Brevo kan have modtaget mailen | Nej, for at undgå dubletter |
| `failed` | Afvist, eller alle forsøg er brugt | Nej |
| `suppressed` | Stoppet af misbrugsgrænsen | Nej |
| `expired` | Linket udløb, før mailen kunne sendes | Nej |

Brevos API-dokumentation nævner headeren `IdempotencyKey`, men beskriver ingen garanti. Vi sender den med, men stoler ikke på den.

Genforsøg kører i serverprocessen hvert 30. sekund, når transporten er `brevo`. Rækken låses i databasen, så flere processer ikke sender samme mail.

## 6. Grænser

- Højst 3 mails pr. type pr. modtager på 15 minutter og 20 pr. døgn.
- Højst 100 mails i timen til adresser uden bekræftet konto. Kan ændres med `EDUARS_MAIL_MAX_NEW_RECIPIENTS_PER_HOUR`. Bekræftede konti rammes ikke af dette loft.
- Velkomst- og sikkerhedsmails er undtaget, så en angriber ikke kan holde en advarsel tilbage.
- Samme link sendes kun én gang, og hver bruger får kun én velkomstmail.

## 7. Hvor ligger linket?

- `mail_outbox.body`, fejltekster og logs får aldrig linket. Logs indeholder heller ikke modtageren.
- Mens en Brevo-mail venter, ligger indholdet krypteret (AES-256-GCM, nøgle afledt af `BETTER_AUTH_SECRET`) i `payload_encrypted`. Det slettes, når mailen er afsluttet.
- Testtransporten skriver hele mailen til en fil i `EDUARS_MAIL_OUTBOX`, som kun ejeren kan læse (`0600`). `/api/mail/preview` læser filen. QA, der før læste linket i databasen, skal bruge filen eller preview.

## 8. DNS-forslag for eduars.com (intet er ændret)

Slået op 28. december 2026 af den session, der bestilte opgaven. Brevos hjælpeside om domæner svarede 403, så alle krav fra Brevo er **ikke verificeret**. Brug de værdier, som Eduars' egen Brevo-konto viser.

| Post | Nu | Forslag | Status |
|---|---|---|---|
| Brevo-kode (TXT) | Ikke undersøgt | Værdien fra Eduars' Brevo-konto | Ikke verificeret |
| DKIM | Ikke undersøgt | Navne og værdier fra Eduars' Brevo-konto | Ikke verificeret |
| SPF (TXT) | `v=spf1 a mx include:_spf.google.com ~all` | Behold den ene post. Kræver Brevo en `include`, skal den ind i **samme** post før `~all` | Kravet er ikke verificeret |
| DMARC | `p=none`, `rua=mailto:dmarc@zebiza.com` | Behold `p=none`, indtil rapporterne viser, at Google og Brevo består. Stram derefter gradvist | Forslag |
| DMARC-rapporter | `eduars.com._report._dmarc.zebiza.com` blev ikke fundet | Enten en TXT-post dér med `v=DMARC1`, eller en `rua`-adresse på eduars.com | Forslag. Den første ændrer zebiza.com og kræver eget GO |

- Opret aldrig en ekstra SPF-post. To poster gør SPF ugyldig, også for Google-mail.
- Poster i Cloudflare til mail skal være "DNS only".
- Ændringerne gælder kun zonen `eduars.com`. Andre Viniko-domæner skal ikke røres.
- Slå kliksporing fra i Eduars' Brevo-konto, hvis det er muligt. Ellers kan login-links blive skrevet om og gå via Brevo. Indstillingen er ikke fundet i den dokumentation, der kunne læses.

## 9. Før rigtig mail

1. Ejeren opretter en separat Brevo-konto til Eduars, verificerer domænet og lægger nøglen uden for Git.
2. Migration 007 køres, **før** den nye kode startes.
3. `EDUARS_MAIL_TRANSPORT=brevo` og `BETTER_AUTH_URL=https://eduars.com` sættes.
4. Ejeren godkender en testmodtager.

Rigtig levering er stadig **BLOCKED / UNVERIFIED**.
