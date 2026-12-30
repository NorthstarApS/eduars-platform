import { createHmac, timingSafeEqual, createHash } from "node:crypto";
import { query, withTx } from "./db.server";
import { optionalEnv } from "./env.server";
import { uid } from "../lib/classroom/id";
import { checkRateLimit, clientIpFromRequest, rateLimitResponse } from "./rate-limit.server";
import { ensurePersonalWorkspace } from "./authz.server";
import { loadWorkspace, saveWorkspace } from "./workspace.server";
import { cleanClaimCode } from "../lib/skoleabc-claim";
import { SKOLEABC_PACK_LESSONS, SKOLEABC_PACK_QUIZZES, SKOLEABC_PACK_TITLE } from "../lib/skoleabc-pack";

export type SkoleAbcEvent = {
  id: string;
  type: "purchase.completed" | "purchase.refunded" | "purchase.cancelled";
  productCode: string;
  /** Order number in SkoleABC. Needed for a refund to find the right purchase. */
  orderId?: string;
  email?: string;
  occurredAt: string;
};

function secret() {
  return optionalEnv("EDUARS_SKOLEABC_WEBHOOK_SECRET");
}

export function signPayload(raw: string, timestamp: string) {
  return createHmac("sha256", secret()).update(`${timestamp}.${raw}`).digest("hex");
}

const HEX_SHA256 = /^[0-9a-fA-F]{64}$/;

export function verifySignature(raw: string, timestamp: string, signature: string) {
  if (!secret()) return false;
  const age = Math.abs(Date.now() - Number(timestamp));
  if (!Number.isFinite(age) || age > 5 * 60 * 1000) return false;
  // Compare the HMAC bytes, not the hex text. Odd length, non-hex and UTF-8 lookalikes are rejected first.
  if (!HEX_SHA256.test(signature)) return false;
  const expected = Buffer.from(signPayload(raw, timestamp), "hex");
  const given = Buffer.from(signature, "hex");
  return expected.length === 32 && given.length === 32 && timingSafeEqual(expected, given);
}

const EVENT_TYPES = new Set(["purchase.completed", "purchase.refunded", "purchase.cancelled"]);

function trimmedField(value: unknown, max: number): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).trim();
  if (!text || text.length > max) return null;
  return text;
}

/** Reads a signed webhook body. Invalid JSON or missing fields must not throw. */
export function parseSkoleAbcEvent(value: unknown): SkoleAbcEvent | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const id = trimmedField(row.id, 200);
  const type = trimmedField(row.type, 64);
  const productCode = trimmedField(row.productCode, 128);
  const occurredAt = trimmedField(row.occurredAt, 64);
  if (!id || !type || !productCode || !occurredAt) return null;
  const event: SkoleAbcEvent = { id, type: type as SkoleAbcEvent["type"], productCode, occurredAt };
  if (row.orderId !== undefined && row.orderId !== null && row.orderId !== "") {
    const orderId = trimmedField(row.orderId, 128);
    if (!orderId) return null;
    event.orderId = orderId;
  }
  if (row.email !== undefined && row.email !== null && row.email !== "") {
    if (typeof row.email !== "string" || row.email.length > 320) return null;
    event.email = row.email;
  }
  return event;
}

export function readSkoleAbcWebhookBody(raw: string):
  | { ok: true; event: SkoleAbcEvent }
  | { ok: false; error: "invalid-json" | "invalid-event" } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "invalid-json" };
  }
  const event = parseSkoleAbcEvent(parsed);
  return event ? { ok: true, event } : { ok: false, error: "invalid-event" };
}

const MAX_WEBHOOK_BYTES = 64 * 1024;

