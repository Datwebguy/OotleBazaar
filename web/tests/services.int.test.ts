/**
 * Integration tests: application services + PostgreSQL + simulated contract.
 * Requires a local Postgres (DATABASE_URL, default bazaar_test). Simulation network only.
 */
import { describe, it, expect, beforeAll } from "vitest";
import * as B from "../src/server/bazaar";
import { sql } from "../src/server/db";
import { CSV_CLEANING_SPEC } from "../src/lib/demoServices";

const PROVIDER = "usr_ada", BUYER = "usr_bola", OTHER = "usr_chidi";
let serviceId = "";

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
  const r = await B.searchServices({ q: "csv" });
  serviceId = r.results.find((x) => x.name === CSV_CLEANING_SPEC.name)!.service_id;
});

describe("services", () => {
  it("seeds a published, searchable, hashed CSV service", async () => {
    const s = await B.getService(serviceId);
    expect(s.version).toBe(1);
    expect(s.specification.name).toBe(CSV_CLEANING_SPEC.name);
    expect(s.specification_hash).toMatch(/^[0-9a-f]{64}$/);
    expect((await B.searchServices({ category: "data-services" })).results.length).toBe(1);
    expect((await B.searchServices({})).results.length).toBe(5); // CSV service + four sample listings in other categories
    expect((await B.searchServices({ q: "plumbing" })).results.length).toBe(0);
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
    await B.advanceSimClock(job.windows.review + 1);
    await expectErr(B.approveDelivery(BUYER, job.job_id, 1), "CONTRACT_REJECTED", "Review period has ended");
    const done = await B.claimReviewTimeout(PROVIDER, job.job_id);
    expect(done.status).toBe("timeout_settled");
    expect((await B.getCompletionRecord(done.completion_record_id!)).outcome).toBe("timeout_settled");
  });

  it("refund path: expired is shown separately until the refund is claimed", async () => {
    const { job } = await hire();
    await expectErr(B.claimRefund(BUYER, job.job_id), "CONTRACT_REJECTED", "Delivery deadline has not passed");
    await B.advanceSimClock(job.windows.delivery + 1);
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
    await expectErr(B.linkWallet(BUYER, { network: "esmeralda", address: "0xdeadbeef" }), "INVALID_INPUT");
    await expectErr(B.linkWallet(BUYER, { network: "mainnet", address: "otl_esm_1qqqqqqqqqqqqqqqqqqqqqqqqq" }), "INVALID_INPUT");
    const addr = "otl_esm_1djl4wl7qthlcrtwl9v6mv3jdv0zzkhcudxv8aknkyh2t6xehlafcgnst64rul8a7cmavg00qcg6ttysynkhrqmd5uugsela20f7gzus6ld28u";
    const me = await B.linkWallet(BUYER, { network: "esmeralda", address: addr });
    expect(me.wallets.find((w: any) => w.network === "esmeralda")?.account_address).toBe(addr);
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
