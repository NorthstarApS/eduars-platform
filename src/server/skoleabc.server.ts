import { createHmac, timingSafeEqual, createHash } from "node:crypto";
import { query, withTx } from "./db.server";
import { optionalEnv } from "./env.server";
import { uid } from "../lib/classroom/id";
import { ensurePersonalWorkspace } from "./authz.server";
import { loadWorkspace, saveWorkspace } from "./workspace.server";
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

export function verifySignature(raw: string, timestamp: string, signature: string) {
  if (!secret()) return false;
  const age = Math.abs(Date.now() - Number(timestamp));
  if (!Number.isFinite(age) || age > 5 * 60 * 1000) return false;
  const expected = signPayload(raw, timestamp);
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

const EVENT_TYPES = new Set(["purchase.completed", "purchase.refunded", "purchase.cancelled"]);

export function parseSkoleAbcEvent(raw: string): SkoleAbcEvent | null {
  let value: Record<string, unknown>;
  try {
    value = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const required = (v: unknown) => typeof v === "string" && v.length > 0 && v.length <= 200;
  const optional = (v: unknown) => v === undefined || v === null || v === "" || required(v);
  if (!required(value.id) || !required(value.productCode) || !EVENT_TYPES.has(String(value.type))) return null;
  if (!optional(value.orderId) || !optional(value.email)) return null;
  return value as SkoleAbcEvent;
}

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/** Derived from the event, so the sender gets the same token again if the first answer was lost. */
function claimTokenFor(eventId: string) {
  return `claim_${createHmac("sha256", secret()).update(`claim-token:${eventId}`).digest("base64url")}`;
}

type EventOutcome = "granted" | "refunded-before-purchase" | "revoked" | "already-revoked" | "unmatched";

export async function handleSkoleAbcEvent(event: SkoleAbcEvent) {
  if (!secret()) throw new Error("missing-env:EDUARS_SKOLEABC_WEBHOOK_SECRET");
  const orderId = event.orderId?.trim() || null;

  // One transaction: a failure leaves no receipt, so the sender's retry is handled as new.
  return withTx(async (q) => {
    // Purchase and refund for the same product wait for each other, whichever arrives first.
    await q("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`skoleabc:${event.productCode}`]);
    const receipt = await q(
      `insert into webhook_receipts (id, source, idempotency_key, payload) values ($1,'skoleabc',$2,$3)
       on conflict (source, idempotency_key) do nothing returning id`,
      [uid("wh"), event.id, event],
    );
    if (!receipt.rowCount) {
      const pending =
        event.type === "purchase.completed" &&
        (await q("select 1 from product_grants where claim_token_hash = $1 and status = 'pending'", [sha256(claimTokenFor(event.id))]))
          .rowCount;
      return { ok: true as const, duplicate: true as const, ...(pending ? { claimToken: claimTokenFor(event.id) } : {}) };
    }

    const result =
      event.type === "purchase.completed" ? await recordPurchase(q, event, orderId) : await recordRefund(q, event, orderId);
    await q("update webhook_receipts set outcome = $2 where source = 'skoleabc' and idempotency_key = $1", [event.id, result.outcome]);
    await q("insert into audit_events (action, target, payload) values ($1,$2,$3)", [
      event.type === "purchase.completed" ? "skoleabc.purchase" : "skoleabc.refund",
      event.productCode,
      { eventId: event.id, orderId, outcome: result.outcome },
    ]);
    return { ok: true as const, duplicate: false as const, ...result };
  });
}

async function recordPurchase(
  q: typeof query,
  event: SkoleAbcEvent,
  orderId: string | null,
): Promise<{ outcome: EventOutcome; claimToken?: string }> {
  const earlier = orderId
    ? await q<{ type: string }>(
        `select payload->>'type' as type from webhook_receipts
         where source = 'skoleabc' and outcome = 'unmatched' and payload->>'productCode' = $1 and trim(payload->>'orderId') = $2
         limit 1`,
        [event.productCode, orderId],
      )
    : null;
  const refundType = earlier?.rows[0]?.type;
  const status = refundType ? (refundType === "purchase.refunded" ? "refunded" : "cancelled") : "pending";
  const claimToken = claimTokenFor(event.id);
  await q(
    `insert into product_grants (id, claim_token_hash, product_code, status, order_ref, source_event_id)
     values ($1,$2,$3,$4,$5,$6)`,
    [uid("grant"), sha256(claimToken), event.productCode, status, orderId, event.id],
  );
  return refundType ? { outcome: "refunded-before-purchase" } : { outcome: "granted", claimToken };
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
  const email = event.email?.trim().toLowerCase();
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

async function recordRefund(q: typeof query, event: SkoleAbcEvent, orderId: string | null): Promise<{ outcome: EventOutcome }> {
  const grants = await findRefundedGrants(q, event, orderId);
  // Nobody loses access on a guess. The receipt keeps the event for manual follow-up.
  if (!grants.length) return { outcome: "unmatched" };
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
  return { outcome: open.length ? "revoked" : "already-revoked" };
}

export async function claimGrant(userId: string, claimToken: string) {
  const hash = sha256(claimToken);
  const productCode = await withTx(async (q) => {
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
      return own.rows[0]?.product_code ?? null;
    }
    await q(
      "insert into entitlements (id, subject_type, subject_id, source, status, payload) values ($1,'user',$2,'skoleabc_access','active',$3)",
      [uid("ent"), userId, { productCode: grant.product_code, pack: SKOLEABC_PACK_TITLE, grantId: grant.id }],
    );
    return grant.product_code;
  });
  if (!productCode) return { ok: false as const, error: "invalid-claim" as const };

  await importPack(userId);
  return {
    ok: true as const,
    productCode,
    packTitle: SKOLEABC_PACK_TITLE,
    lessonTitles: SKOLEABC_PACK_LESSONS.map((lesson) => lesson.title),
    quizTitles: SKOLEABC_PACK_QUIZZES.map((quiz) => quiz.title),
  };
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
