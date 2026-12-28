import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { query } from "./db.server";
import { optionalEnv } from "./env.server";
import { uid } from "../lib/classroom/id";

export type MailTransportKind = "local" | "brevo";
export type MailDeliveryStatus = "queued" | "local_sink" | "sent" | "failed";
export type MailTemplateKind =
  | "generic"
  | "email_verification"
  | "password_reset"
  | "magic_link"
  | "welcome"
  | "security_notice";

export type MailSendOptions = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  template?: MailTemplateKind;
  transport?: MailTransportKind;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

export type MailSendResult = {
  id: string;
  provider: MailTransportKind;
  status: MailDeliveryStatus;
  providerMessageId: string | null;
  error: string | null;
};

export type MailDeliveryRecord = {
  id: string;
  toEmail: string;
  subject: string;
  template: string;
  provider: string;
  status: MailDeliveryStatus;
  providerMessageId: string | null;
  attempts: number;
  lastError: string | null;
  createdAt: Date;
  sentAt: Date | null;
};

function resolveTransport(explicit?: MailTransportKind): MailTransportKind {
  if (explicit) return explicit;
  const envVal = optionalEnv("EDUARS_MAIL_TRANSPORT", "local").toLowerCase();
  return envVal === "brevo" ? "brevo" : "local";
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderSystemHtml(title: string, paragraphs: string[], action?: { label: string; url: string }): string {
  const bodyHtml = paragraphs.map((p) => `<p style="margin:0 0 12px;line-height:1.5;color:#1f2937">${escapeHtml(p)}</p>`).join("");
  const actionHtml = action
    ? `<p style="margin:18px 0"><a href="${escapeHtml(action.url)}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;padding:10px 18px;font-weight:600">${escapeHtml(action.label)}</a></p>`
    : "";
  return `<!doctype html><html lang="da"><body style="font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;padding:24px"><div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;padding:24px"><h1 style="margin:0 0 16px;font-size:20px;color:#0f172a">${escapeHtml(title)}</h1>${bodyHtml}${actionHtml}<p style="margin:20px 0 0;font-size:12px;color:#64748b">Sendt af Eduars. Hvis du ikke har anmodet om denne e-mail, kan du se bort fra den.</p></div></body></html>`;
}

function sanitizeError(err: unknown, apiKey: string): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (apiKey && raw.includes(apiKey)) {
    return raw.replaceAll(apiKey, "[REDACTED]");
  }
  return raw.slice(0, 500);
}

const SENSITIVE_TEMPLATES = new Set<MailTemplateKind>(["email_verification", "password_reset", "magic_link"]);

export function redactSensitiveMailBody(text: string, template: MailTemplateKind): string {
  if (!SENSITIVE_TEMPLATES.has(template)) return text;
  return text.replace(new RegExp("https?://\\S+", "g"), "[REDACTED_AUTH_LINK]");
}

