# Eduars — Permanent Produktmodenhedsregister

**Opdateret:** 29. december 2026 (CET)
**Maskinlæsbar kilde:** `docs/maturity/product-maturity-register.json`
**Branch:** `integrate/grokbuild-phase2-claude-live` | **Commit:** opdateres automatisk ved release/feed-generering | **Releaseklar:** **NEJ**

## Regler (ufravigelige)

1. **Seks kumulative niveauer:** 1 Eksisterer → 2 Fungerer → 3 Husker → 4 Beskytter → 5 Professionelt → 6 Releaseklart. Et højere niveau kan kun tildeles, når alle lavere niveauer er dokumenteret på den konkrete build.
2. **Ingen kunstige færdiggørelsesprocenter:** Der beregnes ingen samlet procent.
3. **Ingen automatisk QA-arv:** En ny build arver aldrig QA-godkendelser fra tidligere builds (heller ikke fra `BxDdgWFU`).
4. **Udviklertest ≠ uafhængig QA:** RC1's 7 browsertests samt de 12 isolerede gæstemigrerings-/onboarding-tests tæller **udelukkende som udviklertests**. Niveau 6 kræver uafhængig QA-godkendelse på den konkrete build.

## Oversigt pr. niveau (ingen procenter)

- Niveau 1 (Eksisterer): **9** moduler
- Niveau 2 (Fungerer — udviklertestet): **10** moduler
- Niveau 3 (Husker): **0** moduler
- Niveau 4 (Beskytter): **0** moduler
- Niveau 5 (Professionelt): **0** moduler
- Niveau 6 (Releaseklart): **0** moduler
- UNVERIFIED (ikke implementeret): **2** moduler
- **Total:** 21 moduler

Spornavne følger ejerens originale fase 2-mission ([`docs/organization/PHASE_2_MISSION_ORIGINAL.md`](../organization/PHASE_2_MISSION_ORIGINAL.md)). Registret vedligeholdes af Director; Spor 6 (Eduars Independent QA & Control Agent) leverer uafhængige QA-kendelser.

## Moduloversigt

