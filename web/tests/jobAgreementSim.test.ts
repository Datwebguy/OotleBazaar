/**
 * Parity tests: the same scenarios and boundaries as contracts/job_agreement/tests/job_agreement.rs,
 * run against the TypeScript simulation. Funded at epoch 100, windows 10 / 3 / 5.
 */
import { describe, it, expect } from "vitest";
import { simCreate, simCall, SimAgreement, ContractError, derivedStatus } from "../src/lib/sim/jobAgreementSim";

const B = "buyer", P = "provider", O = "outsider";
const fund = () => simCreate({ signer: B, provider_pk: P, amount: 1000n, paid: 1000n, epoch: 100, delivery_window_epochs: 10, review_window_epochs: 3, revision_window_epochs: 5 });
const err = (fn: () => unknown, msg: string) => {
  try { fn(); } catch (e) { expect(e).toBeInstanceOf(ContractError); expect((e as Error).message).toContain(msg); return; }
  throw new Error("expected rejection: " + msg);
};
const deliver = (s: SimAgreement, e: number, h = "d1") => simCall(s, P, e, { method: "submit_delivery", delivery_hash: h });

describe("JobAgreement simulation parity", () => {
  it("funding checks", () => {
    err(() => simCreate({ signer: B, provider_pk: P, amount: 1000n, paid: 999n, epoch: 0, delivery_window_epochs: 1, review_window_epochs: 1, revision_window_epochs: 1 }), "Wrong payment amount");
    err(() => simCreate({ signer: B, provider_pk: B, amount: 1n, paid: 1n, epoch: 0, delivery_window_epochs: 1, review_window_epochs: 1, revision_window_epochs: 1 }), "different identities");
    err(() => simCreate({ signer: B, provider_pk: P, amount: 1n, paid: 1n, epoch: 0, delivery_window_epochs: 0, review_window_epochs: 1, revision_window_epochs: 1 }), "greater than zero");
    expect(fund().delivery_deadline).toBe(110);
  });
  it("delivery at the deadline epoch is accepted; refund opens one epoch later", () => {
    expect(deliver(fund(), 110).state).toBe("Delivered");
    err(() => simCall(fund(), B, 110, { method: "claim_refund" }), "Delivery deadline has not passed");
    const r = simCall(fund(), B, 111, { method: "claim_refund" });
    expect(r.state).toBe("Refunded"); expect(r.paid_to).toBe("buyer");
    err(() => deliver(fund(), 111), "Delivery deadline has passed");
  });
  it("review boundary: approve at deadline, timeout only after", () => {
    const d = deliver(fund(), 105);
    err(() => simCall(d, P, 108, { method: "claim_review_timeout" }), "Review period has not ended");
    expect(simCall(d, B, 108, { method: "approve", delivery_number: 1 }).state).toBe("Released");
    err(() => simCall(d, B, 109, { method: "approve", delivery_number: 1 }), "Review period has ended");
    const t = simCall(d, P, 109, { method: "claim_review_timeout" });
    expect(t.state).toBe("TimeoutSettled"); expect(t.paid_to).toBe("provider");
  });
  it("revision: at review deadline ok, deadline from request epoch, one only, fresh review window", () => {
    const d = deliver(fund(), 105);
    const r = simCall(d, B, 108, { method: "request_revision", reason_hash: "r" });
    expect(r.revision_deadline).toBe(113);
    err(() => simCall(d, B, 109, { method: "request_revision", reason_hash: "r" }), "Review period has ended");
    err(() => simCall(r, B, 108, { method: "request_revision", reason_hash: "r" }), "No delivery is awaiting review");
    const d2 = deliver(r, 113, "d2");
    expect(d2.review_deadline).toBe(116); expect(d2.delivery_number).toBe(2);
    err(() => simCall(d2, B, 114, { method: "request_revision", reason_hash: "r" }), "No revisions remaining");
    err(() => simCall(d2, B, 114, { method: "approve", delivery_number: 1 }), "Not the latest delivery");
    err(() => deliver(r, 114), "Revision deadline has passed");
  });
  it("missed revision deadline: refund boundary and no timeout claim while revision pending", () => {
    const r = simCall(deliver(fund(), 105), B, 106, { method: "request_revision", reason_hash: "r" });
    for (const e of [106, 108, 109, 111]) err(() => simCall(r, P, e, { method: "claim_review_timeout" }), "No delivery is awaiting review");
    err(() => simCall(r, B, 111, { method: "claim_refund" }), "Revision deadline has not passed");
    expect(simCall(r, B, 112, { method: "claim_refund" }).state).toBe("Refunded");
  });
  it("authorization and terminal states", () => {
    for (const who of [B, O]) err(() => deliver(fund(), 105).state && simCall(fund(), who, 105, { method: "submit_delivery", delivery_hash: "x" }), "Access Denied");
    const d = deliver(fund(), 105);
    for (const who of [P, O]) err(() => simCall(d, who, 106, { method: "approve", delivery_number: 1 }), "Access Denied");
    const done = simCall(d, B, 106, { method: "approve", delivery_number: 1 });
    err(() => simCall(done, B, 500, { method: "approve", delivery_number: 1 }), "No delivery is awaiting review");
    err(() => simCall(done, B, 500, { method: "claim_refund" }), "Refund not available");
    err(() => simCall(done, P, 500, { method: "claim_review_timeout" }), "No delivery is awaiting review");
    expect(done.vault).toBe(0n);
  });
  it("derived 'expired' status is distinct from refunded", () => {
    const f = fund();
    expect(derivedStatus(f, 111)).toBe("Expired (refund claimable)");
    expect(f.state).toBe("Funded");
  });
});