export async function skoleAbcWebhookResponse(request: Request): Promise<Response> {
  // Without a trusted proxy everybody shares one address, so only unsigned calls count against the limit.
  // Otherwise a stranger could use it up and keep real purchases and refunds out.
  const tooLarge = () => Response.json({ ok: false, error: "too-large" }, { status: 413 });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_WEBHOOK_BYTES) return tooLarge();
  const raw = await request.text();
  if (raw.length > MAX_WEBHOOK_BYTES) return tooLarge();
  const timestamp = request.headers.get("x-eduars-timestamp") ?? "";
  const signature = request.headers.get("x-eduars-signature") ?? "";
  if (!verifySignature(raw, timestamp, signature)) {
    const rl = checkRateLimit("skoleabc.webhook", clientIpFromRequest(request), { max: 60, windowMs: 60_000 });
    if (!rl.allowed) return rateLimitResponse(rl);
    return Response.json({ ok: false, error: "invalid-signature" }, { status: 401 });
  }
  const body = readSkoleAbcWebhookBody(raw);
  if (!body.ok) return Response.json({ ok: false, error: body.error }, { status: 400 });
  const result = await handleSkoleAbcEvent(body.event);
  const status = result.ok === false && result.error === "invalid-event" ? 400 : 200;
  return Response.json(result, { status });
}

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/**
 * The claim code is derived from the event id, so a redelivered purchase gives the same code even
 * though only its hash is stored. The prefix keeps it apart from signatures, which start with a timestamp.
 */
export function claimTokenFor(eventId: string) {
  if (!secret()) throw new Error("skoleabc-secret-missing");
  return `claim_${createHmac("sha256", secret()).update(`claim-token:v1:${eventId}`).digest("base64url")}`;
}

/** Stored on the receipt, so refunds without a safe match can be followed up by hand. */
type RefundOutcome = "revoked" | "already-revoked" | "unmatched";

