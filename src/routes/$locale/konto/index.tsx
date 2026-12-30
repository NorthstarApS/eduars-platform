import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { accountTexts, authErrorText, langFromLocale, oidcCallbackErrorText } from "../../../lib/account-texts";
import { authClient } from "../../../lib/auth-client";
import { exportTeacherData, getPlatformSession } from "../../../lib/platform-api";
import { localePath, type Locale } from "../../../lib/site";
import { clearClassroomLocal, loadState } from "../../../lib/classroom/storage";
import { CLAIM_RETURN, pathAfterLogin, stashClaimForRedirect } from "../../../lib/skoleabc-claim";
import { messages } from "../../../lib/classroom/i18n";
import type { UiLang } from "../../../lib/classroom/themes";

export const Route = createFileRoute("/$locale/konto/")({
  component: AccountPage,
});

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.71-1.57 2.68-3.89 2.68-6.62Z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.81.54-1.84.86-3.04.86-2.34 0-4.33-1.58-5.04-3.71H.95v2.33A9 9 0 0 0 9 18Z" />
      <path fill="#FBBC05" d="M3.96 10.71A5.41 5.41 0 0 1 3.68 9c0-.59.1-1.17.28-1.71V4.96H.95A9 9 0 0 0 0 9c0 1.45.35 2.82.95 4.04l3.01-2.33Z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .95 4.96l3.01 2.33C4.67 5.16 6.66 3.58 9 3.58Z" />
    </svg>
  );
}

function MicrosoftMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
      <rect x="1" y="1" width="7.5" height="7.5" fill="#F25022" />
      <rect x="9.5" y="1" width="7.5" height="7.5" fill="#7FBA00" />
      <rect x="1" y="9.5" width="7.5" height="7.5" fill="#00A4EF" />
      <rect x="9.5" y="9.5" width="7.5" height="7.5" fill="#FFB900" />
    </svg>
  );
}

