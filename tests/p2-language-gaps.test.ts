import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const outbox = mkdtempSync(join(tmpdir(), "claude-platform-lang-"));
process.env.EDUARS_MAIL_OUTBOX = outbox;
process.env.EDUARS_MAIL_TRANSPORT = "local";
process.env.EDUARS_MAIL_MAX_NEW_RECIPIENTS_PER_HOUR = "100000";

const { i18nCoverage, messages, translationComplete } = await import("../src/lib/classroom/i18n.ts");
const { guestDetailText, noticeText, simTexts } = await import("../src/lib/classroom/status-texts.ts");
const { mailTexts, securityEvents } = await import("../src/server/mail-texts.ts");
const { currentMailLang, langFromLink, withMailLang } = await import("../src/server/mail-lang.server.ts");
const { handleAuthRequest } = await import("../src/server/auth.server.ts");
const { getPool, query } = await import("../src/server/db.server.ts");
const { readLocalSinkMail } = await import("../src/server/mail.server.ts");
const { __resetRateLimitForTests } = await import("../src/server/rate-limit.server.ts");

const LANGS = ["da", "en", "de", "sv", "nb"] as const;
const base = process.env.BETTER_AUTH_URL ?? "http://127.0.0.1:4177";

test.after(async () => {
  await getPool().end();
  rmSync(outbox, { recursive: true, force: true });
});

test("P2 language: no text in de, sv or nb falls back to Danish, and none is marked finished", () => {
  for (const lang of ["de", "sv", "nb"] as const) {
    assert.equal(i18nCoverage(lang).fallback, 0, lang);
    assert.equal(translationComplete(lang), false, lang);
  }
  for (const key of ["phaseBefore", "phaseDuring", "favoritesQuick", "manageClass"]) {
    assert.notEqual(messages("nb").dash[key], messages("da").dash[key], key);
  }
});

test("P2 language: status, error and guest texts are translated where they are shown", () => {
  const rejected = "Ugyldige data blev afvist. Tidligere gemte data er bevaret.";
  assert.equal(noticeText(rejected, "da"), rejected);
  for (const lang of ["en", "de", "sv", "nb"] as const) {
    assert.notEqual(noticeText(rejected, lang), rejected, lang);
    assert.notEqual(simTexts(lang).examples, simTexts("da").examples, lang);
  }
  assert.equal(noticeText("noget ukendt", "de"), "noget ukendt");
  assert.equal(guestDetailText("3 spørgsmål", "sv"), "3 frågor");
  assert.equal(guestDetailText("2 tjekliste, videoforløb", "en"), "2 checklist items, video lesson");
});

test("P2 language: every system mail exists in five languages and keeps its link", () => {
  const url = "https://eduars.example.test/de-de/konto/";
  const danish = {
    verification: mailTexts.verification(url),
    passwordReset: mailTexts.passwordReset(url),
    magicLink: mailTexts.magicLink(url),
  };
  for (const lang of LANGS) {
    for (const kind of ["verification", "passwordReset", "magicLink"] as const) {
      const mail = mailTexts[kind](url, lang);
      assert.ok(mail.text.includes(url), `${lang} ${kind}`);
      assert.ok(mail.html.includes(`<html lang="${lang}">`));
      if (lang !== "da") assert.notEqual(mail.subject, danish[kind].subject, `${lang} ${kind}`);
    }
    const notice = mailTexts.securityNotice(securityEvents.passwordChanged, lang);
    assert.equal(notice.text.includes(securityEvents.passwordChanged), lang === "da", lang);
    assert.ok(mailTexts.welcome("<Kim>", lang).html.includes("&lt;Kim&gt;"));
  }
});

test("P2 language: the mail follows the page, and an unknown language gives Danish", async () => {
  assert.equal(langFromLink(`${base}/api/auth/verify-email?token=x&callbackURL=${encodeURIComponent("/sv-se/konto/?bekraeftet=1")}`), "sv");
  assert.equal(langFromLink(`${base}/api/auth/verify-email?token=x&callbackURL=%2Fxx-yy%2F`), null);
  assert.equal(langFromLink("ikke en adresse"), null);
  const request = new Request(`${base}/api/auth/x`, { headers: { "x-eduars-locale": "nb-no" } });
  assert.equal(await withMailLang(request, async () => { await new Promise((r) => setTimeout(r, 5)); return currentMailLang(); }), "nb");
  assert.equal(withMailLang(new Request(`${base}/api/auth/x`, { headers: { "x-eduars-locale": "../../x" } }), () => currentMailLang()), "da");
  assert.equal(currentMailLang(), "da");
});

test("P2 language: a German teacher gets German mails for sign-up, welcome, reset and existing account", async () => {
  __resetRateLimitForTests();
  const email = `p2lang-${Date.now()}@example.test`;
  const call = (path: string, body?: unknown) => {
    const request = new Request(path.startsWith("http") ? path : `${base}/api/auth${path}`, {
      method: body ? "POST" : "GET",
      headers: { origin: base, "content-type": "application/json", ...(body ? { "x-eduars-locale": "de-de" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return withMailLang(request, () => handleAuthRequest(request));
  };
  const mail = async (template: string) => {
    for (let i = 0; i < 40; i++) {
      const row = (await query<{ id: string; subject: string }>("select id, subject from mail_outbox where to_email = $1 and template = $2", [email, template])).rows[0];
      const body = row && readLocalSinkMail(row.id);
      if (body) return { subject: row.subject, link: body.match(/https?:\/\/\S+/)?.[0] ?? "" };
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error(`no ${template} mail`);
  };
  const signUp = { email, password: "gammel-kode-1", name: "Kim", callbackURL: "/de-de/konto/?bekraeftet=1" };
  await call("/sign-up/email", signUp);
  const verification = await mail("email_verification");
  assert.equal(verification.subject, "Bestätige deine E-Mail-Adresse für Eduars");
  await call(verification.link);
  assert.equal((await mail("welcome")).subject, "Willkommen bei Eduars");
  await call("/sign-up/email", signUp);
  assert.equal((await mail("existing_account")).subject, "Du hast bereits ein Eduars-Konto");
  await call("/request-password-reset", { email, redirectTo: "/de-de/konto/" });
  const reset = await mail("password_reset");
  assert.equal(reset.subject, "Eduars-Passwort zurücksetzen");
  assert.match(reset.link, /\/de-de\/konto\/nulstil\/#token=/);
  await call("/reset-password", { newPassword: "ny-kode-12345", token: decodeURIComponent(reset.link.split("token=")[1]) });
  assert.equal((await mail("security_notice")).subject, "Sicherheitshinweis von Eduars");
});

test("P2 language: the timer shows no raw state words, and screen readers are not read every second", async () => {
  const { readFileSync } = await import("node:fs");
  const studio = readFileSync("src/components/tools/TimerStudio.tsx", "utf8");
  assert.doesNotMatch(studio, /"running" : "idle"/);
  assert.doesNotMatch(studio, /: snap\.phase\}/);
  assert.match(studio, /edu-clock-face" role="timer"/);
  assert.doesNotMatch(studio, /edu-clock-face"[^>]*aria-live/);
});
