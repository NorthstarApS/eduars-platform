/**
 * Sends the same kind of events as the plugin to a local Eduars and checks the answers.
 * This is NOT the plugin: it checks the contract, not the PHP code. Loopback only.
 *
 *   EDUARS_SKOLEABC_WEBHOOK_SECRET=<synthetic> node send-synthetic-events.mjs http://127.0.0.1:4688
 */
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";

const base = new URL(process.argv[2] ?? "http://127.0.0.1:4688");
assert.equal(base.hostname, "127.0.0.1", "only a local instance");
const secret = process.env.EDUARS_SKOLEABC_WEBHOOK_SECRET;
assert.ok(secret, "set EDUARS_SKOLEABC_WEBHOOK_SECRET to a synthetic value");

const sign = (raw, timestamp, key) => createHmac("sha256", key).update(`${timestamp}.${raw}`).digest("hex");
const vector = JSON.parse(readFileSync(new URL("./vector.json", import.meta.url), "utf8"));
assert.equal(sign(vector.raw, vector.timestamp, vector.secret), vector.signature);

const run = Date.now();
let clock = run;
const event = (order, type, { code = "test-pakke", generation = 1, at = ++clock } = {}) => ({
  id: `wc:${run}${order}:${code}:${type}:${generation}`,
  type: `purchase.${type}`,
  productCode: code,
  orderId: `${run}${order}`,
  occurredAt: new Date(at).toISOString(),
});
async function send(e, { key = secret, to = base, age = 0 } = {}) {
  const raw = JSON.stringify(e);
  const timestamp = String(Date.now() - age);
  const res = await fetch(new URL("/api/skoleabc/webhook", to), {
    method: "POST",
    redirect: "error",
    headers: { "content-type": "application/json", "x-eduars-timestamp": timestamp, "x-eduars-signature": sign(raw, timestamp, key) },
    body: raw,
  });
  return { status: res.status, ...(await res.json()) };
}
const code = /^claim_[A-Za-z0-9_-]{43}$/;
const done = [];
const ok = (name) => done.push(name);

const bought = event(1, "completed");
const first = await send(bought);
assert.equal(first.duplicate, false);
assert.match(first.claimToken, code);
ok("køb");

const again = await send(bought);
assert.deepEqual([again.duplicate, again.claimToken], [true, first.claimToken]);
ok("gensendelse giver samme kode");

const lost = event(2, "completed");
await send(lost); // The answer is thrown away, as if the connection was cut.
assert.match((await send(lost)).claimToken, code);
ok("tabt svar");

assert.equal((await send(event(1, "refunded"))).ok, true);
const refunded = await send(bought);
assert.deepEqual([refunded.revoked, refunded.claimToken], [true, undefined]);
ok("fuld refundering");

const [keep, drop] = [event(3, "completed"), event(3, "completed", { code: "test-pakke-2" })];
await send(keep);
await send(drop);
await send(event(3, "refunded", { code: "test-pakke-2" }));
assert.match((await send(keep)).claimToken, code);
assert.equal((await send(drop)).revoked, true);
ok("delvis refundering lukker kun det refunderede produkt");

await send(event(2, "cancelled"));
assert.equal((await send(lost)).revoked, true);
ok("annullering");
assert.match((await send(event(2, "completed", { generation: 2 }))).claimToken, code);
ok("genåbnet ordre får ny kode");

const late = event(4, "completed");
await send(event(4, "refunded"));
const closed = await send(late);
assert.deepEqual([closed.ok, closed.revoked, closed.claimToken], [true, true, undefined]);
ok("refundering før køb");

const wrong = event(5, "completed");
assert.equal((await send(wrong, { key: `${secret}x` })).status, 401);
assert.equal((await send(wrong, { age: 6 * 60_000 })).status, 401);
assert.equal((await send(wrong)).duplicate, false, "a refused event is not recorded");
ok("forkert og for gammel signatur");

const down = event(6, "completed");
await assert.rejects(send(down, { to: new URL("http://127.0.0.1:9") }));
assert.equal((await send(down)).duplicate, false);
ok("Eduars nede, derefter samme id igen");

for (const name of done) console.log(`ok - ${name}`);