function AccountPage() {
  const { locale } = Route.useParams();
  const [uiLang, setUiLang] = useState<UiLang>(langFromLocale(locale));
  const t = messages(uiLang).auth;
  const a = accountTexts(uiLang);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [mode, setMode] = useState<"login" | "register" | "magic" | "reset">("login");
  const [message, setMessage] = useState<string | null>(null);
  const [linkMessage, setLinkMessage] = useState<string | null>(null);
  const [canResend, setCanResend] = useState(false);
  const [memberMessage, setMemberMessage] = useState<string | null>(null);
  const [verifyUrl, setVerifyUrl] = useState<string | null>(null);
  const [session, setSession] = useState<Awaited<ReturnType<typeof getPlatformSession>> | null>(null);
  const [ready, setReady] = useState(false);
  const [after, setAfter] = useState<string | null>(null);
  const navigate = useNavigate();
  const [orgName, setOrgName] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [shareTitle, setShareTitle] = useState("");
  const [orgs, setOrgs] = useState<Array<{ id: string; name: string; role: string; kind?: string }>>([]);
  const schoolOrg = orgs.find((org) => org.kind === "school") ?? null;
  const [shared, setShared] = useState<Array<{ id: string; title: string }>>([]);

  async function refresh() {
    setSession(await getPlatformSession());
    setReady(true);
    try {
      const res = await fetch("/api/orgs");
      if (res.ok) {
        const data = (await res.json()) as { orgs?: Array<{ id: string; name: string; role: string; kind?: string }> };
        setOrgs(data.orgs ?? []);
        const first = data.orgs?.find((org) => org.kind === "school");
        if (first) {
          const sharedRes = await fetch(`/api/orgs?orgId=${encodeURIComponent(first.id)}`);
          if (sharedRes.ok) {
            const sharedData = (await sharedRes.json()) as { resources?: Array<{ id: string; title: string }> };
            setShared(sharedData.resources ?? []);
          }
        }
      }
    } catch {
      /* org list is optional on first paint */
    }
  }

  /** Test environments only: the endpoint is closed in production and only answers for example.test. */
  async function showLocalLink() {
    const preview = await fetch(`/api/mail/preview?email=${encodeURIComponent(email)}`);
    if (preview.ok) setVerifyUrl(((await preview.json()) as { verifyUrl?: string | null }).verifyUrl ?? null);
  }

  useEffect(() => {
    // Mail and OIDC callbacks return here with a result in the query string.
    const params = new URLSearchParams(window.location.search);
    const texts = accountTexts(langFromLocale(locale));
    const err = params.get("error");
    const isOidc = params.has("oidc");
    if (err) {
      const text = isOidc ? oidcCallbackErrorText(err, texts) : texts.linkExpired;
      setMessage(text);
      if (isOidc) setLinkMessage(text);
    } else if (params.has("tilknyttet")) {
      setLinkMessage(texts.linkedSuccess);
    } else if (params.has("bekraeftet")) {
      setMessage(texts.verified);
    } else if (params.get("videre") === CLAIM_RETURN) {
      setMessage(texts.claimSignIn);
    }
    if (params.has("nulstil")) setMode("reset");
    if (params.has("videre")) setAfter(pathAfterLogin(locale, params.get("videre")));
    if (params.size) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, [locale]);

  useEffect(() => {
    setUiLang(langFromLocale(locale));
    void refresh();
  }, [locale]);

  // Redeeming a SkoleABC code sends the teacher here to sign in, and back again afterwards.
  useEffect(() => {
    if (after && session?.user) void navigate({ to: after, replace: true });
  }, [after, session, navigate]);

  const accountUrl = localePath(locale as Locale, "/konto/");
  const verifiedUrl = `${accountUrl}?bekraeftet=1${after ? `&videre=${CLAIM_RETURN}` : ""}`;
  const linkedUrl = `${accountUrl}?tilknyttet=1`;
  const oidcErrorUrl = `${accountUrl}?oidc=1`;
  const oidcReturnUrl = after ? `${accountUrl}?videre=${CLAIM_RETURN}` : accountUrl;
  const enabledProviders = session?.enabledProviders ?? [];
  const linkedAccounts = session?.linkedAccounts ?? [];

  function providerLabel(providerId: string): string {
    if (providerId === "google") return a.providerGoogle;
    if (providerId === "microsoft") return a.providerMicrosoft;
    if (providerId === "credential") return a.providerCredential;
    return providerId;
  }

  async function startOidcSignIn(provider: "google" | "microsoft") {
    setMessage(null);
    stashClaimForRedirect();
    const res = await authClient.signIn.social({
      provider,
      callbackURL: oidcReturnUrl,
      errorCallbackURL: oidcErrorUrl,
    });
    if (res.error) setMessage(authErrorText(res.error, a));
  }

  async function startOidcLink(provider: "google" | "microsoft") {
    setLinkMessage(null);
    const res = await authClient.linkSocial({
      provider,
      callbackURL: linkedUrl,
      errorCallbackURL: oidcErrorUrl,
    });
    if (res.error) setLinkMessage(authErrorText(res.error, a));
  }

  async function unlinkProvider(accountId: string) {
    setLinkMessage(null);
    const res = await authClient.unlinkAccount({ accountId });
    if (res.error) {
      setLinkMessage(authErrorText(res.error, a));
      return;
    }
    setLinkMessage(a.unlinkedSuccess);
    await refresh();
  }

  if (!ready) {
    return (
      <main className="wrap section">
        <h1>{t.title}</h1>
        <p>{t.loading}</p>
      </main>
    );
  }

  if (session?.user) {
    const linkedProviderIds = new Set(linkedAccounts.map((acc) => acc.providerId));
    const linkedOidcAccounts = linkedAccounts.filter((acc) => acc.providerId === "google" || acc.providerId === "microsoft");
    const linkableProviders = enabledProviders.filter((p) => !linkedProviderIds.has(p));
    const canUnlink = linkedAccounts.length > 1;
    const showLinkedPanel = enabledProviders.length > 0 || linkedOidcAccounts.length > 0;

    return (
      <main className="wrap section">
        <h1>{t.title}</h1>
        <p>{t.signedIn.replace("{email}", session.user.email).replace("{roles}", session.roles.join(", "))}</p>
        <p>{t.verified.replace("{value}", session.user.emailVerified ? t.yes : t.no)}</p>
        <p>{t.entitlements.replace("{sources}", session.entitlements.sources.join(", "))}</p>
        <div className="actions">
          <Link className="btn" to={localePath(locale as Locale, "/klasse/")}>
            {t.continueClass}
          </Link>
          <Link className="btn quiet" to={localePath(locale as Locale, "/konto/indloes/")}>
            {a.claimLink}
          </Link>
          <button
            className="btn quiet"
            type="button"
            onClick={async () => {
              const data = await exportTeacherData();
              const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
              const url = URL.createObjectURL(blob);
              const anchor = document.createElement("a");
              anchor.href = url;
              anchor.download = "eduars-eksport.json";
              anchor.click();
            }}
          >
            {t.export}
          </button>
          <button
            className="btn quiet"
            type="button"
            onClick={async () => {
              await authClient.signOut();
              clearClassroomLocal();
              await refresh();
            }}
          >
            {t.logout}
          </button>
          <button
            className="btn quiet"
            type="button"
            onClick={async () => {
              await authClient.revokeSessions();
              await authClient.signOut();
              clearClassroomLocal();
              await refresh();
            }}
          >
            {t.logoutAll}
          </button>
          <button
            className="btn quiet"
            type="button"
            onClick={async () => {
              if (!confirm(t.deleteConfirm)) return;
              await authClient.deleteUser();
              await refresh();
            }}
          >
            {t.delete}
          </button>
        </div>

        {showLinkedPanel ? (
        <section className="panel oidc-panel" aria-labelledby="linked-logins-heading">
          <h2 id="linked-logins-heading">{a.linkedLoginsTitle}</h2>
          <p className="muted">{a.linkedLoginsBody}</p>
          <ul className="oidc-account-list">
            {linkedAccounts.map((acc) => (
              <li key={acc.id} className="oidc-account-row">
                <span className="oidc-account-name">
                  {acc.providerId === "google" ? <GoogleMark /> : null}
                  {acc.providerId === "microsoft" ? <MicrosoftMark /> : null}
                  <strong>{providerLabel(acc.providerId)}</strong>
                </span>
                {acc.providerId === "google" || acc.providerId === "microsoft" ? (
                  <button
                    className="btn quiet"
                    type="button"
                    disabled={!canUnlink}
                    title={!canUnlink ? a.cannotUnlinkLast : undefined}
                    onClick={() => void unlinkProvider(acc.id)}
                  >
                    {a.unlinkProvider}
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
          {!canUnlink && linkedAccounts.some((acc) => acc.providerId === "google" || acc.providerId === "microsoft") ? (
            <p className="muted">{a.cannotUnlinkLast}</p>
          ) : null}
          {linkableProviders.length > 0 ? (
            <div className="actions">
              {linkableProviders.includes("google") ? (
                <button className="btn quiet oidc-btn" type="button" onClick={() => void startOidcLink("google")}>
                  <GoogleMark />
                  <span>{a.linkGoogle}</span>
                </button>
              ) : null}
              {linkableProviders.includes("microsoft") ? (
                <button className="btn quiet oidc-btn" type="button" onClick={() => void startOidcLink("microsoft")}>
                  <MicrosoftMark />
                  <span>{a.linkMicrosoft}</span>
                </button>
              ) : null}
            </div>
          ) : null}
          {linkMessage ? <p role="status">{linkMessage}</p> : null}
        </section>
        ) : null}

        <section className="note">
          <h2>{t.org}</h2>
          <p>{t.orgBody}</p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch("/api/orgs", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ action: "create", name: orgName }),
              });
              setOrgName("");
              await refresh();
            }}
          >
            <input value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder={t.schoolName} />
            <button className="btn" type="submit">
              {t.createOrg}
            </button>
          </form>
          <ul>
            {orgs.map((org) => (
              <li key={`${org.id}-${org.role}`}>
                {org.name} · {org.role}
              </li>
            ))}
          </ul>
          {schoolOrg ? (
            <>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await fetch("/api/orgs", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ action: "add-member", orgId: schoolOrg.id, email: memberEmail }),
                  });
                  setMemberMessage(res.ok ? a.memberAdded : a.memberFailed);
                  setMemberEmail("");
                  await refresh();
                }}
              >
                <input value={memberEmail} onChange={(e) => setMemberEmail(e.target.value)} placeholder={t.teacherEmail} />
                <button className="btn" type="submit">
                  {t.addTeacher}
                </button>
                {memberMessage ? <p role="status">{memberMessage}</p> : null}
              </form>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await fetch("/api/orgs", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ action: "share", orgId: schoolOrg.id, title: shareTitle, kind: "lesson" }),
                  });
                  setShareTitle("");
                  await refresh();
                }}
              >
                <input value={shareTitle} onChange={(e) => setShareTitle(e.target.value)} placeholder={t.shareTitle} />
                <button className="btn" type="submit">
                  {t.share}
                </button>
              </form>
              <ul>
                {shared.map((item) => (
                  <li key={item.id}>{item.title}</li>
                ))}
              </ul>
            </>
          ) : null}
        </section>
        {enabledProviders.length === 0 ? <p className="note">{t.sso}</p> : null}
      </main>
    );
  }

  return (
    <main className="wrap section">
      <h1>{t.loginTitle}</h1>
      <p>{t.loginBody}</p>
      <p>{t.loginHint}</p>
      {enabledProviders.length > 0 ? (
        <div className="oidc-login-group">
          <div className="actions oidc-actions">
            {enabledProviders.includes("google") ? (
              <button className="btn quiet oidc-btn" type="button" onClick={() => void startOidcSignIn("google")}>
                <GoogleMark />
                <span>{a.loginWithGoogle}</span>
              </button>
            ) : null}
            {enabledProviders.includes("microsoft") ? (
              <button className="btn quiet oidc-btn" type="button" onClick={() => void startOidcSignIn("microsoft")}>
                <MicrosoftMark />
                <span>{a.loginWithMicrosoft}</span>
              </button>
            ) : null}
          </div>
          <p className="oidc-divider muted">{a.orWithEmail}</p>
        </div>
      ) : null}
      <div className="actions">
        <button className="btn quiet" type="button" onClick={() => setMode("login")}>
          {t.login}
        </button>
        <button className="btn quiet" type="button" onClick={() => setMode("register")}>
          {t.register}
        </button>
        <button className="btn quiet" type="button" onClick={() => setMode("magic")}>
          {t.magic}
        </button>
        <button className="btn quiet" type="button" onClick={() => setMode("reset")}>
          {t.reset}
        </button>
      </div>
      <form
        className="edu-panel"
        style={{ maxWidth: 420, display: "grid", gap: 12 }}
        onSubmit={async (e) => {
          e.preventDefault();
          setMessage(null);
          setVerifyUrl(null);
          setCanResend(false);
          if (mode === "register") {
            const res = await authClient.signUp.email({ email, password, name: name || "Lærer", callbackURL: verifiedUrl });
            setMessage(res.error ? authErrorText(res.error, a) : t.registerOk);
            if (!res.error) await showLocalLink();
          } else if (mode === "login") {
            const res = await authClient.signIn.email({ email, password });
            setMessage(res.error ? authErrorText(res.error, a) : t.loginOk);
            setCanResend(res.error?.code === "EMAIL_NOT_VERIFIED");
          } else {
            const res =
              mode === "magic"
                ? await authClient.signIn.magicLink({ email, callbackURL: after ? `${accountUrl}?videre=${CLAIM_RETURN}` : accountUrl })
                : await authClient.requestPasswordReset({ email, redirectTo: accountUrl });
            setMessage(res.error ? authErrorText(res.error, a) : a.mailSent);
            if (!res.error) await showLocalLink();
          }
          await refresh();
        }}
      >
        {mode === "register" ? (
          <label>
            {t.name}
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
        ) : null}
        <label>
          {t.email}
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        {mode === "login" || mode === "register" ? (
          <label>
            {t.password}
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
          </label>
        ) : null}
        <button className="btn" type="submit">
          {t.continue}
        </button>
        {message ? <p role="status">{message}</p> : null}
        {canResend ? (
          <button
            className="btn quiet"
            type="button"
            onClick={async () => {
              setCanResend(false);
              const res = await authClient.sendVerificationEmail({ email, callbackURL: verifiedUrl });
              setMessage(res.error ? authErrorText(res.error, a) : a.mailSent);
              if (!res.error) await showLocalLink();
            }}
          >
            {a.resend}
          </button>
        ) : null}
        {verifyUrl ? (
          <p>
            <a href={verifyUrl}>{mode === "register" || mode === "login" ? t.verifyLink : a.localLink}</a>
          </p>
        ) : null}
      </form>
    </main>
  );
}
