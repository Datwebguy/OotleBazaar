/**
 * Explicit network configuration.
 *
 * The contract measures time in EPOCHS. An epoch has no fixed real-time length (it follows the
 * base layer's epoch setting, which differs per network and can change at a fork). Day/hour
 * product defaults are converted to epoch counts ONCE, when an agreement is prepared, using the
 * estimate below. The epoch counts are what the contract enforces and what the agreement hash
 * commits to. Every day/hour figure shown to users is an approximation and is labelled as such.
 */

export type NetworkId = "simulation" | "esmeralda";

export interface NetworkConfig {
  id: NetworkId;
  label: string;
  kind: "simulation" | "testnet";
  /** Estimated seconds per epoch. NOT a network guarantee. */
  epochSecondsEstimate: number;
  epochEstimateSource: string;
  epochEstimateVerified: boolean;
  indexerUrl?: string;
  explorerTxBase?: string;
  /** Published JobAgreement template address on this network, if any. */
  templateAddress?: string;
  /** Native asset resource address used for payment on this network. */
  paymentAsset: { symbol: string; decimals: number; resourceAddress?: string };
}

// Native TARI resource on Ootle networks (seen in the wallet daemon's own scan of our account on Esmeralda).
const TARI_TOKEN_RESOURCE = process.env.NEXT_PUBLIC_TARI_RESOURCE_ADDRESS || "resource_" + "01".repeat(32);

export const NETWORKS: Record<NetworkId, NetworkConfig> = {
  simulation: {
    id: "simulation",
    label: "Practice ledger",
    kind: "simulation",
    epochSecondsEstimate: 3600,
    epochEstimateSource: "Practice clock: 1 practice epoch = 1 practice hour, advanced manually inside a practice session. Not real time.",
    epochEstimateVerified: true,
    paymentAsset: { symbol: "sTARI", decimals: 6 },
  },
  esmeralda: {
    id: "esmeralda",
    label: "Esmeralda testnet",
    kind: "testnet",
    epochSecondsEstimate: Number(process.env.NEXT_PUBLIC_ESME_EPOCH_SECONDS || 3420),
    epochEstimateSource:
      "Measured on 30 Nov 2026: an epoch is 80 base-layer blocks and blocks arrived about every 43 seconds " +
      "(83 blocks in 59 minutes), so roughly 57 minutes. Block times vary a lot, so treat the time as approximate; " +
      "the epoch deadline is exact.",
    epochEstimateVerified: false,
    indexerUrl: "https://esme-indexer-a.ootle.tari.com",
    explorerTxBase: "https://testnet-explorer.tari.mw/tx/",
    templateAddress: process.env.NEXT_PUBLIC_ESME_TEMPLATE_ADDRESS || undefined,
    paymentAsset: { symbol: "tTARI", decimals: 6, resourceAddress: TARI_TOKEN_RESOURCE },
  },
};

export function getNetwork(id: string): NetworkConfig {
  const n = NETWORKS[id as NetworkId];
  if (!n) throw new Error(`Unknown network ${id}`);
  return n;
}

/** Product defaults (decided 2026-11-30). Calendar durations, converted per network. */
export const PRODUCT_DEFAULTS = {
  deliveryWindowSeconds: 7 * 24 * 3600,
  reviewWindowSeconds: 48 * 3600,
  revisionWindowSeconds: 3 * 24 * 3600,
  maxRevisions: 1,
} as const;

export function epochsFor(seconds: number, net: NetworkConfig): number {
  return Math.max(1, Math.ceil(seconds / net.epochSecondsEstimate));
}

export interface Windows {
  delivery_window_epochs: number;
  review_window_epochs: number;
  revision_window_epochs: number;
}

export function defaultWindows(net: NetworkConfig): Windows {
  return {
    delivery_window_epochs: epochsFor(PRODUCT_DEFAULTS.deliveryWindowSeconds, net),
    review_window_epochs: epochsFor(PRODUCT_DEFAULTS.reviewWindowSeconds, net),
    revision_window_epochs: epochsFor(PRODUCT_DEFAULTS.revisionWindowSeconds, net),
  };
}

/** Human label for an epoch count, always marked approximate unless the estimate is verified. */
export function approxDuration(epochs: number, net: NetworkConfig): string {
  const secs = epochs * net.epochSecondsEstimate;
  const hours = secs / 3600;
  const text = hours >= 72 ? `${Math.round(hours / 24)} days` : hours >= 1 ? `${Math.round(hours)} hours` : `${Math.round(secs / 60)} minutes`;
  return net.epochEstimateVerified ? text : `about ${text} (estimate)`;
}
