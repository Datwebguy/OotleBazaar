/**
 * Verifies that a JobAgreement action really happened on an Ootle network, using the public indexer.
 * The app never records a settlement from a client's claim: it asks the network (transaction committed,
 * and a JobAgreement event for the expected agreement was emitted by that transaction).
 */
import { decodeCbor, type Cbor } from "./cbor";

export type Fetcher = (url: string) => Promise<unknown>;

export interface ChainEvent { topic: string; payload: Record<string, unknown> }

export interface Verification {
  verified: boolean;
  reason?: string;
  event?: ChainEvent;
}

const fromB64 = (s: string) => Uint8Array.from(Buffer.from(s, "base64"));

/** Event bytes: CBOR array [substate_id, template_address, topic, payload(metadata map)]. Values inside are raw CBOR. */
export function decodeEvent(b64: string): ChainEvent {
  const arr = decodeCbor(fromB64(b64));
  if (!Array.isArray(arr) || arr.length < 4 || typeof arr[2] !== "string") throw new Error("Unexpected event encoding");
  const raw = arr[3] as Record<string, Cbor>;
  const payload: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw ?? {})) {
    // Metadata values are RawCbor: byte strings holding CBOR, or already decoded values.
    payload[k] = v instanceof Uint8Array ? decodeCbor(v) : v;
  }
  return { topic: arr[2], payload };
}

const normalize = (v: unknown) => (typeof v === "bigint" ? v.toString() : v);

/**
 * A transaction counts only if it finalised with a commit decision, and it emitted `JobAgreement.<topic>`
 * whose agreement_hash equals the agreement we hold for the job.
 */
export async function verifyTransaction(opts: {
  indexerUrl: string;
  transactionId: string;
  expectedTopic: string;
  agreementHash: string;
  /** Further payload fields the event must carry exactly (for example the delivery hash we computed ourselves). */
  expectFields?: Record<string, string>;
  fetcher?: Fetcher;
}): Promise<Verification> {
  const get: Fetcher = opts.fetcher ?? (async (u) => {
    const r = await fetch(u, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(10_000) });
    if (r.status === 404) return null; // the network has no record (yet)
    if (!r.ok) throw new Error(`Indexer returned ${r.status}`);
    return r.json();
  });
  const base = opts.indexerUrl.replace(/\/$/, "");
  if (!/^[0-9a-f]{64}$/i.test(opts.transactionId)) return { verified: false, reason: "Malformed transaction id" };

  const res0 = await get(`${base}/transactions/${opts.transactionId}/result`);
  if (res0 === null) return { verified: false, reason: "The network has no record of this transaction yet" };
  const res = res0 as {
    result?: { Finalized?: { final_decision?: unknown }; Pending?: unknown } | string;
  };
  const r = res?.result as Record<string, { final_decision?: unknown }> | string | undefined;
  const fin = typeof r === "object" && r ? r.Finalized : undefined;
  if (!fin) return { verified: false, reason: "Transaction is not finalised yet" };
  const decision = JSON.stringify(fin.final_decision ?? "");
  if (!/Commit/.test(decision)) return { verified: false, reason: "Transaction did not commit" };

  const topic = `JobAgreement.${opts.expectedTopic}`;
  const ev = (await get(`${base}/transactions/events?topic=${encodeURIComponent(topic)}&limit=100`)) as { events?: [string, string][] };
  for (const [txid, enc] of ev?.events ?? []) {
    if (txid.toLowerCase() !== opts.transactionId.toLowerCase()) continue;
    const e = decodeEvent(enc);
    if (e.topic !== topic) continue;
    if (normalize(e.payload.agreement_hash) !== opts.agreementHash) return { verified: false, reason: "Event belongs to a different agreement" };
    for (const [k, want] of Object.entries(opts.expectFields ?? {})) {
      if (String(normalize(e.payload[k])) !== want) return { verified: false, reason: `The network recorded a different ${k.replace(/_/g, " ")} than the one computed from your files` };
    }
    return { verified: true, event: e };
  }
  return { verified: false, reason: `No ${topic} event from this transaction` };
}