export async function handleSkoleAbcEvent(input: SkoleAbcEvent) {
  const event = parseSkoleAbcEvent(input);
  if (!event) return { ok: false as const, error: "invalid-event" as const };
  // Unknown types must not consume the event id: a later valid delivery of the same id still counts.
  if (!EVENT_TYPES.has(event.type)) return { ok: false as const, error: "unknown-event" as const };
  const orderId = String(event.orderId ?? "").trim() || null;
  // One transaction, so a refund is never recorded as handled while the access is still open.
  return withTx(async (q) => {
    // Refunds for the same product wait for each other, so none of them decides on a half-updated list.
    await q("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`skoleabc:${event.productCode}`]);
    const receipt = await q(
      `insert into webhook_receipts (id, source, idempotency_key, payload) values ($1,'skoleabc',$2,$3)
       on conflict (source, idempotency_key) do nothing returning id`,
      [uid("wh"), event.id, event],
    );
    if (!receipt.rowCount) {
      return { ok: true as const, duplicate: true as const, ...(event.type === "purchase.completed" ? await reissueClaim(q, event) : {}) };
    }

    if (event.type === "purchase.completed") {
      const claim = claimTokenFor(event.id);
      // The refund may have arrived first. The purchase is still recorded, but closed from the start.
      const status = (await earlierRefund(q, event, orderId)) ?? "pending";
      await q(
        `insert into product_grants (id, claim_token_hash, product_code, status, order_ref, source_event_id)
         values ($1,$2,$3,$4,$5,$6)`,
        [uid("grant"), sha256(claim), event.productCode, status, orderId, event.id],
      );
      await q("insert into audit_events (action, target, payload) values ('skoleabc.purchase',$1,$2)", [
        event.productCode,
        { eventId: event.id },
      ]);
      if (status !== "pending") return { ok: true as const, duplicate: false as const, revoked: true as const };
      return { ok: true as const, duplicate: false as const, claimToken: claim };
    }

    if (event.type === "purchase.refunded" || event.type === "purchase.cancelled") {
      const outcome = await recordRefund(q, event, orderId);
      await q("update webhook_receipts set outcome = $2 where source = 'skoleabc' and idempotency_key = $1", [event.id, outcome]);
      if (outcome === "unmatched") console.warn(`[skoleabc] refund without a safe match, nothing revoked: event=${event.id}`);
      return { ok: true as const, duplicate: false as const };
    }

    return { ok: false as const, error: "unknown-event" as const };
  });
}

/** Gives the code again for a redelivered purchase, unless the purchase has been refunded or cancelled. */
async function reissueClaim(q: typeof query, event: SkoleAbcEvent) {
  const claim = claimTokenFor(event.id);
  // Purchases from before derived codes have another hash. They get no code here, as before.
  const res = await q<{ status: string }>(
    "select status from product_grants where source_event_id = $1 and product_code = $2 and claim_token_hash = $3",
    [event.id, event.productCode, sha256(claim)],
  );
  if (!res.rows[0]) return {};
  return ["pending", "claimed"].includes(res.rows[0].status) ? { claimToken: claim } : { revoked: true as const };
}

/**
 * Looks for a refund or cancellation of the same order that happened after this purchase but was
 * received before it. A later purchase on the same order is a new one and stays open. Times that
 * cannot be read count as a refund of this purchase, so nobody gets access by mistake.
 */
async function earlierRefund(q: typeof query, event: SkoleAbcEvent, orderId: string | null) {
  if (!orderId) return null;
  const res = await q<{ type: string; occurred_at: string | null }>(
    `select payload->>'type' as type, payload->>'occurredAt' as occurred_at from webhook_receipts
     where source = 'skoleabc' and payload->>'type' in ('purchase.refunded', 'purchase.cancelled')
       and payload->>'productCode' = $1 and trim(payload->>'orderId') = $2
     order by received_at desc`,
    [event.productCode, orderId],
  );
  const bought = Date.parse(event.occurredAt);
  const match = res.rows.find((row) => !(Date.parse(row.occurred_at ?? "") < bought));
  if (!match) return null;
  return match.type === "purchase.refunded" ? "refunded" : "cancelled";
}

type GrantRow = { id: string; user_id: string | null; status: string };

/**
 * Finds the purchase a refund belongs to. An order number decides alone. Without one, the e-mail is
 * only used when that buyer has made exactly one purchase of the product, ever.
 */
async function findRefundedGrants(q: typeof query, event: SkoleAbcEvent, orderId: string | null): Promise<GrantRow[]> {
  if (orderId) {
    const res = await q<GrantRow>(
      "select id, user_id, status from product_grants where product_code = $1 and order_ref = $2 for update",
      [event.productCode, orderId],
    );
    return res.rows;
  }
  const email = String(event.email ?? "").trim().toLowerCase();
  if (!email) return [];
  const res = await q<GrantRow>(
    `select g.id, g.user_id, g.status from product_grants g
     join webhook_receipts r on r.source = 'skoleabc' and r.idempotency_key = g.source_event_id
     where g.product_code = $1 and lower(trim(r.payload->>'email')) = $2
     for update of g`,
    [event.productCode, email],
  );
  return res.rows.length === 1 ? res.rows : [];
}

async function recordRefund(q: typeof query, event: SkoleAbcEvent, orderId: string | null): Promise<RefundOutcome> {
  const grants = await findRefundedGrants(q, event, orderId);
  // Nobody loses access on a guess. The receipt keeps the event for manual follow-up.
  if (!grants.length) return "unmatched";
  const open = grants.filter((grant) => grant.status === "pending" || grant.status === "claimed");
  for (const grant of open) {
    await q("update product_grants set status = $2 where id = $1", [
      grant.id,
      event.type === "purchase.refunded" ? "refunded" : "cancelled",
    ]);
    if (grant.user_id) {
      await q(
        `update entitlements set status = 'revoked'
         where source = 'skoleabc_access' and subject_type = 'user' and subject_id = $1 and payload->>'grantId' = $2`,
        [grant.user_id, grant.id],
      );
    }
  }
  return open.length ? "revoked" : "already-revoked";
}

export async function claimGrant(userId: string, claimToken: string) {
  const hash = sha256(cleanClaimCode(claimToken));
  const claim = await withTx(async (q) => {
    // One statement decides the winner, so two simultaneous claims cannot both get access.
    const claimed = await q<{ id: string; product_code: string }>(
      `update product_grants set status = 'claimed', user_id = $2, claimed_at = now()
       where claim_token_hash = $1 and status = 'pending' returning id, product_code`,
      [hash, userId],
    );
    const grant = claimed.rows[0];
    if (!grant) {
      // The same user may retry, e.g. if the material import failed the first time.
      const own = await q<{ product_code: string }>(
        "select product_code from product_grants where claim_token_hash = $1 and status = 'claimed' and user_id = $2",
        [hash, userId],
      );
      return own.rows[0] ? { productCode: own.rows[0].product_code, again: true } : null;
    }
    await q(
      "insert into entitlements (id, subject_type, subject_id, source, status, payload) values ($1,'user',$2,'skoleabc_access','active',$3)",
      [uid("ent"), userId, { productCode: grant.product_code, pack: SKOLEABC_PACK_TITLE, grantId: grant.id }],
    );
    return { productCode: grant.product_code, again: false };
  });
  // One answer for unknown, used, refunded and cancelled codes, so it cannot be used to probe codes.
  if (!claim) return { ok: false as const, error: "invalid-claim" as const };

  try {
    await importPack(userId);
  } catch (error) {
    // The access is already saved. The same user can send the code again to get the material.
    console.error(`[skoleabc] pack import failed: ${error instanceof Error ? error.message : "unknown"}`);
    return { ok: false as const, error: "import-failed" as const };
  }
  return {
    ok: true as const,
    alreadyClaimed: claim.again,
    productCode: claim.productCode,
    packTitle: SKOLEABC_PACK_TITLE,
    lessonTitles: SKOLEABC_PACK_LESSONS.map((lesson) => lesson.title),
    quizTitles: SKOLEABC_PACK_QUIZZES.map((quiz) => quiz.title),
  };
}

/** The answer to POST /api/skoleabc/claim for a signed-in user. */
export async function claimResponse(userId: string, request: Request): Promise<Response> {
  const limit = checkRateLimit("skoleabc.claim", userId, { max: 20, windowMs: 60_000 });
  if (!limit.allowed) return rateLimitResponse(limit);
  const body = (await request.json().catch(() => null)) as { claimToken?: unknown } | null;
  const result = await claimGrant(userId, typeof body?.claimToken === "string" ? body.claimToken : "");
  const status = result.ok ? 200 : result.error === "import-failed" ? 503 : 400;
  return Response.json(result, { status, headers: { "cache-control": "no-store" } });
}

/** Adds missing pack material. Starts over from fresh data if the teacher saved in the meantime. */
async function importPack(userId: string) {
  const workspaceId = await ensurePersonalWorkspace(userId, "Lærer");
  for (let attempt = 0; attempt < 5; attempt++) {
    const loaded = await loadWorkspace(userId, workspaceId);
    const lessons = [...loaded.state.lessons];
    for (const lesson of SKOLEABC_PACK_LESSONS) {
      const id = `${workspaceId}-${lesson.id}`;
      if (!lessons.some((item) => item.id === id || item.title === lesson.title)) {
        lessons.push({ ...lesson, id, steps: lesson.steps.map((step) => ({ ...step, id: `${id}-${step.id}` })) });
      }
    }
    const quizzes = [...loaded.state.quizzes];
    for (const quiz of SKOLEABC_PACK_QUIZZES) {
      const id = `${workspaceId}-${quiz.id}`;
      if (!quizzes.some((item) => item.id === id || item.title === quiz.title)) {
        quizzes.push({ ...quiz, id, questions: quiz.questions.map((question) => ({ ...question, id: `${id}-${question.id}` })) });
      }
    }
    if (lessons.length === loaded.state.lessons.length && quizzes.length === loaded.state.quizzes.length) return;
    const saved = await saveWorkspace(userId, workspaceId, loaded.revision, { ...loaded.state, lessons, quizzes });
    if (saved.ok) return;
  }
  throw new Error("pack-import-conflict");
}
