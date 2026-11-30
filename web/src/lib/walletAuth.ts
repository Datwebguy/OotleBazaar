/**
 * "Sign in with Tari": the user's wallet signs a structured message with the key behind their Ootle address
 * (`tari_signWalletOwnershipChallenge`). We verify the Ristretto Schnorr signature against the key decoded from
 * the address itself, never against a key the caller supplies.
 *
 * The hashing and verification follow the reference dApp's published code (universe.tari.mw/paylink):
 * BLAKE2b-512 with a length-prefixed, domain-separated encoding, signature s*G == R + e*P.
 */
import { ristretto255 } from "@noble/curves/ed25519.js";
import { blake2b } from "@noble/hashes/blake2.js";
import { decodeOotleAddress } from "./ootleAddress";

const Point = ristretto255.Point;
const L = (1n << 252n) + 27742317777372353535851937790883648493n;
export const NETWORK_BYTE = { esmeralda: 38 } as const;
const WALLET_DOMAIN = "com.tari.paylink.wallet_ownership_proof";

const enc = (s: string) => new TextEncoder().encode(s);
const u64le = (n: number) => { const b = new Uint8Array(8); let v = BigInt(n); for (let i = 0; i < 8; i++) { b[i] = Number(v & 0xffn); v >>= 8n; } return b; };
const fromHex = (h: string) => { if (!/^([0-9a-f]{2})+$/i.test(h)) throw new Error("Malformed hex"); return Uint8Array.from(Buffer.from(h, "hex")); };
export const leToBigInt = (b: Uint8Array) => { let v = 0n; for (let i = b.length - 1; i >= 0; i--) v = (v << 8n) | BigInt(b[i]); return v; };

/** Domain-separated BLAKE2b-512: [len, "domain.vN.label"] then [len, chunk] for each chunk. */
export function domainHash(domain: string, version: number, label: string, chunks: Uint8Array[]): Uint8Array {
  const tag = enc(`${domain}.v${version}.${label}`);
  const parts = [u64le(tag.length), tag, ...chunks.flatMap((c) => [u64le(c.length), c])];
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  return blake2b(all, { dkLen: 64 });
}

export const walletDigest = (network: number, address: string, message: string) =>
  domainHash(WALLET_DOMAIN, 1, "v1", [Uint8Array.of(network), enc(address), enc(message)]);

export const schnorrChallenge = (publicNonce: Uint8Array, owner: Uint8Array, digest: Uint8Array) =>
  leToBigInt(domainHash("com.tari.schnorr_signature", 1, "challenge", [publicNonce, owner, digest])) % L;

export function schnorrVerify(ownerHex: string, publicNonceHex: string, signatureHex: string, digest: Uint8Array): boolean {
  try {
    const owner = fromHex(ownerHex), nonce = fromHex(publicNonceHex), sig = fromHex(signatureHex);
    if (owner.length !== 32 || nonce.length !== 32 || sig.length !== 32) return false;
    const P = Point.fromBytes(owner), R = Point.fromBytes(nonce);
    if (P.equals(Point.ZERO)) return false;
    const s = leToBigInt(sig);
    if (s <= 0n || s >= L) return false;
    const e = schnorrChallenge(nonce, owner, digest);
    if (e === 0n) return false;
    return Point.BASE.multiply(s).equals(R.add(P.multiply(e)));
  } catch { return false; }
}

// ---- the sign-in message (structured, so the wallet's approval screen doubles as the consent screen) ----
export interface SignInMessage { domain: string; statement?: string; uri: string; network: string; nonce: string; issuedAt: string; expirationTime: string }

export const buildSignInMessage = (m: SignInMessage) => [
  `${m.domain} wants you to sign in with your Tari account.`, "",
  ...(m.statement ? [m.statement, ""] : []),
  `URI: ${m.uri}`, "Version: 1", `Network: ${m.network}`, `Nonce: ${m.nonce}`, `Issued At: ${m.issuedAt}`, `Expiration Time: ${m.expirationTime}`,
].join("\n");

export function parseSignInMessage(text: string): SignInMessage | null {
  const lines = text.split("\n");
  const first = lines[0]?.match(/^(.+) wants you to sign in with your Tari account\.$/);
  if (!first) return null;
  const f = (k: string) => lines.find((l) => l.startsWith(`${k}: `))?.slice(k.length + 2);
  const uri = f("URI"), network = f("Network"), nonce = f("Nonce"), issuedAt = f("Issued At"), expirationTime = f("Expiration Time");
  if (!uri || !network || !nonce || !issuedAt || !expirationTime) return null;
  const u = lines.indexOf(`URI: ${uri}`);
  const stmt = lines.slice(2, u - 1).join("\n");
  return { domain: first[1], statement: stmt || undefined, uri, network, nonce, issuedAt, expirationTime };
}

export type SignInProof = { walletAddress: string; publicNonce: string; signature: string };

/** Verifies a wallet's signed sign-in. The caller must still check the nonce is unused (done in the server). */
export function verifySignIn(message: string, proof: SignInProof, expect: { domain: string; nonce: string; now?: number }):
  { ok: true; ownerKey: string; network: "esmeralda" } | { ok: false; reason: string } {
  const m = parseSignInMessage(message);
  if (!m) return { ok: false, reason: "Not a well-formed sign-in message." };
  if (m.domain !== expect.domain) return { ok: false, reason: "This message was issued for a different site." };
  if (m.nonce !== expect.nonce) return { ok: false, reason: "This message is not the one issued for this attempt." };
  const now = expect.now ?? Date.now();
  if (!(new Date(m.expirationTime).getTime() > now)) return { ok: false, reason: "The sign-in request expired. Try again." };
  if (m.network !== "esmeralda") return { ok: false, reason: "Only Esmeralda sign-in is supported right now." };
  let owner: string;
  try {
    const a = decodeOotleAddress(proof.walletAddress);
    if (a.network !== "esmeralda") return { ok: false, reason: "That address is not an Esmeralda address." };
    owner = a.accountKey;
  } catch (e) { return { ok: false, reason: `Couldn't read the wallet address: ${(e as Error).message}` }; }
  const digest = walletDigest(NETWORK_BYTE.esmeralda, proof.walletAddress, message);
  if (!schnorrVerify(owner, proof.publicNonce, proof.signature, digest)) return { ok: false, reason: "The signature does not match this wallet address and message." };
  return { ok: true, ownerKey: owner, network: "esmeralda" };
}
