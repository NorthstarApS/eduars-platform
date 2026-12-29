# Eduars OIDC Login Architecture (Google OAuth 2.0 & Microsoft Entra ID)

Status: Implemented & verified on `feature/phase2-oidc-login` (isolated on `evo`, not merged to `develop` or `main`).

## 1. Existing Authentication Architecture

Eduars uses **Better Auth 1.7.32** on TanStack Start / Nitro with PostgreSQL 16 (`user`, `session`, `account`, `verification` tables):
- Entry point: `src/routes/api/auth/$.ts` -> `handleAuthRequest` in `src/server/auth.server.ts`.
- Existing methods: Email + password (email verification required, password reset via fragment token), Magic Link (hashed token, 5 min expiry).
- Custom rate limiting: `src/server/auth-guard.server.ts` replaces Better Auth's built-in limiter so schools behind a shared NAT IP do not lock each other out.
- Authoritative teaching data: `workspaces.owner_user_id` + `workspace_snapshots.state`.
- Entitlements: `entitlements` table (`subject_type = 'user'`, `subject_id = user.id`), including `skoleabc_access` via `src/server/skoleabc.server.ts`.

## 2. Audit of Better Auth 1.7.32 Built-in Providers & Hardening Applied

Inspecting the installed `@better-auth/core` and `better-auth` 1.7.32 source revealed four gaps in the default `socialProviders.google` and `socialProviders.microsoft` definitions:
1. Neither built-in provider set `requiresIdTokenNonce: true`, so no OIDC `nonce` was generated, sent, or verified.
2. During Authorization Code callback (`exchangeOAuthCallback` -> `getUserInfo`), both built-in providers called `decodeJwt(token.idToken)` without verifying the ID token signature against JWKS or validating `iss`, `aud`, `exp`, or `nonce`.
3. Better Auth's built-in Microsoft provider defaulted to scopes `["openid", "profile", "email", "User.Read", "offline_access"]`, called Microsoft Graph for profile photos, used `oid` without `tid` as `accountSubject`, and did not check `xms_edov`.
4. Better Auth stores provider `accessToken` / `refreshToken` / `idToken` in `account` by default.

### What `src/server/oidc.server.ts` + `eduarsOidcPlugin()` Enforces

Using Better Auth's `OAuthProvider` contract and `jose` 6.3.1:
- **Authorization Code Flow** (`response_type=code`) with **PKCE S256** (`code_challenge_method=S256`, 128-char verifier stored hashed in `verification`).
- **State**: cryptographically random, single-use, 10-minute expiry, stored hashed + state cookie verification.
- **Nonce**: `requiresIdTokenNonce: true` -> 32-char cryptographic `nonce` bound to server state, sent in authorize URL, and strictly matched against ID token `nonce` claim on callback.
- **Server-side ID Token Validation (`jose.jwtVerify` + `createRemoteJWKSet`)**:
  - Pinned algorithm `RS256` (never trusts token header `alg`).
  - Signature verified against Google JWKS (`https://www.googleapis.com/oauth2/v3/certs`) or Microsoft JWKS (`https://login.microsoftonline.com/<tenant>/discovery/v2.0/keys`).
  - Required claims: `iss`, `sub`, `aud`, `exp`, `iat`; 30 s clock tolerance; max token age `1h`.
  - `aud` matched against configured client ID (plus `azp` check for multi-audience Google tokens).
  - **Google `iss`**: `https://accounts.google.com` or `accounts.google.com`.
  - **Microsoft multi-tenant `iss`**: validates non-empty `tid` and `oid`, requires `iss === "https://login.microsoftonline.com/<tid>/v2.0"`, and enforces tenant class restriction (`common`, `organizations`, `consumers`, or a specific tenant GUID).
- **Minimal Scopes**: strictly `openid email profile` for both providers. No `User.Read`, no `offline_access`, no Microsoft Graph API calls.
- **Immutable Identity Keys (`account.accountId`)**:
  - Google: `sub`.
  - Microsoft: `<tid>:<oid>`. Mutable `email` / `upn` is never used as identity key.
- **Zero Provider Token Storage**: `databaseHooks.account.create.before` and `update.before` null out `accessToken`, `refreshToken`, `idToken`, and their expiry timestamps for `google` and `microsoft`.
- **Rate Limits & Open Redirect Protection**: `auth-guard.server.ts` covers `/sign-in/social`, `/link-social`, `/unlink-account`, `/callback/google`, and `/callback/microsoft`. `hooks.before` validates `callbackURL`, `errorCallbackURL`, and `newUserCallbackURL` via `isSafeRedirectUrl` (blocking external URLs, `//evil.example`, and `/\\evil.example`).
- **Safe Logging**: `src/server/redact.ts` strips `code`, `state`, `nonce`, `code_verifier`, `id_token`, `access_token`, `refresh_token`, `client_secret`, and JWTs.
- **Feature Flagging**: providers are enabled only when their env vars are configured. Without them, zero OIDC buttons render and app behavior is unchanged.
- **No Schema Migration Required**: uses Better Auth's existing `account` table.

