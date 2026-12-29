import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { accountTexts, langFromLocale } from "../../../lib/account-texts";
import { getPlatformSession } from "../../../lib/platform-api";
import { localePath, type Locale } from "../../../lib/site";
import {
  CLAIM_RETURN,
  claimCodeFromHash,
  claimErrorText,
  claimOutcome,
  cleanClaimCode,
  holdClaimCode,
  takeHeldClaimCode,
  type ClaimOutcome,
} from "../../../lib/skoleabc-claim";

export const Route = createFileRoute("/$locale/konto/indloes")({
  head: ({ params }) => ({
    meta: [
      { title: `${accountTexts(langFromLocale(params.locale)).claimTitle} · Eduars` },
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: ClaimPage,
});

type Done = Extract<ClaimOutcome, { packTitle: string }>;

function ClaimPage() {
  const { locale } = Route.useParams();
  const t = accountTexts(langFromLocale(locale));
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<ClaimOutcome["kind"] | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const sending = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const result = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const readLink = () => {
      const fromLink = claimCodeFromHash(window.location.hash);
      if (!fromLink) return;
      setCode(fromLink);
      setDone(null);
      setError(null);
      // Keep the code out of the address bar and the browser history.
      window.history.replaceState(window.history.state, "", window.location.pathname);
    };
    const held = takeHeldClaimCode();
    if (held) setCode(held);
    readLink();
    window.addEventListener("hashchange", readLink);
    getPlatformSession()
      .then((session) => setEmail(session.user?.email ?? null))
      .catch(() => setError("failed"))
      .finally(() => setReady(true));
    return () => window.removeEventListener("hashchange", readLink);
  }, []);

  useEffect(() => {
    if (done) result.current?.focus();
  }, [done]);

  async function submit() {
    const claimToken = cleanClaimCode(code);
    if (sending.current || !claimToken) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    let outcome: ClaimOutcome = { kind: "failed" };
    try {
      const res = await fetch("/api/skoleabc/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ claimToken }),
      });
      outcome = claimOutcome(res.status, await res.json().catch(() => null));
    } catch {
      /* No answer. The same code can safely be sent again. */
    }
    sending.current = false;
    setBusy(false);
    if ("packTitle" in outcome) {
      setCode("");
      setDone(outcome);
      return;
    }
    setError(outcome.kind);
    if (outcome.kind === "signed-out") setEmail(null);
    if (outcome.kind === "invalid") input.current?.focus();
  }

  const signIn = (
    <Link
      className="btn"
      to={localePath(locale as Locale, "/konto/")}
      search={{ videre: CLAIM_RETURN } as never}
      onClick={() => holdClaimCode(cleanClaimCode(code))}
    >
      {t.claimToLogin}
    </Link>
  );

  if (done) {
    return (
      <main className="wrap section">
        <h1>{t.claimTitle}</h1>
        <div ref={result} role="status" tabIndex={-1}>
          <p>{(done.kind === "already" ? t.claimAlready : t.claimDone).replace("{pack}", done.packTitle)}</p>
          <ul>
            {done.items.map((title) => (
              <li key={title}>{title}</li>
            ))}
          </ul>
          <p>{t.claimWhere}</p>
        </div>
        <div className="actions">
          <Link className="btn" to={localePath(locale as Locale, "/klasse/")}>
            {t.claimOpen}
          </Link>
          <button className="btn quiet" type="button" onClick={() => setDone(null)}>
            {t.claimAnother}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="wrap section">
      <h1>{t.claimTitle}</h1>
      <p>{t.claimBody}</p>
      {!ready ? <p role="status">{t.claimLoading}</p> : null}
      {ready && !email && error !== "failed" ? (
        <>
          <p role={error ? "alert" : undefined}>{error ? claimErrorText(error, t) : t.claimSignIn}</p>
          {code ? <p>{t.claimKept}</p> : null}
          {signIn}
        </>
      ) : null}
      {ready && (email || error === "failed") ? (
        <form
          style={{ maxWidth: 560, display: "grid", gap: 12 }}
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {email ? <p style={{ overflowWrap: "anywhere" }}>{t.claimAccount.replace("{email}", email)}</p> : null}
          {/* No name attribute, so the browser can never put the code in an address. */}
          <label style={{ display: "grid", gap: 4 }}>
            {t.claimLabel}
            <input
              ref={input}
              style={{ width: "100%", minHeight: 44, font: "inherit", padding: "0 12px" }}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={error === "invalid"}
              aria-describedby={error ? "claim-error" : undefined}
              required
            />
          </label>
          <button className="btn" type="submit" aria-disabled={busy}>
            {busy ? t.claimBusy : t.claimSubmit}
          </button>
          {error ? (
            <p id="claim-error" role="alert">
              {claimErrorText(error, t)}
            </p>
          ) : null}
        </form>
      ) : null}
    </main>
  );
}
