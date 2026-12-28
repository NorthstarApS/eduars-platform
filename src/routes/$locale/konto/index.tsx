import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { authClient } from "../../../lib/auth-client";
import { exportTeacherData, getPlatformSession } from "../../../lib/platform-api";
import { localePath, type Locale } from "../../../lib/site";
import { clearClassroomLocal, loadState } from "../../../lib/classroom/storage";
import { messages } from "../../../lib/classroom/i18n";
import type { UiLang } from "../../../lib/classroom/themes";

export const Route = createFileRoute("/$locale/konto/")({
  component: AccountPage,
});

function langFromLocale(locale: string): UiLang {
  if (locale.startsWith("en")) return "en";
  if (locale.startsWith("de")) return "de";
  if (locale.startsWith("sv")) return "sv";
  if (locale.startsWith("nb") || locale.startsWith("no")) return "nb";
  return "da";
}

function AccountPage() {
  const { locale } = Route.useParams();
  const [uiLang, setUiLang] = useState<UiLang>(langFromLocale(locale));
  const t = messages(uiLang).auth;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [mode, setMode] = useState<"login" | "register" | "magic" | "reset">("login");
  const [message, setMessage] = useState<string | null>(null);
  const [verifyUrl, setVerifyUrl] = useState<string | null>(null);
  const [session, setSession] = useState<Awaited<ReturnType<typeof getPlatformSession>> | null>(null);
  const [ready, setReady] = useState(false);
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

  useEffect(() => {
    const stored = loadState().uiLang;
    if (stored) setUiLang(stored);
    void refresh();
  }, []);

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
                  await fetch("/api/orgs", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ action: "add-member", orgId: schoolOrg.id, email: memberEmail }),
                  });
                  setMemberEmail("");
                  await refresh();
                }}
              >
                <input value={memberEmail} onChange={(e) => setMemberEmail(e.target.value)} placeholder={t.teacherEmail} />
                <button className="btn" type="submit">
                  {t.addTeacher}
                </button>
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
          if (mode === "register") {
            const res = await authClient.signUp.email({ email, password, name: name || "Lærer" });
            if (res.error) {
              setMessage(res.error.message ?? t.registerFail);
            } else {
              setMessage(t.registerOk);
              const preview = await fetch(`/api/mail/preview?email=${encodeURIComponent(email)}`);
              if (preview.ok) {
                const data = (await preview.json()) as { verifyUrl?: string | null };
                setVerifyUrl(data.verifyUrl ?? null);
              }
            }
          } else if (mode === "login") {
            const res = await authClient.signIn.email({ email, password });
            setMessage(res.error ? res.error.message ?? t.loginFail : t.loginOk);
          } else if (mode === "magic") {
            const res = await authClient.signIn.magicLink({ email, callbackURL: localePath(locale as Locale, "/konto/") });
            setMessage(res.error ? res.error.message ?? t.magicFail : t.magicOk);
          } else {
            const res = await authClient.requestPasswordReset({ email, redirectTo: localePath(locale as Locale, "/konto/") });
            setMessage(res.error ? res.error.message ?? t.resetFail : t.resetOk);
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
        {verifyUrl ? (
          <p>
            <a href={verifyUrl}>{t.verifyLink}</a>
          </p>
        ) : null}
      </form>
    </main>
  );
}