## 3. Secure Account Linking Policy

- `accountLinking.disableImplicitLinking: true`: an unlinked Google or Microsoft login NEVER auto-links to an existing local account by email.
  - Protects against **Microsoft nOAuth** (unverified mutable `email` claims in Entra ID).
  - Protects against **pre-account takeover** (attacker pre-registering victim's email with an unverified password).
  - Does **not** silently create a duplicate account; redirects to `/$locale/konto/?error=account_not_linked` and instructs the teacher to sign in with their existing method and link the provider on the account page.
- **Microsoft `xms_edov`**: Microsoft `email` is treated as verified (`emailVerified: true`) only when `xms_edov` is truthy (or explicit verified claim without falsy `xms_edov`). Default is `emailVerified: false`.
- **Explicit Linking (`/$locale/konto/`)**: signed-in teachers can link Google or Microsoft via `POST /api/auth/link-social` (`allowDifferentEmails: true` so school email and personal Eduars email can be linked to the same `user.id`). Workspaces, saved materials, and entitlements remain attached to the existing `user.id`.
- **No Auto-Merge**: linking an OIDC identity already owned by another Eduars user is rejected (`account_already_linked_to_different_user`).
- **Safe Unlinking**: requires a fresh session (`freshAge: 15 min`) and refuses to unlink the last remaining login method (`allowUnlinkingAll: false` -> `FAILED_TO_UNLINK_LAST_ACCOUNT`).

## 4. Exact Redirect URIs

Callback path format: `${BETTER_AUTH_URL}/api/auth/callback/<provider>`.

### Production (`https://eduars.com`)
- Google: `https://eduars.com/api/auth/callback/google`
- Microsoft: `https://eduars.com/api/auth/callback/microsoft`

*(Verified read-only on `10.0.0.11`: `https://eduars.com/` serves HTTP 200; `https://www.eduars.com/` currently returns Cloudflare 526. Use apex `https://eduars.com` as `BETTER_AUTH_URL`.)*

### Frozen Staging on `evo` (currently local-only)
- Configured `BETTER_AUTH_URL` in `/etc/eduars-staging/app.env`: `http://127.0.0.1:4188` (no public HTTPS reverse proxy configured on `evo`).
- Local loopback redirect URIs:
  - Google: `http://127.0.0.1:4188/api/auth/callback/google` *(note: Google Cloud Console accepts `http://localhost:4188/...` or `http://127.0.0.1:4188/...` for loopback testing, whereas Microsoft Entra ID accepts `http://localhost:4188/api/auth/callback/microsoft` for loopback — if staging is later exposed on a dedicated HTTPS hostname such as `https://staging.eduars.com`, register `https://<staging-host>/api/auth/callback/google` and `https://<staging-host>/api/auth/callback/microsoft` and update `BETTER_AUTH_URL` to match).*

## 5. Environment Variables & Secure Server Config Locations

| Variable | Secret? | Required to enable provider | Example / Default |
|---|---|---|---|
| `BETTER_AUTH_URL` | No | Always | `https://eduars.com` (prod) / `http://127.0.0.1:4188` (staging) |
| `GOOGLE_OAUTH_CLIENT_ID` | No | Google | From Google Cloud Console |
| `GOOGLE_OAUTH_CLIENT_SECRET` | **Yes** | Google | From Google Cloud Console |
| `MICROSOFT_OAUTH_CLIENT_ID` | No | Microsoft | Application (client) ID from Entra ID |
| `MICROSOFT_OAUTH_CLIENT_SECRET` | **Yes** | Microsoft | Client secret Value from Entra ID |
| `MICROSOFT_OAUTH_TENANT_ID` | No | Optional (default `common`) | `common` (school + personal) or `organizations` (school/work only) |

### Secure Config File Locations
- **Staging (`evo`)**: `/etc/eduars-staging/app.env` (already referenced by `eduars-platform-staging.service` via `EnvironmentFile=/etc/eduars-staging/app.env`, owner `root:root`, permissions `0600`).
- **Production (`ms-a2` / `10.0.0.11`)**: `eduars-com-ssr.service` currently has **no** `EnvironmentFile=` (it runs the Dec 20 release as `User=Northstar`, `Group=www-data`). Recommended secure location when deploying the Phase 2 platform: `/etc/eduars-prod/app.env` (owned `root:Northstar`, mode `0640`) or `/mnt/webdata/www/eduars.com/private/app.env` (owned `Northstar:Northstar`, mode `0600`), referenced via `EnvironmentFile=` in `eduars-com-ssr.service`.
