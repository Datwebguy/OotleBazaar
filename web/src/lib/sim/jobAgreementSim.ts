/**
 * SIMULATION ONLY. A TypeScript mirror of contracts/job_agreement/src/lib.rs used for the
 * walletless demo. It moves no funds and talks to no chain. Every rule and every rejection
 * message matches the Rust template; tests/jobAgreementSim.test.ts mirrors the engine tests.
 */

export type JobState = "Funded" | "Delivered" | "RevisionRequested" | "Released" | "TimeoutSettled" | "Refunded";
export const TERMINAL: JobState[] = ["Released", "TimeoutSettled", "Refunded"];
const MAX_REVISIONS = 1;

export interface SimAgreement {
  state: JobState;
  buyer_pk: string;
  provider_pk: string;
  amount: bigint;
  vault: bigint;
  funded_epoch: number;
  review_window_epochs: number;
  revision_window_epochs: number;
  delivery_deadline: number;
  review_deadline: number;
  revision_deadline: number;
  revisions_used: number;
  delivery_number: number;
  latest_delivery_hash: string;
  revision_reason_hash: string;
  paid_to: "provider" | "buyer" | null;
}

export class ContractError extends Error {}
function req(cond: boolean, msg: string): asserts cond {
  if (!cond) throw new ContractError(msg);
}

export function simCreate(a: {
  signer: string;
  provider_pk: string;
  amount: bigint;
  paid: bigint;
  epoch: number;
  delivery_window_epochs: number;
  review_window_epochs: number;
  revision_window_epochs: number;
}): SimAgreement {
  req(a.amount > 0n, "Amount must be positive");
  req(a.paid === a.amount, "Wrong payment amount");
  req(a.delivery_window_epochs > 0, "Delivery window must be greater than zero");
  req(a.review_window_epochs > 0, "Review window must be greater than zero");
  req(a.revision_window_epochs > 0, "Revision window must be greater than zero");
  req(a.signer !== a.provider_pk, "Buyer and provider must be different identities");
  return {
    state: "Funded",
    buyer_pk: a.signer,
    provider_pk: a.provider_pk,
    amount: a.amount,
    vault: a.paid,
    funded_epoch: a.epoch,
    review_window_epochs: a.review_window_epochs,
    revision_window_epochs: a.revision_window_epochs,
    delivery_deadline: a.epoch + a.delivery_window_epochs,
    review_deadline: 0,
    revision_deadline: 0,
    revisions_used: 0,
    delivery_number: 0,
    latest_delivery_hash: "",
    revision_reason_hash: "",
    paid_to: null,
  };
}

function access(s: SimAgreement, signer: string, who: "buyer" | "provider", method: string) {
  const pk = who === "buyer" ? s.buyer_pk : s.provider_pk;
  req(signer === pk, `Access Denied: call component method '${method}'`);
}

export type SimCall =
  | { method: "submit_delivery"; delivery_hash: string }
  | { method: "request_revision"; reason_hash: string }
  | { method: "approve"; delivery_number: number }
  | { method: "claim_review_timeout" }
  | { method: "claim_refund" };

/** Applies a call. Returns a new state; throws ContractError without mutating on rejection. */
export function simCall(prev: SimAgreement, signer: string, epoch: number, call: SimCall): SimAgreement {
  const s: SimAgreement = { ...prev };
  switch (call.method) {
    case "submit_delivery": {
      access(s, signer, "provider", call.method);
      if (s.state === "Funded") req(epoch <= s.delivery_deadline, "Delivery deadline has passed");
      else if (s.state === "RevisionRequested") req(epoch <= s.revision_deadline, "Revision deadline has passed");
      else throw new ContractError("Delivery not allowed in the current state");
      s.delivery_number += 1;
      s.latest_delivery_hash = call.delivery_hash;
      s.review_deadline = epoch + s.review_window_epochs;
      s.state = "Delivered";
      return s;
    }
    case "request_revision": {
      access(s, signer, "buyer", call.method);
      req(s.state === "Delivered", "No delivery is awaiting review");
      req(epoch <= s.review_deadline, "Review period has ended");
      req(s.revisions_used < MAX_REVISIONS, "No revisions remaining");
      s.revisions_used += 1;
      s.revision_reason_hash = call.reason_hash;
      s.revision_deadline = epoch + s.revision_window_epochs;
      s.state = "RevisionRequested";
      return s;
    }
    case "approve": {
      access(s, signer, "buyer", call.method);
      req(s.state === "Delivered", "No delivery is awaiting review");
      req(epoch <= s.review_deadline, "Review period has ended");
      req(call.delivery_number === s.delivery_number, "Not the latest delivery");
      return payOut({ ...s, state: "Released" }, "provider");
    }
    case "claim_review_timeout": {
      access(s, signer, "provider", call.method);
      req(s.state === "Delivered", "No delivery is awaiting review");
      req(epoch > s.review_deadline, "Review period has not ended");
      return payOut({ ...s, state: "TimeoutSettled" }, "provider");
    }
    case "claim_refund": {
      access(s, signer, "buyer", call.method);
      if (s.state === "Funded") req(epoch > s.delivery_deadline, "Delivery deadline has not passed");
      else if (s.state === "RevisionRequested") req(epoch > s.revision_deadline, "Revision deadline has not passed");
      else throw new ContractError("Refund not available in the current state");
      return payOut({ ...s, state: "Refunded" }, "buyer");
    }
  }
}

function payOut(s: SimAgreement, to: "provider" | "buyer"): SimAgreement {
  req(s.vault === s.amount, "Vault balance mismatch");
  return { ...s, vault: 0n, paid_to: to };
}

/** Derived, display-only status. "Expired" is never an on-chain state. */
export function derivedStatus(s: Pick<SimAgreement, "state" | "delivery_deadline" | "revision_deadline" | "review_deadline">, epoch: number) {
  if (s.state === "Funded" && epoch > s.delivery_deadline) return "Expired (refund claimable)";
  if (s.state === "RevisionRequested" && epoch > s.revision_deadline) return "Revision deadline missed (refund claimable)";
  if (s.state === "Delivered" && epoch > s.review_deadline) return "Review period ended (provider may claim timeout settlement)";
  return s.state;
}
