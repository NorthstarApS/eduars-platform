import { createHmac, timingSafeEqual, createHash } from "node:crypto";
import { query } from "./db.server";
import { optionalEnv } from "./env.server";
import { uid } from "../lib/classroom/id";
import { ensurePersonalWorkspace } from "./authz.server";
import { loadWorkspace, saveWorkspace } from "./workspace.server";
import { SKOLEABC_PACK_LESSONS, SKOLEABC_PACK_QUIZZES, SKOLEABC_PACK_TITLE } from "../lib/skoleabc-pack";

export type SkoleAbcEvent = {
  id: string;
  type: "purchase.completed" | "purchase.refunded" | "purchase.cancelled";
  productCode: string;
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

export async function handleSkoleAbcEvent(event: SkoleAbcEvent) {
  const existing = await query("select id from webhook_receipts where source = 'skoleabc' and idempotency_key = $1", [event.id]);
  if (existing.rowCount) return { ok: true as const, duplicate: true as const };

  await query("insert into webhook_receipts (id, source, idempotency_key, payload) values ($1,'skoleabc',$2,$3)", [
    uid("wh"),
    event.id,
    event,
  ]);

  if (event.type === "purchase.completed") {
    const claim = uid("claim");
    const hash = createHash("sha256").update(claim).digest("hex");
    await query(
      "insert into product_grants (id, claim_token_hash, product_code, status) values ($1,$2,$3,'pending')",
      [uid("grant"), hash, event.productCode],
    );
    await query("insert into audit_events (action, target, payload) values ('skoleabc.purchase',$1,$2)", [
      event.productCode,
      { eventId: event.id },
    ]);
    return { ok: true as const, duplicate: false as const, claimToken: claim };
  }

  if (event.type === "purchase.refunded" || event.type === "purchase.cancelled") {
    await query("update product_grants set status = $2 where product_code = $1 and status in ('pending','claimed')", [
      event.productCode,
      event.type === "purchase.refunded" ? "refunded" : "cancelled",
    ]);
    await query(
      `update entitlements set status = 'revoked'
       where source = 'skoleabc_access' and payload->>'productCode' = $1`,
      [event.productCode],
    );
    return { ok: true as const, duplicate: false as const };
  }

  return { ok: false as const, error: "unknown-event" as const };
}

export async function claimGrant(userId: string, claimToken: string) {
  const hash = createHash("sha256").update(claimToken).digest("hex");
  const found = await query<{ id: string; product_code: string; status: string }>(
    "select id, product_code, status from product_grants where claim_token_hash = $1",
    [hash],
  );
  const grant = found.rows[0];
  if (!grant || grant.status !== "pending") return { ok: false as const, error: "invalid-claim" as const };
  await query("update product_grants set status = 'claimed', user_id = $2, claimed_at = now() where id = $1", [grant.id, userId]);
  await query(
    "insert into entitlements (id, subject_type, subject_id, source, status, payload) values ($1,'user',$2,'skoleabc_access','active',$3)",
    [uid("ent"), userId, { productCode: grant.product_code, pack: SKOLEABC_PACK_TITLE }],
  );
  const workspaceId = await ensurePersonalWorkspace(userId, "Lærer");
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
  await saveWorkspace(userId, workspaceId, loaded.revision, { ...loaded.state, lessons, quizzes });
  return {
    ok: true as const,
    productCode: grant.product_code,
    packTitle: SKOLEABC_PACK_TITLE,
    lessonTitles: SKOLEABC_PACK_LESSONS.map((lesson) => lesson.title),
    quizTitles: SKOLEABC_PACK_QUIZZES.map((quiz) => quiz.title),
  };
}
