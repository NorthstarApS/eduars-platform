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
