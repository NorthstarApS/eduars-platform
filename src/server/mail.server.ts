import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { query, withTx } from "./db.server";
import { isProductionMode, optionalEnv, requiredEnv } from "./env.server";
import { currentMailLang } from "./mail-lang.server";
import { mailTexts, renderSystemHtml } from "./mail-texts";
import { redactSecrets } from "./redact";
import { uid } from "../lib/classroom/id";

export type MailTransportKind = "local" | "brevo";
/**
 * retry      = the provider certainly did not accept the mail; a new attempt is scheduled
 * unknown    = the provider may have accepted the mail; never resent automatically
 * suppressed = stopped by the abuse limit
 * expired    = the link in the mail died before it could be delivered
 */
export type MailDeliveryStatus =
  | "queued"
  | "sending"
  | "retry"
  | "local_sink"
  | "sent"
  | "failed"
  | "unknown"
  | "suppressed"
  | "expired";
export type MailTemplateKind =
  | "generic"
  | "email_verification"
  | "password_reset"
  | "magic_link"
  | "welcome"
  | "security_notice"
  | "existing_account";

export type MailSendOptions = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  template?: MailTemplateKind;
  transport?: MailTransportKind;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  /** The same key for the same recipient and template is only ever sent once. Stored as a hash. */
  dedupeKey?: string;
  /** Return as soon as the mail is queued, so response time does not reveal that a mail was sent. */
  background?: boolean;
};
type MailCallOptions = Pick<MailSendOptions, "transport" | "fetchImpl" | "timeoutMs" | "dedupeKey" | "background">;

export type MailSendResult = {
  id: string;
  provider: MailTransportKind;
  status: MailDeliveryStatus;
  providerMessageId: string | null;
  error: string | null;
  duplicate?: boolean;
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

const MINUTE = 60;
const MAX_ATTEMPTS = 4;
const RETRY_DELAYS_SEC = [30, 2 * MINUTE, 10 * MINUTE];
const STALE_SENDING_SEC = 2 * MINUTE;

/** Mail is pointless once its link has died. Matches the token lifetimes in auth.server.ts. */
const LIFETIME_SEC: Record<MailTemplateKind, number> = {
  generic: 24 * 60 * MINUTE,
  email_verification: 60 * MINUTE,
  password_reset: 60 * MINUTE,
  magic_link: 5 * MINUTE,
  welcome: 24 * 60 * MINUTE,
  security_notice: 24 * 60 * MINUTE,
  existing_account: 24 * 60 * MINUTE,
};

export const MAIL_LIMITS = { perTemplate: 3, perTemplateWindowMin: 15, perDay: 20 } as const;
/** Only sent after a real event on an existing account. Must not be silenced by someone flooding the address. */
const UNLIMITED_TEMPLATES = new Set<MailTemplateKind>(["security_notice", "welcome"]);
const SENSITIVE_TEMPLATES = new Set<MailTemplateKind>(["email_verification", "password_reset", "magic_link"]);

function resolveTransport(explicit?: MailTransportKind): MailTransportKind {
  if (explicit) return explicit;
  return optionalEnv("EDUARS_MAIL_TRANSPORT", "local").toLowerCase() === "brevo" ? "brevo" : "local";
}

function safeError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  return redactSecrets(raw, [optionalEnv("EDUARS_BREVO_API_KEY")]).slice(0, 300);
}

/** Mail errors also go to the server log, so they are seen when the database is the problem. No address, link or token. */
export function logMailError(context: string, err: unknown) {
  console.error(`[mail] ${context}: ${safeError(err)}`);
}

export function redactSensitiveMailBody(text: string, template: MailTemplateKind): string {
  if (!SENSITIVE_TEMPLATES.has(template)) return redactSecrets(text);
  return text.replace(/https?:\/\/\S+/g, "[REDACTED_AUTH_LINK]");
}

// --- Encrypted payload: only exists while a mail is waiting for the provider ---

type MailPayload = { text: string; html: string };

function payloadKey(): Buffer {
  return Buffer.from(hkdfSync("sha256", requiredEnv("BETTER_AUTH_SECRET"), "", "eduars-mail-payload-v1", 32));
}

