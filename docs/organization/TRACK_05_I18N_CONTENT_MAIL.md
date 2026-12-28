# Spor 5 — Internationalisering (i18n) & Systemmails (Brevo)

**Ansvarlig i nuværende opsætning:** GrokBot / GrokBuild (køres i isolerede worktrees — ingen permanent autonom baggrundsagent).
**Kodeejerskab:** `src/lib/classroom/i18n.ts`, sprogspecifikke route-wrappers, `src/server/mail.server.ts`, `docs/I18N_VERIFICATION_LIST.md`, `docs/P0_3_SYSTEM_MAIL.md`.

## Prioriteret backlog

1. **[P1 — Etape 4]** Redaktionel kvalitetssikring af tysk (`de`), svensk (`sv`) og norsk (`nb`) i `i18n.ts` — fjern danske fallbacks og fejloversættelser. Intet sprog markeres færdigt før redaktionel verifikation.
2. **[P1 — Etape 4]** Tilføj og verificer egne URL-ruter for svensk (`/sv-se/`) og norsk (`/nb-no/`), så URL-sproget styrer alle 5 sprog konsistent.
3. **[P1]** Danske og lokaliserede fejlbeskeder i login/auth (luk Baseline F8: `Email not verified` på brugersproget).
4. **[P0.3 — Blokeret på ejer-input]** Brevo-systemmails i rigtig levering: afventer separat Eduars Brevo API-nøgle, SPF/DKIM på `eduars.com` og godkendt testmodtager. Indtil da holdes lokal/simuleret testtilstand og mailhærdning (retry, fejlhåndtering, leveringsstatus).

## Acceptkriterier

- Automatisk dækningstest bekræfter 0 uønskede danske fallbacks for verificerede sprog.
- Ingen rigtige mails sendes uden eksplicit godkendt testmodtager og ejer-GO.

## Afhængigheder

- Nye UI-nøgler fra Spor 2 og Spor 3 tilføjes samlet i `i18n.ts` for at undgå merge-konflikter.
