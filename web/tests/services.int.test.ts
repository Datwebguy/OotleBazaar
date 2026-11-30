/**
 * Integration tests: application services + PostgreSQL + simulated contract.
 * Requires a local Postgres (DATABASE_URL, default bazaar_test). Simulation network only.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import * as B from "../src/server/bazaar";
import { sql } from "../src/server/db";
import { CSV_CLEANING_SPEC } from "../src/lib/demoServices";
import { sha256Hex } from "../src/lib/canonical";

// Practice-ledger fixtures: one practice group (preview ledger only).
const PROVIDER = "usr_ada", BUYER = "usr_bola", OTHER = "usr_chidi";
// Real-account fixtures for live-network tests (no practice group).
const RB = "usr_real_buyer", RP = "usr_real_provider", RO = "usr_real_other";
let serviceId = "", realServiceId = "";

const csv = (s: string) => new TextEncoder().encode(s);

async function hire(buyer = BUYER) {
  const src = await B.storeFile(buyer, "customers.csv", "text/csv", csv("id,email\n1, A@X.COM \n"));
  const inputs = { source_csv: src, target_schema: "id:integer\nemail:email", cleaning_rules: "trim and lowercase emails", row_removal_policy: "never_remove" };
  const prepared = await B.prepareJob(buyer, serviceId, 1, inputs);
  const job = await B.createJob(buyer, prepared, inputs);
  return { job, prepared, inputs };
}

async function deliver(jobId: string, body = "id,email\n1,a@x.com\n") {
  const out = await B.storeFile(PROVIDER, "clean.csv", "text/csv", csv(body));
  const rep = await B.storeFile(PROVIDER, "report.md", "text/markdown", csv("Row 1: email trimmed and lowercased."));
  return B.submitDelivery(PROVIDER, jobId, {
    description: "Normalized file and change report",
    outputs: [{ output_name: "normalized_csv", file_id: out.id }, { output_name: "change_report", file_id: rep.id }],
  });
}

const expectErr = async (p: Promise<unknown>, code: string, msg?: string) => {
  await expect(p).rejects.toMatchObject({ code, ...(msg ? { message: expect.stringContaining(msg) } : {}) });
};

beforeAll(async () => {
  await sql.unsafe("drop schema public cascade; create schema public;");
  await B.init();
  const mk = async (id: string, name: string, group: string | null) => {
    await sql`insert into users (id, display_name, description, is_demo, practice_group) values (${id}, ${name}, '', ${group !== null}, ${group})`;
    const pk = sha256Hex("sim-pk:" + id);
    await sql`insert into wallets (id, user_id, network, account_address, public_key, wallet_type) values (${"wal_" + id}, ${id}, 'simulation', ${"sim_" + pk.slice(0, 16)}, ${pk}, 'simulation')`;
  };
  for (const id of [PROVIDER, BUYER, OTHER]) await mk(id, id, "pg_test");
  for (const id of [RB, RP, RO]) await mk(id, id, null);
  serviceId = (await B.publishService(PROVIDER, CSV_CLEANING_SPEC) as { service_id: string }).service_id;
  realServiceId = (await B.publishService(RP, CSV_CLEANING_SPEC) as { service_id: string }).service_id;
});

describe("services", () => {
  it("seeds a published, searchable, hashed CSV service", async () => {
    const s = await B.getService(serviceId);
    expect(s.version).toBe(1);
    expect(s.specification.name).toBe(CSV_CLEANING_SPEC.name);
    expect(s.specification_hash).toMatch(/^[0-9a-f]{64}$/);
    expect((await B.searchServices({ category: "data-services", viewer_id: BUYER })).results.length).toBe(1);
    expect((await B.searchServices({ viewer_id: BUYER })).results.length).toBe(1);
    expect((await B.searchServices({ q: "plumbing", viewer_id: BUYER })).results.length).toBe(0);
  });
  it("keeps practice and real listings apart", async () => {
    expect((await B.searchServices({})).results.map((x) => x.service_id)).toEqual([realServiceId]); // visitors see only real listings
    expect((await B.searchServices({ viewer_id: RB })).results.map((x) => x.service_id)).toEqual([realServiceId]);
    expect((await B.searchServices({ viewer_id: BUYER })).results.map((x) => x.service_id)).toEqual([serviceId]); // practice users see only their group's
    // a practice buyer cannot hire a real provider, nor a real buyer a practice one
    const inputs = { source_csv: await B.storeFile(BUYER, "p.csv", "text/csv", csv("id\n1\n")), target_schema: "id:integer", cleaning_rules: "trim", row_removal_policy: "never_remove" };
    await expectErr(B.prepareJob(BUYER, realServiceId, 1, inputs), "NOT_FOUND");
    await expectErr(B.prepareJob(RB, serviceId, 1, inputs), "NOT_FOUND");
    await expectErr(B.prepareJob(BUYER, serviceId, 1, inputs, "esmeralda"), "INVALID_INPUT");
    await expectErr(B.prepareJob(RB, realServiceId, 1, inputs, "simulation"), "INVALID_INPUT");
  });

  it("rejects an invalid spec and keeps published versions immutable at the database level", async () => {
    await expectErr(B.publishService(PROVIDER, { ...CSV_CLEANING_SPEC, acceptance_criteria: [] }), "INVALID_SPEC");
    await expect(sql`update service_spec_versions set name = 'x' where service_id = ${serviceId}`).rejects.toThrow(/immutable/);
    await expectErr(B.publishVersion(BUYER, serviceId, CSV_CLEANING_SPEC), "FORBIDDEN");
  });

  it("rejects invalid inputs and self-hiring", async () => {
    await expectErr(B.prepareJob(BUYER, serviceId, 1, { target_schema: "x" }), "INVALID_INPUTS");
    await expectErr(B.prepareJob(PROVIDER, serviceId, 1, {}), "INVALID_INPUT", "own service");
  });

  it("full approval path produces a verifiable completion record", async () => {
    const { job, prepared } = await hire();
    expect(job.status).toBe("funded");
    expect(job.transactions[0].status).toBe("simulated");
    expect(job.transactions[0].transaction_id.startsWith("sim:")).toBe(true);
    // repeat create is idempotent (same agreement hash -> same job)
    const again = await B.createJob(BUYER, prepared, job.inputs as Record<string, unknown>);
    expect(again.job_id).toBe(job.job_id);
    const d = await deliver(job.job_id);
    expect(d.status).toBe("delivered");
    const done = await B.approveDelivery(BUYER, job.job_id, 1);
    expect(done.status).toBe("released");
    expect(done.contract!.paid_to).toBe("provider");
    const v = await B.verifyCompletionRecord(done.completion_record_id!);
    expect(v.record.outcome).toBe("approved");
    expect(v.checks.filter((c) => c.result === "fail")).toEqual([]);
    expect(v.summary).toBe("partially_verified"); // settlement is simulated, honestly reported
    await expectErr(B.approveDelivery(BUYER, job.job_id, 1), "CONTRACT_REJECTED", "No delivery is awaiting review");
  });

  it("only parties can act or read; tampered agreements are rejected", async () => {
    const { job, prepared, inputs } = await hire();
    await expectErr(B.getJob(job.job_id, OTHER), "UNAUTHORIZED_OPERATION");
    await expectErr(B.approveDelivery(OTHER, job.job_id, 1), "UNAUTHORIZED_OPERATION");
    await expectErr(deliverAs(BUYER, job.job_id), "UNAUTHORIZED_OPERATION");
    const tampered = { ...prepared, agreement: { ...prepared.agreement, price: { amount: "1", asset_id: "TARI" } } };
    await expectErr(B.createJob(BUYER, tampered, inputs), "AGREEMENT_MISMATCH");
  });

  it("revision path: one revision, fresh review window, approved_after_revision", async () => {
    const { job } = await hire();
    await deliver(job.job_id);
    await expectErr(B.requestRevision(BUYER, job.job_id, { reason: "types wrong", unmet_criteria: ["not_a_criterion"] }), "INVALID_INPUT");
    const r = await B.requestRevision(BUYER, job.job_id, { reason: "emails not lowercased", unmet_criteria: ["types_match"] });
    expect(r.status).toBe("revision_requested");
    await deliver(job.job_id, "id,email\n1,a@x.com\n");
    await expectErr(B.requestRevision(BUYER, job.job_id, { reason: "again", unmet_criteria: ["types_match"] }), "REVISION_LIMIT");
    await expectErr(B.approveDelivery(BUYER, job.job_id, 1), "CONTRACT_REJECTED", "Not the latest delivery");
    const done = await B.approveDelivery(BUYER, job.job_id, 2);
    const rec = await B.getCompletionRecord(done.completion_record_id!);
    expect(rec.outcome).toBe("approved_after_revision");
    expect(done.deliveries.length).toBe(2); // both deliveries preserved
  });

  it("review timeout path is recorded as timeout_settled, never approval", async () => {
    const { job } = await hire();
    await deliver(job.job_id);
    await expectErr(B.claimReviewTimeout(PROVIDER, job.job_id), "CONTRACT_REJECTED", "Review period has not ended");
    await B.advanceSimClock(BUYER, job.windows.review + 1);
    await expectErr(B.approveDelivery(BUYER, job.job_id, 1), "CONTRACT_REJECTED", "Review period has ended");
    const done = await B.claimReviewTimeout(PROVIDER, job.job_id);
    expect(done.status).toBe("timeout_settled");
    expect((await B.getCompletionRecord(done.completion_record_id!)).outcome).toBe("timeout_settled");
  });

  it("refund path: expired is shown separately until the refund is claimed", async () => {
    const { job } = await hire();
    await expectErr(B.claimRefund(BUYER, job.job_id), "CONTRACT_REJECTED", "Delivery deadline has not passed");
    await B.advanceSimClock(BUYER, job.windows.delivery + 1);
    const expired = await B.getJob(job.job_id, BUYER);
    expect(expired.status).toBe("funded");
    expect(expired.derived_status).toContain("Expired");
    await expectErr(deliver(job.job_id), "CONTRACT_REJECTED", "Delivery deadline has passed");
    const done = await B.claimRefund(BUYER, job.job_id);
    expect(done.status).toBe("refunded");
    const v = await B.verifyCompletionRecord(done.completion_record_id!);
    expect(v.record.outcome).toBe("refunded");
    expect(v.record.evidence_hash).toBeNull();
  });

  it("a new service version does not change existing jobs", async () => {
    const { job } = await hire();
    const v2 = await B.publishVersion(PROVIDER, serviceId, { ...CSV_CLEANING_SPEC, pricing: { ...CSV_CLEANING_SPEC.pricing, price_amount: "9000000" } });
    expect(v2.version).toBe(2);
    const after = await B.getJob(job.job_id, BUYER);
    expect(after.service.version).toBe(1);
    expect(after.amount).toBe("5000000");
    expect((await B.getService(serviceId, 1)).specification.pricing.price_amount).toBe("5000000");
  });

  it("provider history counts outcomes separately and is not a score", async () => {
    const h = await B.providerHistory(PROVIDER);
    expect(h.timeout_settled_jobs).toBe(1);
    expect(h.refunded_jobs).toBe(1);
    expect(h.approved_after_revision).toBe(1);
    expect(h.first_submission_approvals).toBe(1);
    expect(h.buyer_approved_jobs).toBe(2);
    expect(h.note).toContain("not a quality score");
  });

  it("file access is limited to the job's parties", async () => {
    const f = await B.storeFile(BUYER, "x.csv", "text/csv", csv("a\n1\n"));
    await expectErr(B.readFile(f.id, OTHER), "FORBIDDEN");
    await expectErr(B.storeFile(BUYER, "x.exe", "application/x-msdownload", csv("MZ")), "UNSUPPORTED_FILE");
  });
});

describe("profile, wallet, notifications, idempotency", () => {
  it("validates and saves profile changes", async () => {
    await expectErr(B.updateProfile(BUYER, { display_name: "x" }), "INVALID_INPUT");
    const me = await B.updateProfile(BUYER, { display_name: "Bola A.", description: "Ops analyst" });
    expect(me.user.display_name).toBe("Bola A.");
  });
  it("links only well-formed payout addresses and never asks for keys", async () => {
    await expectErr(B.linkWallet(RO, { network: "esmeralda", address: "0xdeadbeef" }), "INVALID_INPUT");
    await expectErr(B.linkWallet(RO, { network: "mainnet", address: "otl_esm_1qqqqqqqqqqqqqqqqqqqqqqqqq" }), "INVALID_INPUT");
    // practice accounts never link real wallets
    const addr = "otl_esm_1djl4wl7qthlcrtwl9v6mv3jdv0zzkhcudxv8aknkyh2t6xehlafcgnst64rul8a7cmavg00qcg6ttysynkhrqmd5uugsela20f7gzus6ld28u";
    await expectErr(B.linkWallet(BUYER, { network: "esmeralda", address: addr }), "FORBIDDEN");
  });
  it("notifies the other party, not the actor, and tracks unread", async () => {
    await B.markNotificationsSeen(PROVIDER);
    await new Promise((r) => setTimeout(r, 20));
    const { job } = await hire();
    const n = await B.notifications(PROVIDER);
    expect(n.items.some((i) => i.job_id === job.job_id && i.text.startsWith("New order"))).toBe(true);
    expect(n.unread).toBeGreaterThan(0);
    const mine = await B.notifications(BUYER);
    expect(mine.items.some((i) => i.job_id === job.job_id && i.text.startsWith("New order"))).toBe(false);
    await B.markNotificationsSeen(PROVIDER);
    expect((await B.notifications(PROVIDER)).unread).toBe(0);
  });
  it("replays a stored response for a repeated idempotency key and rejects reuse on another route", async () => {
    await B.idempotentStore(BUYER, "key-12345678", "POST /api/jobs/x/approve", 200, { ok: 1 });
    expect(await B.idempotentReplay(BUYER, "key-12345678", "POST /api/jobs/x/approve")).toEqual({ status: 200, response: { ok: 1 } });
    await expectErr(B.idempotentReplay(BUYER, "key-12345678", "POST /api/jobs/x/refund"), "IDEMPOTENCY_KEY_REUSED");
    expect(await B.idempotentReplay(PROVIDER, "key-12345678", "POST /api/jobs/x/approve")).toBeNull();
  });
});

async function deliverAs(who: string, jobId: string) {
  const out = await B.storeFile(who, "c.csv", "text/csv", csv("a\n"));
  return B.submitDelivery(who, jobId, { description: "x", outputs: [{ output_name: "normalized_csv", file_id: out.id }] });
}

describe("recordLiveTransaction guards", () => {
  it("refuses unknown actions, preview jobs and non-parties", async () => {
    const { job } = await hire();
    const id = (job as { job_id: string }).job_id;
    const tx = "ab".repeat(32);
    await expectErr(B.recordLiveTransaction(BUYER, id, { action: "steal", transaction_id: tx }), "INVALID_INPUT");
    await expectErr(B.recordLiveTransaction(BUYER, id, { action: "approve", transaction_id: tx }), "INVALID_INPUT", "Preview");
    await expectErr(B.recordLiveTransaction(OTHER, id, { action: "approve", transaction_id: tx }), "UNAUTHORIZED_OPERATION");
  });
});

describe("linkWallet", () => {
  const ADDR = "otl_esm_1djl4wl7qthlcrtwl9v6mv3jdv0zzkhcudxv8aknkyh2t6xehlafcgnst64rul8a7cmavg00qcg6ttysynkhrqmd5uugsela20f7gzus6ld28u";
  const COMP = "component_" + "b5".repeat(32);
  it("stores the real account key and rejects wrong network, bad checksum and double claims", async () => {
    await B.linkWallet(RB, { network: "esmeralda", address: ADDR, account_component: COMP });
    const [w] = await sql`select public_key, account_component from wallets where user_id = ${RB} and network = 'esmeralda'`;
    expect(w.public_key).toBe("6cbf577fc05dff81addf2b35b6464d63c42b5f1c69987eda7625d4bd1b37ff53");
    expect(w.account_component).toBe(COMP);
    await expectErr(B.linkWallet(RB, { network: "mainnet", address: ADDR }), "INVALID_INPUT");
    await expectErr(B.linkWallet(RB, { network: "esmeralda", address: ADDR.slice(0, -1) + "q" }), "INVALID_INPUT");
    await expectErr(B.linkWallet(RB, { network: "esmeralda", address: ADDR, account_component: "component_xyz" }), "INVALID_INPUT");
    await expectErr(B.linkWallet(RO, { network: "esmeralda", address: ADDR }), "CONFLICT");
  });
});

describe("live-network (esmeralda) job with wallet requests and verified recording", () => {
  // --- test helpers: build a valid bech32m Ootle address and CBOR event bytes ---
  const CH = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
  const pm = (v: number[]) => { const G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]; let c = 1; for (const x of v) { const b = c >>> 25; c = ((c & 0x1ffffff) << 5) ^ x; for (let i = 0; i < 5; i++) if ((b >>> i) & 1) c ^= G[i]; } return c >>> 0; };
  const mkAddr = (fill: string) => {
    const hrp = "otl_esm_";
    const bytes = [...Buffer.from(fill.repeat(32) + "ee".repeat(32), "hex")];
    let acc = 0, bits = 0; const d: number[] = [];
    for (const b of bytes) { acc = (acc << 8) | b; bits += 8; while (bits >= 5) { bits -= 5; d.push((acc >> bits) & 31); acc &= (1 << bits) - 1; } }
    if (bits) d.push((acc << (5 - bits)) & 31);
    const exp = [...[...hrp].map((c) => c.charCodeAt(0) >> 5), 0, ...[...hrp].map((c) => c.charCodeAt(0) & 31)];
    const chk = pm([...exp, ...d, 0, 0, 0, 0, 0, 0]) ^ 0x2bc830a3;
    const sum = [0, 1, 2, 3, 4, 5].map((i) => (chk >>> (5 * (5 - i))) & 31);
    return hrp + "1" + [...d, ...sum].map((x) => CH[x]).join("");
  };
  const head = (m: number, n: number) => (n < 24 ? Buffer.from([m + n]) : Buffer.from([m + 24, n]));
  const txt = (s: string) => Buffer.concat([head(0x60, s.length), Buffer.from(s)]);
  const eventB64 = (topic: string, hash: string) => {
    const raw = txt(hash), val = Buffer.concat([head(0x40, raw.length), raw]);
    const map = Buffer.concat([Buffer.from([0xd9, 0x01, 0x00, 0xa1]), txt("agreement_hash"), val]);
    return Buffer.concat([Buffer.from([0x84, 0xf6, 0x58, 0x20]), Buffer.alloc(32, 7), txt(topic), map]).toString("base64");
  };
  const realFetch = globalThis.fetch;
  let jobId = "", agreementHash = "";
  const TX = "ab".repeat(32), COMPONENT = "component_" + "cc".repeat(32);

  beforeAll(async () => {
    await B.linkWallet(RB, { network: "esmeralda", address: "otl_esm_1djl4wl7qthlcrtwl9v6mv3jdv0zzkhcudxv8aknkyh2t6xehlafcgnst64rul8a7cmavg00qcg6ttysynkhrqmd5uugsela20f7gzus6ld28u", account_component: "component_" + "b5".repeat(32) });
    await B.linkWallet(RP, { network: "esmeralda", address: mkAddr("aa"), account_component: "component_" + "a1".repeat(32) });
    const src = await B.storeFile(RB, "c.csv", "text/csv", csv("id\n1\n"));
    const inputs = { source_csv: src, target_schema: "id:integer", cleaning_rules: "trim", row_removal_policy: "never_remove" };
    const prepared = await B.prepareJob(RB, realServiceId, 1, inputs, "esmeralda");
    const job = (await B.createJob(RB, prepared, inputs)) as { job_id: string; agreement_hash: string; status: string };
    jobId = job.job_id; agreementHash = job.agreement_hash;
    expect(job.status).toBe("awaiting_funding");
  });
  afterAll(() => { globalThis.fetch = realFetch; });

  it("builds fund instructions for the buyer only, with the real provider key and the exact windows", async () => {
    const r = await B.walletRequest(RB, jobId, "fund");
    const call = (r.instructions[2] as any).CallFunction;
    expect(r.expected_event).toBe("JobAgreement.AgreementFunded");
    expect(call.address).toBe("ab".repeat(32));
    expect(call.args[2].Literal).toBe("5820" + "aa".repeat(32)); // provider public key decoded from their address
    expect(call.args[6].Literal).toBe("5820" + agreementHash);
    await expectErr(B.walletRequest(RP, jobId, "fund"), "UNAUTHORIZED_OPERATION");
    await expectErr(B.walletRequest(RO, jobId, "fund"), "UNAUTHORIZED_OPERATION");
    await expectErr(B.walletRequest(RB, jobId, "approve"), "INVALID_STATE");
  });

  const stub = (decision: unknown, eventHash: string, txId = TX) => {
    globalThis.fetch = (async (u: string) => {
      const body = String(u).includes("/result") ? { result: { Finalized: { final_decision: decision } } } : { events: [[txId, eventB64("JobAgreement.AgreementFunded", eventHash)]] };
      return new Response(JSON.stringify(body), { status: 200 });
    }) as typeof fetch;
  };

  it("refuses to record funding the network has not confirmed", async () => {
    stub({ Abort: "rejected" }, agreementHash);
    await expectErr(B.recordLiveTransaction(RB, jobId, { action: "fund", transaction_id: TX, component_address: COMPONENT }), "TRANSACTION_NOT_VERIFIED");
    stub("Commit", "ee".repeat(32));
    await expectErr(B.recordLiveTransaction(RB, jobId, { action: "fund", transaction_id: TX, component_address: COMPONENT }), "TRANSACTION_NOT_VERIFIED");
    await expectErr(B.recordLiveTransaction(RP, jobId, { action: "fund", transaction_id: TX, component_address: COMPONENT }), "UNAUTHORIZED_OPERATION");
    const [j] = await sql`select status from jobs where id = ${jobId}`;
    expect(j.status).toBe("awaiting_funding");
  });

  it("records a confirmed funding once, and only once", async () => {
    stub("Commit", agreementHash);
    const j = (await B.recordLiveTransaction(RB, jobId, { action: "fund", transaction_id: TX, component_address: COMPONENT })) as { status: string; contract_component_address: string };
    expect(j.status).toBe("funded");
    expect(j.contract_component_address).toBe(COMPONENT);
    // replaying the same funding is refused: the job has moved on (the transaction-id uniqueness check backs this up)
    await expectErr(B.recordLiveTransaction(RB, jobId, { action: "fund", transaction_id: TX, component_address: COMPONENT }), "INVALID_STATE");
    const [{ n }] = await sql`select count(*)::int as n from chain_transactions where job_id = ${jobId}`;
    expect(n).toBe(1);
    const r = await B.walletRequest(RP, jobId, "claim_review_timeout").catch((e) => e);
    expect(r.code).toBe("INVALID_STATE"); // nothing delivered yet
  });

  // event with several payload fields (values are raw CBOR, as the contract's metadata! produces)
  const rawText = (v: string) => { const t = txt(v); return Buffer.concat([head(0x40, t.length), t]); };
  const rawUint = (n: number) => { const u = head(0x00, n); return Buffer.concat([head(0x40, u.length), u]); };
  const multiEvent = (topic: string, fields: Record<string, string | number>) => {
    const entries = Object.entries(fields).flatMap(([k, v]) => [txt(k), typeof v === "number" ? rawUint(v) : rawText(v)]);
    const map = Buffer.concat([Buffer.from([0xd9, 0x01, 0x00, 0xa0 + Object.keys(fields).length]), ...entries]);
    return Buffer.concat([Buffer.from([0x84, 0xf6, 0x58, 0x20]), Buffer.alloc(32, 7), txt(topic), map]).toString("base64");
  };
  const stubEvent = (txId: string, topic: string, fields: Record<string, string | number>) => {
    globalThis.fetch = (async (u: string) => new Response(JSON.stringify(String(u).includes("/result")
      ? { result: { Finalized: { final_decision: "Commit" } } } : { events: [[txId, multiEvent(topic, fields)]] }), { status: 200 })) as typeof fetch;
  };
  const TXD = "d1".repeat(32), TXR = "d2".repeat(32), TXD2 = "d3".repeat(32), TXA = "d4".repeat(32);
  let delivery1: { description: string; outputs: { output_name: string; file_id: string }[] };

  it("delivers from a wallet only when the chain recorded the hash computed from the uploaded files", async () => {
    const out = await B.storeFile(RP, "clean.csv", "text/csv", csv("id\n1\n"));
    const rep = await B.storeFile(RP, "report.md", "text/markdown", csv("Row 1 trimmed."));
    delivery1 = { description: "Cleaned file and change report", outputs: [{ output_name: "normalized_csv", file_id: out.id }, { output_name: "change_report", file_id: rep.id }] };
    const r = await B.walletRequest(RP, jobId, { action: "submit_delivery", ...delivery1 }) as { commitment: string; instructions: any[] };
    expect((r.instructions[0] as any).CallMethod.method).toBe("submit_delivery");
    expect((r.instructions[0] as any).CallMethod.args[0].Literal).toBe("5820" + r.commitment);
    await expectErr(B.walletRequest(RB, jobId, { action: "submit_delivery", ...delivery1 }), "UNAUTHORIZED_OPERATION"); // buyer cannot deliver
    // the chain recorded some other hash: refused, nothing stored
    stubEvent(TXD, "JobAgreement.DeliverySubmitted", { agreement_hash: agreementHash, delivery_number: 1, delivery_hash: "ee".repeat(32), submitted_epoch: 110, review_deadline: 160 });
    await expectErr(B.recordLiveTransaction(RP, jobId, { action: "submit_delivery", transaction_id: TXD, ...delivery1 }), "TRANSACTION_NOT_VERIFIED");
    expect((await sql`select 1 from job_deliveries where job_id = ${jobId}`).length).toBe(0);
    // matching hash: recorded with the chain's own epochs
    stubEvent(TXD, "JobAgreement.DeliverySubmitted", { agreement_hash: agreementHash, delivery_number: 1, delivery_hash: r.commitment, submitted_epoch: 110, review_deadline: 160 });
    const j = await B.recordLiveTransaction(RP, jobId, { action: "submit_delivery", transaction_id: TXD, ...delivery1 }) as { status: string };
    expect(j.status).toBe("delivered");
    const [d] = await sql`select evidence_commitment, submitted_epoch, review_deadline_epoch from job_deliveries where job_id = ${jobId}`;
    expect(d).toMatchObject({ evidence_commitment: r.commitment, submitted_epoch: "110", review_deadline_epoch: "160" });
    expect((await sql`select 1 from job_evidence`).length).toBeGreaterThanOrEqual(2);
  });

  it("records one revision, then a second delivery, then approval, and issues a record that matches the chain", async () => {
    const criterion = CSV_CLEANING_SPEC.acceptance_criteria[0].criterion_id;
    const rev = { reason: "Dates are not ISO formatted", unmet_criteria: [criterion] };
    await expectErr(B.walletRequest(RB, jobId, { action: "request_revision", reason: "x", unmet_criteria: ["nope"] }), "INVALID_INPUT");
    const rr = await B.walletRequest(RB, jobId, { action: "request_revision", ...rev }) as { commitment: string };
    stubEvent(TXR, "JobAgreement.RevisionRequested", { agreement_hash: agreementHash, delivery_number: 1, reason_hash: rr.commitment, requested_epoch: 130, revision_deadline: 220 });
    expect(((await B.recordLiveTransaction(RB, jobId, { action: "request_revision", transaction_id: TXR, ...rev })) as { status: string }).status).toBe("revision_requested");
    expect((await sql`select reason_hash from revision_requests where job_id = ${jobId}`)[0].reason_hash).toBe(rr.commitment);
    // second revision is refused by the app as well as the contract
    await expectErr(B.walletRequest(RB, jobId, { action: "request_revision", ...rev }), "INVALID_STATE");

    const out2 = await B.storeFile(RP, "clean2.csv", "text/csv", csv("id\n1\n"));
    const rep2 = await B.storeFile(RP, "report2.md", "text/markdown", csv("Dates fixed."));
    const d2 = { description: "Revised", outputs: [{ output_name: "normalized_csv", file_id: out2.id }, { output_name: "change_report", file_id: rep2.id }] };
    const q2 = await B.walletRequest(RP, jobId, { action: "submit_delivery", ...d2 }) as { commitment: string };
    stubEvent(TXD2, "JobAgreement.DeliverySubmitted", { agreement_hash: agreementHash, delivery_number: 2, delivery_hash: q2.commitment, submitted_epoch: 150, review_deadline: 200 });
    expect(((await B.recordLiveTransaction(RP, jobId, { action: "submit_delivery", transaction_id: TXD2, ...d2 })) as { status: string }).status).toBe("delivered");

    const ap = await B.walletRequest(RB, jobId, { action: "approve" }) as { instructions: any[] };
    expect((ap.instructions[0] as any).CallMethod.args[0].Literal).toBe("02"); // approves delivery number 2
    stubEvent(TXA, "JobAgreement.AgreementReleased", { agreement_hash: agreementHash, delivery_number: 2, delivery_hash: q2.commitment, settled_epoch: 170 });
    const done = await B.recordLiveTransaction(RB, jobId, { action: "approve", transaction_id: TXA }) as { status: string };
    expect(done.status).toBe("released");
    const [c] = await sql`select outcome, settlement_transaction_id, completed_epoch, evidence_hash, agreement_hash from completion_records where job_id = ${jobId}`;
    expect(c).toMatchObject({ outcome: "approved_after_revision", settlement_transaction_id: TXA, completed_epoch: "170", evidence_hash: q2.commitment, agreement_hash: agreementHash });
    // a settled order takes no further actions
    await expectErr(B.walletRequest(RB, jobId, { action: "claim_refund" }), "INVALID_STATE");
  });
});

describe("retireService", () => {
  it("lets only the provider retire a listing, removes it from search and blocks new orders, but keeps existing ones", async () => {
    const { job } = await hire();
    const id = (job as { job_id: string }).job_id;
    await expectErr(B.retireService(OTHER, serviceId), "UNAUTHORIZED_OPERATION");
    await B.retireService(PROVIDER, serviceId);
    const r = await B.searchServices({ q: "csv", viewer_id: BUYER });
    expect(r.results.find((x) => x.service_id === serviceId)).toBeUndefined();
    const src = await B.storeFile(BUYER, "x.csv", "text/csv", csv("id\n1\n"));
    const inputs = { source_csv: src, target_schema: "id:integer", cleaning_rules: "trim", row_removal_policy: "never_remove" };
    await expectErr(B.prepareJob(BUYER, serviceId, 1, inputs), "SERVICE_INACTIVE");
    expect(((await B.getJob(id, BUYER)) as { status: string }).status).toBe("funded");
    await sql`update services set status = 'active' where id = ${serviceId}`;
  });
});
