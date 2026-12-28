import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { accountTexts, authErrorText, langFromLocale } from "../../../lib/account-texts";
import { authClient } from "../../../lib/auth-client";
import { localePath, type Locale } from "../../../lib/site";

export const Route = createFileRoute("/$locale/konto/nulstil")({
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: ResetPasswordPage,
});

type Step = "loading" | "form" | "invalid" | "done";

function ResetPasswordPage() {
  const { locale } = Route.useParams();
  const t = accountTexts(langFromLocale(locale));
  const [step, setStep] = useState<Step>("loading");
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const fromLink = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (fromLink) {
      setToken(fromLink);
      setStep("form");
      // Keep the token out of the address bar and the browser history.
      window.history.replaceState(window.history.state, "", window.location.pathname);
    } else {
      setStep((current) => (current === "loading" ? "invalid" : current));
    }
  }, []);

  const account = localePath(locale as Locale, "/konto/");

  return (
    <main className="wrap section">
      <h1>{t.resetTitle}</h1>
      {step === "form" ? (
        <form
          className="edu-panel"
          style={{ maxWidth: 420, display: "grid", gap: 12 }}
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            if (password !== repeat) {
              setError(t.mismatch);
              return;
            }
            setBusy(true);
            const res = await authClient.resetPassword({ newPassword: password, token });
            setBusy(false);
            if (!res.error) {
              setPassword("");
              setRepeat("");
              setToken("");
              setStep("done");
            } else if (res.error.code === "INVALID_TOKEN") {
              setStep("invalid");
            } else {
              setError(authErrorText(res.error, t));
            }
          }}
        >
          <p>{t.resetBody}</p>
          <label>
            {t.newPassword}
            <input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              maxLength={128}
              required
            />
          </label>
          <label>
            {t.repeatPassword}
            <input
              type="password"
              autoComplete="new-password"
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
              minLength={8}
              maxLength={128}
              required
            />
          </label>
          <button className="btn" type="submit" disabled={busy}>
            {t.savePassword}
          </button>
          {error ? <p role="alert">{error}</p> : null}
        </form>
      ) : null}
      {step === "done" ? (
        <>
          <p role="status">{t.resetDone}</p>
          <Link className="btn" to={account}>
            {t.toLogin}
          </Link>
        </>
      ) : null}
      {step === "invalid" ? (
        <>
          <p role="alert">{t.invalidLink}</p>
          <Link className="btn" to={account} search={{ nulstil: 1 } as never}>
            {t.requestNew}
          </Link>
        </>
      ) : null}
    </main>
  );
}