export async function sendSystemMail(options: MailSendOptions): Promise<MailSendResult> {
  const id = uid("mail");
  const template: MailTemplateKind = options.template ?? "generic";
  const provider = resolveTransport(options.transport);

  const storedBody = provider === "local" ? options.text : redactSensitiveMailBody(options.text, template);
  await query(
    `insert into mail_outbox (id, to_email, subject, body, template, provider, status, attempts)
     values ($1,$2,$3,$4,$5,$6,'queued',0)`,
    [id, options.to, options.subject, storedBody, template, provider],
  );

  if (provider === "local") {
    const dir = optionalEnv("EDUARS_MAIL_OUTBOX", join(process.cwd(), ".data", "mail-outbox"));
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, `${id}.txt`),
      `To: ${options.to}\nSubject: ${options.subject}\nTemplate: ${template}\n\n${options.text}\n`,
    );
    await query(
      "update mail_outbox set status = 'local_sink', attempts = 1, sent_at = now(), updated_at = now() where id = $1",
      [id],
    );
    return { id, provider: "local", status: "local_sink", providerMessageId: null, error: null };
  }

  // Brevo HTTPS v3 transactional transport (Eduars-specific config, isolated from other Viniko brands)
  const apiKey = optionalEnv("EDUARS_BREVO_API_KEY");
  const fromEmail = optionalEnv("EDUARS_MAIL_FROM_EMAIL", "noreply@eduars.com");
  const fromName = optionalEnv("EDUARS_MAIL_FROM_NAME", "Eduars");
  const replyTo = optionalEnv("EDUARS_MAIL_REPLY_TO");
  const endpoint = optionalEnv("EDUARS_BREVO_API_URL", "https://api.brevo.com/v3/smtp/email");

  if (!apiKey) {
    const error = "missing-env:EDUARS_BREVO_API_KEY";
    await query(
      "update mail_outbox set status = 'failed', attempts = 1, last_error = $2, updated_at = now() where id = $1",
      [id, error],
    );
    return { id, provider: "brevo", status: "failed", providerMessageId: null, error };
  }

  const fetchFn = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 10_000);

  try {
    const payload: Record<string, unknown> = {
      sender: { email: fromEmail, name: fromName },
      to: [{ email: options.to }],
      subject: options.subject,
      textContent: options.text,
      htmlContent: options.html ?? renderSystemHtml(options.subject, options.text.split("\n").filter(Boolean)),
      tags: ["eduars", template],
      headers: { "X-Eduars-Mail-Id": id },
    };
    if (replyTo) payload.replyTo = { email: replyTo };

    const res = await fetchFn(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      const error = sanitizeError(`brevo-http-${res.status}:${errBody.slice(0, 200)}`, apiKey);
      await query(
        "update mail_outbox set status = 'failed', attempts = 1, last_error = $2, updated_at = now() where id = $1",
        [id, error],
      );
      return { id, provider: "brevo", status: "failed", providerMessageId: null, error };
    }

    const data = (await res.json().catch(() => ({}))) as { messageId?: string };
    const messageId = typeof data.messageId === "string" ? data.messageId : null;
    await query(
      "update mail_outbox set status = 'sent', attempts = 1, provider_message_id = $2, sent_at = now(), updated_at = now() where id = $1",
      [id, messageId],
    );
    return { id, provider: "brevo", status: "sent", providerMessageId: messageId, error: null };
  } catch (err) {
    const error = sanitizeError(err, apiKey);
    await query(
      "update mail_outbox set status = 'failed', attempts = 1, last_error = $2, updated_at = now() where id = $1",
      [id, error],
    );
    return { id, provider: "brevo", status: "failed", providerMessageId: null, error };
  } finally {
    clearTimeout(timeout);
  }
}

export async function sendVerificationMail(to: string, url: string, opts?: Pick<MailSendOptions, "transport" | "fetchImpl">) {
  const subject = "Bekræft din e-mail til Eduars";
  const text = `Velkommen til Eduars.\n\nÅbn linket for at bekræfte din konto:\n${url}`;
  const html = renderSystemHtml(
    subject,
    ["Velkommen til Eduars.", "Klik på knappen herunder for at bekræfte din e-mailadresse og aktivere din konto."],
    { label: "Bekræft e-mail", url },
  );
  return sendSystemMail({ to, subject, text, html, template: "email_verification", ...opts });
}

export async function sendPasswordResetMail(to: string, url: string, opts?: Pick<MailSendOptions, "transport" | "fetchImpl">) {
  const subject = "Nulstil adgangskode til Eduars";
  const text = `Vi har modtaget en anmodning om at nulstille din adgangskode.\n\nÅbn linket for at vælge en ny adgangskode:\n${url}`;
  const html = renderSystemHtml(
    subject,
    ["Vi har modtaget en anmodning om at nulstille adgangskoden til din Eduars-konto."],
    { label: "Vælg ny adgangskode", url },
  );
  return sendSystemMail({ to, subject, text, html, template: "password_reset", ...opts });
}