function encryptPayload(id: string, payload: MailPayload): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", payloadKey(), iv);
  cipher.setAAD(Buffer.from(id));
  const data = Buffer.concat([cipher.update(JSON.stringify(payload), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}

function decryptPayload(id: string, stored: string): MailPayload {
  const raw = Buffer.from(stored, "base64");
  const decipher = createDecipheriv("aes-256-gcm", payloadKey(), raw.subarray(0, 12));
  decipher.setAAD(Buffer.from(id));
  decipher.setAuthTag(raw.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8")) as MailPayload;
}

// --- Local sink: the full mail only exists as a private file, never in the database ---

/**
 * The file holds a working login link, so it must never exist on the real site. A production build on a
 * loopback address is a test instance; a public address or EDUARS_ENV=production is not.
 */
export function isLocalSinkAllowed(): boolean {
  if (!isProductionMode()) return true;
  if (optionalEnv("EDUARS_ENV") === "production") return false;
  try {
    return ["127.0.0.1", "localhost", "[::1]"].includes(new URL(optionalEnv("BETTER_AUTH_URL")).hostname);
  } catch {
    return false;
  }
}

function localSinkPath(id: string): string {
  return join(optionalEnv("EDUARS_MAIL_OUTBOX", join(process.cwd(), ".data", "mail-outbox")), `${id}.txt`);
}

export function readLocalSinkMail(id: string): string | null {
  try {
    return readFileSync(localSinkPath(id), "utf8");
  } catch {
    return null;
  }
}

// --- Queue ---

type Enqueued = { id: string; status: MailDeliveryStatus; provider: MailTransportKind; duplicate: boolean };

async function enqueue(options: MailSendOptions, to: string, template: MailTemplateKind, provider: MailTransportKind): Promise<Enqueued> {
  const id = uid("mail");
  const dedupeHash = options.dedupeKey
    ? createHash("sha256").update(JSON.stringify([template, to, options.dedupeKey])).digest("hex")
    : null;
  const payload =
    provider === "brevo"
      ? encryptPayload(id, {
          text: options.text,
          html: options.html ?? renderSystemHtml(options.subject, options.text.split("\n").filter(Boolean)),
        })
      : null;

  return withTx(async (q) => {
    // Serialises limit and dedupe checks per recipient, also across processes.
    await q("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`mail:${to}`]);

    if (dedupeHash) {
      const seen = await q<{ id: string; status: MailDeliveryStatus; provider: MailTransportKind }>(
        "select id, status, provider from mail_outbox where dedupe_hash = $1",
        [dedupeHash],
      );
      if (seen.rows[0]) return { ...seen.rows[0], duplicate: true };
    }

    const known = Boolean((await q('select 1 from "user" where email = $1 and "emailVerified"', [to])).rowCount);
    let limitError: string | null = null;
    if (!UNLIMITED_TEMPLATES.has(template)) {
      const recent = await q<{ in_window: number; in_day: number }>(
        `select count(*) filter (where template = $2 and created_at > now() - make_interval(mins => $3))::int as in_window,
                count(*)::int as in_day
         from mail_outbox
         where to_email = $1 and created_at > now() - interval '24 hours' and status not in ('suppressed', 'failed')
           and template not in ('security_notice', 'welcome')`,
        [to, template, MAIL_LIMITS.perTemplateWindowMin],
      );
      const { in_window, in_day } = recent.rows[0];
      if (in_window >= MAIL_LIMITS.perTemplate || in_day >= MAIL_LIMITS.perDay) limitError = "recipient-limit";
      else if (!known) {
        // Caps mail to strangers without blocking reset and login for confirmed accounts.
        const cap = Number(optionalEnv("EDUARS_MAIL_MAX_NEW_RECIPIENTS_PER_HOUR", "100")) || 100;
        const strangers = await q<{ n: number }>(
          `select count(*)::int as n from mail_outbox
           where not recipient_known and created_at > now() - interval '1 hour' and status not in ('suppressed', 'failed')`,
        );
        if (strangers.rows[0].n >= cap) limitError = "new-recipient-limit";
      }
    }

    const status: MailDeliveryStatus = limitError ? "suppressed" : "queued";
    await q(
      `insert into mail_outbox
         (id, to_email, subject, body, template, provider, status, attempts, last_error, dedupe_hash,
          next_attempt_at, expires_at, payload_encrypted, recipient_known)
       values ($1,$2,$3,$4,$5,$6,$7,0,$8,$9,now(),now() + make_interval(secs => $10),$11,$12)`,
      [
        id,
        to,
        options.subject,
        redactSensitiveMailBody(options.text, template),
        template,
        provider,
        status,
        limitError,
        // A suppressed mail must not block a later, legitimate one with the same key.
        limitError ? null : dedupeHash,
        LIFETIME_SEC[template],
        limitError ? null : payload,
        known,
      ],
    );
    return { id, status, provider, duplicate: false };
  });
}

async function settle(
  id: string,
  template: string,
  status: MailDeliveryStatus,
  extra: { error?: string | null; messageId?: string | null; retryInSec?: number } = {},
) {
  await query(
    `update mail_outbox set status = $2, last_error = $3, provider_message_id = coalesce($4, provider_message_id),
       next_attempt_at = case when $2 = 'retry' then now() + make_interval(secs => $5) end,
       payload_encrypted = case when $2 = 'retry' then payload_encrypted end,
       sent_at = case when $2 in ('sent', 'local_sink') then now() else sent_at end,
       updated_at = now()
     where id = $1`,
    [id, status, extra.error ?? null, extra.messageId ?? null, extra.retryInSec ?? 0],
  );
  if (extra.error) logMailError(`id=${id} template=${template} status=${status}`, extra.error);
}

type ProviderOutcome =
  | { kind: "sent"; messageId: string | null }
  | { kind: "retry"; error: string; afterSec?: number }
  | { kind: "failed" | "unknown"; error: string };

/** The connection was never established, so the provider cannot have accepted the mail. */
const NOT_CONNECTED = new Set(["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "EHOSTUNREACH", "ENETUNREACH", "UND_ERR_CONNECT_TIMEOUT"]);

// Brevo HTTPS v3 transactional transport (Eduars-specific config, isolated from other Viniko brands)
async function callBrevo(
  mail: { id: string; to: string; subject: string; template: string } & MailPayload,
  options: Pick<MailSendOptions, "fetchImpl" | "timeoutMs">,
): Promise<ProviderOutcome> {
  const apiKey = optionalEnv("EDUARS_BREVO_API_KEY");
  if (!apiKey) return { kind: "failed", error: "missing-env:EDUARS_BREVO_API_KEY" };
  const replyTo = optionalEnv("EDUARS_MAIL_REPLY_TO");
  const payload: Record<string, unknown> = {
    sender: {
      email: optionalEnv("EDUARS_MAIL_FROM_EMAIL", "noreply@eduars.com"),
      name: optionalEnv("EDUARS_MAIL_FROM_NAME", "Eduars"),
    },
    to: [{ email: mail.to }],
    subject: mail.subject,
    textContent: mail.text,
    htmlContent: mail.html,
    tags: ["eduars", mail.template],
    // Brevo names IdempotencyKey but documents no guarantee. We do not rely on it, see "unknown" below.
    headers: { "X-Eduars-Mail-Id": mail.id, IdempotencyKey: mail.id },
  };
  if (replyTo) payload.replyTo = { email: replyTo };

  try {
    const res = await (options.fetchImpl ?? fetch)(optionalEnv("EDUARS_BREVO_API_URL", "https://api.brevo.com/v3/smtp/email"), {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json", "api-key": apiKey },
      body: JSON.stringify(payload),
      redirect: "error",
      signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
    });
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as { messageId?: unknown };
      return { kind: "sent", messageId: typeof data.messageId === "string" ? data.messageId : null };
    }
    const error = safeError(`brevo-http-${res.status}:${await res.text().catch(() => "")}`);
    if (res.status === 429 || res.status === 503) {
      const reset = Number(res.headers.get("x-sib-ratelimit-reset") ?? res.headers.get("retry-after"));
      return { kind: "retry", error, afterSec: Number.isFinite(reset) && reset > 0 ? Math.min(reset, 3600) : undefined };
    }
    // Other 5xx may come after the mail was accepted. A resend could be a duplicate.
    return { kind: res.status >= 500 ? "unknown" : "failed", error };
  } catch (err) {
    const code = (err as { cause?: { code?: string } })?.cause?.code ?? "";
    return { kind: NOT_CONNECTED.has(code) ? "retry" : "unknown", error: safeError(code ? `${code}:${safeError(err)}` : err) };
  }
}

/** Claims and delivers one mail. Returns false when another worker has it or it is not due. */
async function deliver(id: string, options: Pick<MailSendOptions, "fetchImpl" | "timeoutMs"> = {}): Promise<boolean> {
  const claimed = await query<{
    to_email: string;
    subject: string;
    template: string;
    attempts: number;
    payload_encrypted: string | null;
    live: boolean;
  }>(
    `update mail_outbox set status = 'sending', attempts = attempts + 1, updated_at = now()
     where id = $1 and provider = 'brevo' and status in ('queued', 'retry') and next_attempt_at <= now()
     returning to_email, subject, template, attempts, payload_encrypted, expires_at > now() as live`,
    [id],
  );
  const row = claimed.rows[0];
  if (!row) return false;
  if (!row.live) {
    await settle(id, row.template, "expired", { error: "expired-before-delivery" });
    return true;
  }

  let payload: MailPayload;
  try {
    payload = decryptPayload(id, row.payload_encrypted ?? "");
  } catch {
    await settle(id, row.template, "failed", { error: "payload-unreadable" });
    return true;
  }

  const outcome = await callBrevo({ id, to: row.to_email, subject: row.subject, template: row.template, ...payload }, options);
  if (outcome.kind === "sent") {
    await settle(id, row.template, "sent", { messageId: outcome.messageId });
  } else if (outcome.kind === "retry" && row.attempts < MAX_ATTEMPTS) {
    const retryInSec = Math.max(outcome.afterSec ?? 0, RETRY_DELAYS_SEC[row.attempts - 1]);
    await settle(id, row.template, "retry", { error: outcome.error, retryInSec });
  } else {
    await settle(id, row.template, outcome.kind === "retry" ? "failed" : outcome.kind, { error: outcome.error });
  }
  return true;
}

/** Sends due retries and settles mails left behind by a crashed process. */
export async function processDueMail(options: Pick<MailSendOptions, "fetchImpl" | "timeoutMs"> = {}): Promise<number> {
  // A crash in "sending" may have happened after the provider accepted the mail, so it is not resent.
  const interrupted = await query<{ id: string; template: string }>(
    `update mail_outbox set status = 'unknown', last_error = 'interrupted-while-sending', payload_encrypted = null, updated_at = now()
     where provider = 'brevo' and status = 'sending' and updated_at < now() - make_interval(secs => $1)
     returning id, template`,
    [STALE_SENDING_SEC],
  );
  for (const row of interrupted.rows) logMailError(`id=${row.id} template=${row.template} status=unknown`, "interrupted-while-sending");
  const due = await query<{ id: string }>(
    `select id from mail_outbox
     where provider = 'brevo' and next_attempt_at <= now()
       and (status = 'retry' or (status = 'queued' and created_at < now() - interval '1 minute'))
     order by next_attempt_at limit 20`,
  );
  let handled = 0;
  for (const { id } of due.rows) if (await deliver(id, options)) handled++;
  return handled;
}

let worker: ReturnType<typeof setInterval> | null = null;
export function startMailRetryWorker() {
  if (worker || resolveTransport() !== "brevo") return;
  let running = false;
  worker = setInterval(() => {
    if (running) return;
    running = true;
    processDueMail()
      .catch((err) => logMailError("retry worker", err))
      .finally(() => {
        running = false;
      });
  }, 30_000);
  worker.unref();
}

export async function sendSystemMail(options: MailSendOptions): Promise<MailSendResult> {
  const to = options.to.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+$/.test(to)) throw new Error("invalid-recipient");
  const template: MailTemplateKind = options.template ?? "generic";
  const mail = await enqueue(options, to, template, resolveTransport(options.transport));

  if (mail.status === "suppressed") logMailError(`id=${mail.id} template=${template} status=suppressed`, "mail limit reached");
  if (mail.status === "queued" && !mail.duplicate) {
    if (mail.provider === "local") {
      try {
        if (!isLocalSinkAllowed()) throw new Error("local-transport-not-allowed-in-production");
        const path = localSinkPath(mail.id);
        mkdirSync(join(path, ".."), { recursive: true, mode: 0o700 });
        writeFileSync(path, `To: ${to}\nSubject: ${options.subject}\nTemplate: ${template}\n\n${options.text}\n`, { mode: 0o600 });
        await query("update mail_outbox set attempts = 1 where id = $1", [mail.id]);
        await settle(mail.id, template, "local_sink");
      } catch (err) {
        await settle(mail.id, template, "failed", { error: safeError(err) });
      }
    } else if (options.background) {
      void deliver(mail.id, options).catch((err) => logMailError(`id=${mail.id} template=${template}`, err));
      return { id: mail.id, provider: mail.provider, status: "queued", providerMessageId: null, error: null };
    } else {
      await deliver(mail.id, options);
    }
  }

  const record = await getMailDeliveryStatus(mail.id);
  return {
    id: mail.id,
    provider: mail.provider,
    status: record?.status ?? mail.status,
    providerMessageId: record?.providerMessageId ?? null,
    error: record?.lastError ?? null,
    ...(mail.duplicate ? { duplicate: true } : {}),
  };
}

export async function sendVerificationMail(to: string, url: string, opts?: MailCallOptions) {
  return sendSystemMail({ to, ...mailTexts.verification(url, currentMailLang(url)), template: "email_verification", ...opts });
}

export async function sendPasswordResetMail(to: string, url: string, opts?: MailCallOptions) {
  return sendSystemMail({ to, ...mailTexts.passwordReset(url, currentMailLang(url)), template: "password_reset", ...opts });
}

export async function sendMagicLinkMail(to: string, url: string, opts?: MailCallOptions) {
  return sendSystemMail({ to, ...mailTexts.magicLink(url, currentMailLang(url)), template: "magic_link", ...opts });
}

export async function sendWelcomeMail(to: string, name: string, opts?: MailCallOptions) {
  return sendSystemMail({ to, ...mailTexts.welcome(name, currentMailLang()), template: "welcome", ...opts });
}

export async function sendSecurityNoticeMail(to: string, eventSummary: string, opts?: MailCallOptions) {
  return sendSystemMail({ to, ...mailTexts.securityNotice(eventSummary, currentMailLang()), template: "security_notice", ...opts });
}

export async function sendExistingAccountMail(to: string, opts?: MailCallOptions) {
  return sendSystemMail({ to, ...mailTexts.existingAccount(currentMailLang()), template: "existing_account", ...opts });
}

export async function sendLocalMail(to: string, subject: string, body: string) {
  const res = await sendSystemMail({ to, subject, text: body, template: "generic" });
  return res.id;
}

type DeliveryRow = {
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
};
const DELIVERY_COLUMNS =
  "id, to_email, subject, template, provider, status, provider_message_id, attempts, last_error, created_at, sent_at";

function toRecord(r: DeliveryRow): MailDeliveryRecord {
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

export async function getMailDeliveryStatus(id: string): Promise<MailDeliveryRecord | null> {
  const res = await query<DeliveryRow>(`select ${DELIVERY_COLUMNS} from mail_outbox where id = $1`, [id]);
  return res.rows[0] ? toRecord(res.rows[0]) : null;
}

export async function listRecentMailDeliveries(limit = 20): Promise<MailDeliveryRecord[]> {
  const res = await query<DeliveryRow>(`select ${DELIVERY_COLUMNS} from mail_outbox order by created_at desc limit $1`, [
    Math.max(1, Math.min(100, limit)),
  ]);
  return res.rows.map(toRecord);
}
