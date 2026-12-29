# Eduars OIDC Login Architecture & Configuration (Google & Microsoft Entra ID)

## 1. Architecture Overview

Eduars uses Better Auth (`src/server/auth.server.ts`) with a hardened server-side OIDC plugin (`src/server/oidc.server.ts`) that registers Google and Microsoft Entra ID **only** when their environment variables are configured. When unconfigured, login and account pages keep their exact pre-OIDC behavior (no OIDC buttons, no "Tilknyttede logins" panel, existing SSO note preserved).

- **Flow**: OAuth 2.0 Authorization Code Flow with **PKCE (`S256`)**, **`state`**, **`nonce`**, and server-side **`RS256` ID-token validation** via `jose` against provider JWKS.
- **Scopes**: Strictly `openid email profile` only (`disableDefaultScope: true`). No `User.Read`, no `offline_access`, no calendar/drive/mail permissions.
- **Provider Subjects**:
  - Google: immutable `sub`.
  - Microsoft: composite `${tid}:${oid}` (tenant ID + object ID).
- **Token & Profile Hygiene**:
  - OIDC `accessToken`, `refreshToken`, `idToken` and expiry fields are stripped before DB insert/update (zero provider tokens stored).
  - External Google profile picture URLs (`picture`) are not stored.
  - `src/server/oidc.server.ts` is server-only and verified absent from `.output/public/`.
- **Microsoft Hardening**:
  - `MICROSOFT_OAUTH_TENANT_ID` accepts **only** `common`, `organizations`, `consumers`, or a tenant GUID (rejects domains, slashes, path traversal).
  - Token `iss` must equal `https://login.microsoftonline.com/${tid}/v2.0`; when the matched JWK in Microsoft's multi-tenant JWKS declares an `issuer` claim, it is also bound to `tid`/`iss`.
- **Rate Limits & Redirect Safety**:
  - IP rate limits in `src/server/auth-guard.server.ts` cover `/sign-in/social` (60/min), `/link-social` (30/min), `/unlink-account` (30/min), and `/callback/:id` (120/min).
  - `callbackURL`, `errorCallbackURL`, and `newUserCallbackURL` are restricted to safe relative paths or exact `BETTER_AUTH_URL` origin.
  - OIDC errors carry `?oidc=1` on `errorCallbackURL` so OIDC failures show OIDC error copy instead of "link expired".

## 2. Account Linking & Security Model

- **Existing login, users, workspaces and entitlements are preserved**: `user.id` is never changed or duplicated on linking.
- **No implicit linking (`disableImplicitLinking: true`)**: An unlinked Google or Microsoft login matching an existing Eduars email is rejected with `error=account_not_linked`. Teachers sign in with their existing method and explicitly link Google/Microsoft on `/konto/` (`allowDifferentEmails: true`, `requireLocalEmailVerified: true`).
- **Scoped session freshness**: Linking (`/link-social`) and unlinking (`/unlink-account`) require a fresh session (<= 15 minutes). Global `session.freshAge` remains Better Auth's 24-hour default so existing sensitive actions such as account deletion are unaffected.
- **Reverse pre-account takeover / nOAuth protection**:
  - Microsoft email verification trusts **only** a positive `xms_edov` claim (Email Domain Owner Verified). `email_verified` and `verified_primary_email` fallbacks are not trusted.
  - New OIDC sign-ups with an unverified email (e.g. Microsoft without `xms_edov=1`, or Google with `email_verified !== true`) are **rejected outright** (`error=oidc_email_not_verified`) — no user row, account row, or session is created.
  - **Who is affected**: Teachers whose Microsoft tenant omits `xms_edov` (for example B2B guest accounts, unverified custom domains, or accounts where Microsoft does not emit `xms_edov=1`). They see a clear message instructing them to sign up or sign in with Eduars email (password or one-time link) first, and then click "Tilknyt Microsoft" on `/konto/`.
  - **Defense-in-depth**: If an unverified account in DB ever holds a pre-verification OIDC link, proving mailbox ownership via email verification (`/verify-email`), magic link (`/magic-link/verify`), or password reset (`/reset-password`) removes all pre-verification OIDC links and revokes pre-existing sessions. Already-verified users keep their linked OIDC accounts.
  - **Invitations & entitlements**: Organization invitations (`org.server.ts`) require `emailVerified = true` before acceptance; entitlements (`entitlements.server.ts`) are keyed strictly by `userId`.
- **Magic-link-only and OIDC-only users**:
  - **Magic-link-only user** (0 rows in `account`): Can explicitly link Google or Microsoft from `/konto/` (creating 1 row in `account`). Because `allowUnlinkingAll: false`, that sole linked `account` row cannot be unlinked until another account row (second OIDC provider or password) exists.
  - **OIDC-only user** (1 OIDC row, no `credential` password row): Can delete their account via `/konto/` (`authClient.deleteUser()`, no password required within the 24-hour default `freshAge`), and can recover access via Magic Link (`/konto/` -> engangslink) while they control the email address.

## 3. Exact Redirect URIs

Create **separate** OAuth clients / app registrations for staging and production.

### Production (`BETTER_AUTH_URL=https://eduars.com`)
Verified directly from `handleAuthRequest` with `BETTER_AUTH_URL=https://eduars.com`:
- **Google**: `https://eduars.com/api/auth/callback/google`
- **Microsoft**: `https://eduars.com/api/auth/callback/microsoft`

### Staging (recommended consistent pair: `BETTER_AUTH_URL=http://localhost:4188`)
- **Google**: `http://localhost:4188/api/auth/callback/google`
- **Microsoft**: `http://localhost:4188/api/auth/callback/microsoft`

