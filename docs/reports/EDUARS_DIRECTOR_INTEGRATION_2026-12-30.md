# Director integration 2026-12-30

Branch: `integrate/eduars-20261231-director`

This report covers the first integration wave. It is not a release approval.

## What was merged

The branch started from GrokBuild head `f813a0e`, not the older named `7cfe267`, because later GrokBuild commits already sat on that line.

Merged one track at a time, with typecheck, the full test suite and a production build after each merge:

1. Inventory: `4bc0cda`
2. Claude live privacy and unsaved-work fixes: `8c8c89d`
3. Optional Google/Microsoft login: `7d96cbb`
4. Shared board and seating drag-and-drop: `48abb53`
5. Numio host adapter: `bc3ed5e`

GitHub CI was green for inventory through drag-and-drop. The adapter commit was pushed and CI was still running when this report was written.

## Conflict handling

Conflict-free was not treated as correct.

- Students receive `studentRoom`. Teachers with `x-eduars-teacher-token` receive the full room.
- Classroom mode hides the account label and Teacher Remote.
- SkoleABC claim codes stay out of the URL. Ordinary login keeps the code in memory. Google/Microsoft login copies it to same-tab session storage for the redirect, then returns to `/{locale}/konto/indloes/`.
- OIDC stays off until owner clients exist. No implicit account linking.
- Board and seating keep GrokBuild 390 px readability, lesson overlays and Numio instance persistence, plus shared mouse/touch/keyboard dragging.
- Numio host keeps revision checks and conflict notices, and still reads older saved overlay records.
- Public docs and helper scripts no longer name internal hosts or secret-file paths.

## Local verification on the adapter commit

- `npm run typecheck`: pass
- `npm test`: 2 + 325 pass, 0 fail
- `NODE_ENV=production npm run build`: pass

These results belong to commit `bc3ed5e` only.

## Not done in this wave

- Browser network confirmation of student payloads
- Independent QA
- Merge of the preserved Numio math serving copy
- Realtime load tests at 10 and 25 classes
- Design system, icon licenses and Envato decisions
- End-to-end tool checks on all screens
- Editorial language review
- Command Center status files
- Maturity register update
- RC branch and release plan
- Node 22 upgrade
- Any production, staging, DNS or payment change

## Owner decisions still open

Account deletion scope, separate mail sender and test recipient, DNS/DMARC, production proxy trust, which SkoleABC products grant access, how long student answers are stored, real Google/Microsoft OAuth clients, Envato purchases, and whether the repositories should become private again.