export async function sendMagicLinkMail(to: string, url: string, opts?: Pick<MailSendOptions, "transport" | "fetchImpl">) {
  const subject = "Log ind på Eduars";
  const text = `Brug dette engangslink til at logge ind på Eduars:\n${url}`;
  const html = renderSystemHtml(
    subject,
    ["Klik på knappen herunder for at logge ind på Eduars uden adgangskode."],
    { label: "Log ind på Eduars", url },
  );
  return sendSystemMail({ to, subject, text, html, template: "magic_link", ...opts });
}

export async function sendWelcomeMail(to: string, name: string, opts?: Pick<MailSendOptions, "transport" | "fetchImpl">) {
  const subject = "Velkommen til Eduars";
  const greeting = name.trim() ? `Hej ${name.trim()}, ` : "";
  const text = `${greeting}din Eduars-konto er klar til brug. Du kan nu gemme dine klasser, tavler, lektioner og stationsplaner sikkert på tværs af enheder.`;
  const html = renderSystemHtml(subject, [text]);
  return sendSystemMail({ to, subject, text, html, template: "welcome", ...opts });
}

export async function sendSecurityNoticeMail(to: string, eventSummary: string, opts?: Pick<MailSendOptions, "transport" | "fetchImpl">) {
  const subject = "Sikkerhedsmeddelelse fra Eduars";
  const text = `Der er registreret en sikkerhedshændelse på din Eduars-konto: ${eventSummary}. Hvis det ikke var dig, bør du straks nulstille din adgangskode.`;
  const html = renderSystemHtml(subject, [text]);
  return sendSystemMail({ to, subject, text, html, template: "security_notice", ...opts });
}

export async function sendLocalMail(to: string, subject: string, body: string) {
  const res = await sendSystemMail({ to, subject, text: body, template: "generic" });
  return res.id;
}

export async function getMailDeliveryStatus(id: string): Promise<MailDeliveryRecord | null> {
  const row = await query<{
    id: string;
    to_email: string;
    subject: string;
    template: string;
    provider: string;
    status: MailDeliveryStatus;
    provider_message_id: string | null;
    attempts: number;
    last_error: string | null;
    created_at: Date;
    sent_at: Date | null;
  }>(
    `select id, to_email, subject, template, provider, status, provider_message_id, attempts, last_error, created_at, sent_at
     from mail_outbox where id = $1`,
    [id],
  );
  const r = row.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    toEmail: r.to_email,
    subject: r.subject,
    template: r.template,
    provider: r.provider,
    status: r.status,
    providerMessageId: r.provider_message_id,
    attempts: r.attempts,
    lastError: r.last_error,
    createdAt: r.created_at,
    sentAt: r.sent_at,
  };
}

export async function listRecentMailDeliveries(limit = 20): Promise<MailDeliveryRecord[]> {
  const safeLimit = Math.max(1, Math.min(100, limit));
  const rows = await query<{
    id: string;
    to_email: string;
    subject: string;
    template: string;
    provider: string;
    status: MailDeliveryStatus;
    provider_message_id: string | null;
    attempts: number;
    last_error: string | null;
    created_at: Date;
    sent_at: Date | null;
  }>(
    `select id, to_email, subject, template, provider, status, provider_message_id, attempts, last_error, created_at, sent_at
     from mail_outbox order by created_at desc limit $1`,
    [safeLimit],
  );
  return rows.rows.map((r) => ({
    id: r.id,
    toEmail: r.to_email,
    subject: r.subject,
    template: r.template,
    provider: r.provider,
    status: r.status,
    providerMessageId: r.provider_message_id,
    attempts: r.attempts,
    lastError: r.last_error,
    createdAt: r.created_at,
    sentAt: r.sent_at,
  }));
}
