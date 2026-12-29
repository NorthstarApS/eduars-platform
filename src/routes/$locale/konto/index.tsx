import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { accountTexts, authErrorText, langFromLocale } from "../../../lib/account-texts";
import { authClient } from "../../../lib/auth-client";
import { exportTeacherData, getPlatformSession } from "../../../lib/platform-api";
import { localePath, type Locale } from "../../../lib/site";
import { clearClassroomLocal, loadState } from "../../../lib/classroom/storage";
import { CLAIM_RETURN, pathAfterLogin } from "../../../lib/skoleabc-claim";
import { messages } from "../../../lib/classroom/i18n";
import type { UiLang } from "../../../lib/classroom/themes";

export const Route = createFileRoute("/$locale/konto/")({
  component: AccountPage,
});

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
    // Mail links return here with a result in the query string.
    const params = new URLSearchParams(window.location.search);
    const texts = accountTexts(langFromLocale(locale));
    if (params.has("error")) setMessage(texts.linkExpired);
    else if (params.has("bekraeftet")) setMessage(texts.verified);
    else if (params.get("videre") === CLAIM_RETURN) setMessage(texts.claimSignIn);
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

  if (!ready) {
    return (
      <main className="wrap section">
        <h1>{t.title}</h1>
        <p>{t.loading}</p>
      </main>
    );
  }

  if (session?.user) {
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
              const a = document.createElement("a");
              a.href = url;
              a.download = "eduars-eksport.json";
              a.click();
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
        <p className="note">{t.sso}</p>
      </main>
    );
  }

  return (
    <main className="wrap section">
      <h1>{t.loginTitle}</h1>
      <p>{t.loginBody}</p>
      <p>{t.loginHint}</p>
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