**Important staging note**:
- Frozen staging on `evo` currently runs with `BETTER_AUTH_URL=http://127.0.0.1:4188` and has no public HTTPS hostname (frozen staging has **not** been modified).
- Per official Google OAuth 2.0 Web Server docs, localhost and loopback IP (`127.0.0.1`) are exempt from HTTPS. Per official Microsoft Entra ID `reply-url` docs, `http://localhost` is supported directly in the portal UI for Web apps, whereas `http://127.0.0.1` over plain HTTP requires manually editing `replyUrlsWithType` in the application manifest.
- Using `http://localhost:4188` gives one clean, consistent staging pair for both providers. Before testing OIDC against staging (after owner approval / unfreeze), set staging `BETTER_AUTH_URL=http://localhost:4188` and access it from your browser over a local SSH tunnel (`ssh -L 4188:127.0.0.1:4188 evo`).

## 4. Environment Variables & Secure Server Configuration Locations

| Variable | Secret? | Required for | Example / Value |
|---|---|---|---|
| `BETTER_AUTH_URL` | No | Always | `https://eduars.com` (prod) / `http://localhost:4188` (staging OIDC) |
| `GOOGLE_OAUTH_CLIENT_ID` | No | Google | From Google Cloud Console |
| `GOOGLE_OAUTH_CLIENT_SECRET` | **Yes** | Google | From Google Cloud Console |
| `MICROSOFT_OAUTH_CLIENT_ID` | No | Microsoft | Application (client) ID from Entra ID |
| `MICROSOFT_OAUTH_CLIENT_SECRET` | **Yes** | Microsoft | Client secret **Value** from Entra ID |
| `MICROSOFT_OAUTH_TENANT_ID` | No | Optional (default `common`) | `common` (school/work + personal), `organizations`, `consumers`, or tenant GUID |

### Secure Server Config File Locations
- **Staging (`evo`)**: `/etc/eduars-staging/app.env` — owner `root:root`, mode `0600`, loaded by `eduars-platform-staging.service` via `EnvironmentFile=/etc/eduars-staging/app.env`.
- **Production (`ms-a2` / `10.0.0.11`)**: `eduars-com-ssr.service` currently has no `EnvironmentFile=`. Recommended single location: `/etc/eduars-prod/app.env` — owner `root:root`, mode `0600`, loaded via `EnvironmentFile=/etc/eduars-prod/app.env` in `eduars-com-ssr.service` (systemd reads `EnvironmentFile` as `root` before dropping privileges, so group readability is unnecessary).

## 5. Exact Console Configuration Values

### Google Cloud Console (Project: `eduars-519213`)
1. **Google Auth Platform -> Branding**:
   - App name: `Eduars`
   - User support email & Developer contact email: Torben's admin email
   - Authorized domain (prod): `eduars.com`
2. **Google Auth Platform -> Audience**:
   - User type: **External** (use Testing with test users during staging; publish to Production when ready).
3. **Google Auth Platform -> Data Access -> Scopes**:
   - `openid`
   - `.../auth/userinfo.email`
   - `.../auth/userinfo.profile`
   - Do not add any other scopes.
4. **Google Auth Platform -> Clients -> Create OAuth client** (create two separate clients):
   - Application type: **Web application**
   - **Production client** (e.g. `Eduars Production Web`):
     - Authorized redirect URI: `https://eduars.com/api/auth/callback/google`
     - Authorized JavaScript origins: *(leave empty — not needed for server-side Authorization Code Flow)*
   - **Staging client** (e.g. `Eduars Staging Web`):
     - Authorized redirect URI: `http://localhost:4188/api/auth/callback/google`
     - Authorized JavaScript origins: *(leave empty)*

### Microsoft Entra ID (Create two separate App registrations)
1. **App registrations -> New registration**:
   - Name: `Eduars Production` (prod) and `Eduars Staging` (staging)
   - Supported account types: **Accounts in any organizational directory (Any Microsoft Entra ID tenant - Multitenant) and personal Microsoft accounts (e.g. Skype, Xbox)** *(matches `MICROSOFT_OAUTH_TENANT_ID=common`)*
   - Redirect URI:
     - Platform: **Web**
     - Production URI: `https://eduars.com/api/auth/callback/microsoft`
     - Staging URI: `http://localhost:4188/api/auth/callback/microsoft`
2. **Authentication -> Implicit grant and hybrid flows**:
   - Access tokens: **OFF** (unchecked)
   - ID tokens: **OFF** (unchecked)
3. **API permissions**:
   - Add delegated OpenID permissions: `openid`, `email`, `profile`
   - **Remove** default `Microsoft Graph -> User.Read`
4. **Token configuration & Manifest**:
   - In **Token configuration** -> Add optional claim -> **ID** -> select `email`.
   - In **Manifest** (Microsoft Graph app manifest), add `xms_edov` under `optionalClaims.idToken` (Entra ID does not list `xms_edov` in the Token Configuration UI checklist by default):
     ```json
     "optionalClaims": {
       "idToken": [
         { "name": "email", "essential": false },
         { "name": "xms_edov", "essential": false }
       ]
     }
     ```
5. **Certificates & secrets -> Client secrets -> New client secret**:
   - Copy the secret **Value** (not Secret ID) -> `MICROSOFT_OAUTH_CLIENT_SECRET`.
   - Copy **Application (client) ID** from Overview -> `MICROSOFT_OAUTH_CLIENT_ID`.
