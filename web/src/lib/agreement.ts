import { hashDocument, sha256Hex, canonicalJson } from "./canonical";
import { NetworkConfig, Windows, defaultWindows, PRODUCT_DEFAULTS } from "./network";
import { ServiceSpec, validateInputs } from "./spec";

export interface PartyRef {
  user_id: string;
  /** Ootle account component address that receives payouts/refunds. */
  account: string;
  /** Public key (hex) that signs this party's contract calls. */
  public_key: string;
}

export interface AgreementTerms {
  schema: "ootle-bazaar/agreement/v1";
  network: string;
  service: { service_id: string; version: number; spec_hash: string; canonicalization: string; hash_algorithm: string };
  buyer: PartyRef;
  provider: PartyRef;
  price: { amount: string; asset_id: string };
  /** Hash of the canonical buyer inputs. Inputs themselves stay off-chain and private. */
  inputs_hash: string;
  acceptance_criteria: ServiceSpec["acceptance_criteria"];
  evidence_types: string[];
  windows: Windows;
  epoch_estimate: { seconds_per_epoch: number; verified: boolean; source: string };
  max_revisions: number;
  timeout_outcome: string;
  refund_conditions: string[];
  prepared_at: string;
}

export const TIMEOUT_OUTCOME =
  "If the buyer neither approves nor requests a permitted revision by the review deadline epoch, the provider may claim the full amount from the epoch after it. This is recorded as timeout settlement, not buyer approval.";

export const REFUND_CONDITIONS = [
  "No delivery recorded by the delivery deadline epoch: the buyer may claim a full refund from the epoch after it.",
  "A revision was requested and no revised delivery was recorded by the revision deadline epoch: the buyer may claim a full refund from the epoch after it.",
  "No other refund path exists. A refund cannot be claimed after a delivery is awaiting review.",
];

export function hashInputs(inputs: Record<string, unknown>): string {
  return sha256Hex(canonicalJson(inputs));
}

export function prepareAgreement(args: {
  network: NetworkConfig;
  serviceId: string;
  version: number;
  spec: ServiceSpec;
  specHash: string;
  buyer: PartyRef;
  provider: PartyRef;
  inputs: Record<string, unknown>;
  now?: Date;
}) {
  const v = validateInputs(args.spec, args.inputs);
  if (!v.valid) return { ok: false as const, validation: v };
  if (args.buyer.public_key === args.provider.public_key) {
    return { ok: false as const, error: "Buyer and provider must be different identities" };
  }
  const terms: AgreementTerms = {
    schema: "ootle-bazaar/agreement/v1",
    network: args.network.id,
    service: {
      service_id: args.serviceId,
      version: args.version,
      spec_hash: args.specHash,
      canonicalization: "RFC8785-JCS",
      hash_algorithm: "SHA-256",
    },
    buyer: args.buyer,
    provider: args.provider,
    price: { amount: args.spec.pricing.price_amount, asset_id: args.spec.pricing.asset_id },
    inputs_hash: hashInputs(args.inputs),
    acceptance_criteria: args.spec.acceptance_criteria,
    evidence_types: args.spec.delivery.evidence_types,
    windows: defaultWindows(args.network),
    epoch_estimate: {
      seconds_per_epoch: args.network.epochSecondsEstimate,
      verified: args.network.epochEstimateVerified,
      source: args.network.epochEstimateSource,
    },
    max_revisions: Math.min(args.spec.revision_policy.maximum_revisions, PRODUCT_DEFAULTS.maxRevisions),
    timeout_outcome: TIMEOUT_OUTCOME,
    refund_conditions: REFUND_CONDITIONS,
    prepared_at: (args.now ?? new Date()).toISOString(),
  };
  const doc = hashDocument(terms);
  return { ok: true as const, terms, agreement_hash: doc.hash, canonical: doc.canonical };
}