| Modul | Spor | Niveau | QA-status | Mangler for næste niveau | Næste konkrete handling |
|---|---|---|---|---|---|
| Konto og login (`konto`) | Spor 1 — Eduars Platform Engineer | 2 | DEVELOPER_TESTED | Uafhængig QA på ny build for niveau 3–6; EDUARS_TRUST_PROXY skal sættes og prøves bag den rigtige proxy. OIDC på `feature/phase2-oidc-login` er ikke med i denne integrationsbranch. | Uafhængig QA af bekræftelse og nulstilling. Afstem kontofiler med OIDC før merge til develop. |
| Tom konto og onboarding (`onboarding`) | Spor 1 — Eduars Platform Engineer + Spor 2 — Eduars Design & UX Agent | 2 | DEVELOPER_TESTED | Uafhængig QA for niveau 3–6; visuelt løft på mobil/tablet/tavle. | Visuelt løft i etape 2 og uafhængig QA. |
| Gæst-til-konto-migrering (`gaestemigrering`) | Spor 1 — Eduars Platform Engineer | 2 | DEVELOPER_TESTED | Uafhængig QA på ny build (inkl. netværksafbrydelse og profilskift) for niveau 3–6. | Medtag i næste uafhængige QA-runde. |
| Klasser og elever (`klasser`) | Spor 1 — Eduars Platform Engineer + Spor 2 — Eduars Design & UX Agent | 2 | DEVELOPER_TESTED | Uafhængig QA på ny build for niveau 3–6 (mobil klasseoprettelse rettet i P1.3). | Afvent uafhængig RC1-QA. |
| Workspace-konflikthåndtering (P0.1) (`konflikthaandtering`) | Spor 1 — Eduars Platform Engineer | 2 | DEVELOPER_TESTED | Omdøb 'Synkroniseringsfejl'-label til klar dansk konflikttekst; uafhængig QA for niveau 3–6. | Ret synlig konfliktlabel i state.tsx og kør uafhængig QA. |
| Lærer-dashboard (Teacher Studio) (`dashboard`) | Spor 2 — Eduars Design & UX Agent | 2 | DEVELOPER_TESTED | Uafhængig QA på alle seks skærmstørrelser (390 px til 4K) samt sprogkontrol. | Uafhængig QA af fase 2-dashboard og desktop-topbar (60+ tegns e-mail). |
| Værktøjsbibliotek (Tool Hub) (`bibliotek`) | Spor 2 — Eduars Design & UX Agent | 2 | DEVELOPER_TESTED | Uafhængig QA på 6 skærmstørrelser og redaktionel sproggennemgang af de/sv/nb. | Uafhængig QA af fase 2-bibliotek med 29 originale SVG-illustrationer. |
| Eduars Board (Tavle) (`tavle`) | Spor 3 — Eduars Teaching Tools Agent | 1 | DEVELOPER_TESTED | Professionel drag & drop/resize/touch; uafhængig QA på 1080p og 4K tavler. | Etape 2: professionel Eduars Board med drag & drop. |
| Klasseplan / Siddepladser (`pladsplan`) | Spor 3 — Eduars Teaching Tools Agent | 1 | UNVERIFIED_ON_DEVELOP | Professionel drag & drop af elever og borde; uafhængig QA. | Etape 2: professionel klasseplan med drag & drop. |
| Grupper og grupperegler (`grupper`) | Spor 3 — Eduars Teaching Tools Agent | 2 | DEVELOPER_TESTED | Uafhængig QA på ny build; adaptivt layout fra archive/design. | Integrer adaptivt layout og kør uafhængig QA. |
| Stationsplan (P0.4) (`stationsplan`) | Spor 3 — Eduars Teaching Tools Agent | 2 | DEVELOPER_TESTED | Uafhængig QA på ny build for niveau 3–6. | Afvent uafhængig RC1-QA. |
| Tidstager (`tidstager`) | Spor 3 — Eduars Teaching Tools Agent | 1 | UNVERIFIED_ON_DEVELOP | Adaptivt layout og Classroom Mode-læsbarhed på 1080p/4K; uafhængig QA. | Etape 2: integrer adaptivt layout og tavle-QA. |
| Normalsider (2400 / 1300) (`normalsider`) | Spor 3 — Eduars Teaching Tools Agent | 2 | DEVELOPER_TESTED | Uafhængig QA på ny build for niveau 3–6. | Medtag i uafhængig QA. |
| Tjeklister, videoforløb & Brain Break-favoritter (P1.5) (`vaerktoejspersistens`) | Spor 1 — Eduars Platform Engineer + Spor 3 — Eduars Teaching Tools Agent | 2 | DEVELOPER_TESTED | Uafhængig QA på ny build for niveau 3–6. | Afvent uafhængig RC1-QA. |
| Live-rum (skriveræs, quiz, væg, lektion) (P0.5) (`live_rum`) | Spor 4 — Eduars Realtime & Numio Agent | 2 | DEVELOPER_TESTED | Udviklertestet på integrationsbranchen: elev så lærerens næste spørgsmål. Ikke uafhængigt QA-godkendt. 50 klasser og drift bag proxy er ikke genmålt. | Uafhængig QA af live-levering og join-grænser. |
| Systemmails / Brevo (P0.3) (`systemmails`) | Spor 1 — Eduars Platform Engineer | 1 | DEVELOPER_TESTED | Rigtig levering er blokeret: separat Eduars Brevo API-nøgle, DNS på eduars.com og godkendt testmodtager. | Ejeren opretter Brevo-konto, godkender DNS og vælger testmodtager. |
| Internationalisering (da / en / de / sv / nb) (`i18n`) | Spor 5 — Eduars Internationalization Agent | 1 | DEVELOPER_TESTED | Redaktionel QA af de/sv/nb; egne URL-ruter for /sv-se/ og /nb-no/; uafhængig QA. | Etape 4: redaktionel oversættelses-QA og sv/nb-ruter. |
| Classroom Mode & Student Mode (`classroom_student_mode`) | Spor 2 — Eduars Design & UX Agent + Spor 4 — Eduars Realtime & Numio Agent | 1 | UNVERIFIED_ON_DEVELOP | 1080p/4K tavletest, privatlivsbeskyttelse af lærerdata i præsentationstilstand, uafhængig QA. | Etape 2: tavle-QA og privatlivstjek. |
| Teacher Remote (`teacher_remote`) | Spor 4 — Eduars Realtime & Numio Agent | UNVERIFIED | undefined | Ikke implementeret endnu. | Arkitekturafklaring efter realtime-belastningstest. |
| Institutionsadmin, Entitlements & SkoleABC-integration (`institutioner_skoleabc`) | Spor 1 — Eduars Platform Engineer | 1 | DEVELOPER_TESTED | Indløsningssiden åbner i udviklerbrowser. Pluginet er ikke installeret i WooCommerce. Webhook kræver stadig signatur. Ikke uafhængigt QA-godkendt. | Ejeren vælger produkter og giver GO til at afprøve afsenderen på en testkopi af webshoppen. |
| Dyb Numio-integration (`numio_integration`) | Spor 4 — Eduars Realtime & Numio Agent | UNVERIFIED | undefined | Integrationsplan og fælles session/opgavedeling ikke implementeret. | Etape 3: udarbejd konkret integrationsplan. |
