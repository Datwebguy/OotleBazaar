import { ristretto255 } from "@noble/curves/ed25519.js";
import { randomBytes } from "node:crypto";
import { schnorrChallenge, walletDigest, leToBigInt, NETWORK_BYTE } from "../../src/lib/walletAuth";

const Point = ristretto255.Point;
export const L = (1n << 252n) + 27742317777372353535851937790883648493n;
export const hex = (b: Uint8Array) => Buffer.from(b).toString("hex");
export const toLe = (n: bigint) => { const b = new Uint8Array(32); for (let i = 0; i < 32; i++) { b[i] = Number(n & 0xffn); n >>= 8n; } return b; };

// bech32m address encoder (test only): payload = owner key, view key
const CH = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const pm = (v: number[]) => { const G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]; let c = 1; for (const x of v) { const b = c >>> 25; c = ((c & 0x1ffffff) << 5) ^ x; for (let i = 0; i < 5; i++) if ((b >>> i) & 1) c ^= G[i]; } return c >>> 0; };
function addressFor(ownerHex: string) {
  const hrp = "otl_esm_"; const bytes = [...Buffer.from(ownerHex + "ee".repeat(32), "hex")];
  let acc = 0, bits = 0; const d: number[] = [];
  for (const b of bytes) { acc = (acc << 8) | b; bits += 8; while (bits >= 5) { bits -= 5; d.push((acc >> bits) & 31); acc &= (1 << bits) - 1; } }
  if (bits) d.push((acc << (5 - bits)) & 31);
  const exp = [...[...hrp].map((c) => c.charCodeAt(0) >> 5), 0, ...[...hrp].map((c) => c.charCodeAt(0) & 31)];
  const chk = pm([...exp, ...d, 0, 0, 0, 0, 0, 0]) ^ 0x2bc830a3;
  return hrp + "1" + [...d, ...[0, 1, 2, 3, 4, 5].map((i) => (chk >>> (5 * (5 - i))) & 31)].map((x) => CH[x]).join("");
}

// A signer following the same scheme, standing in for the wallet.
export function wallet() {
  const x = leToBigInt(randomBytes(32)) % (L - 1n) + 1n;
  const owner = Point.BASE.multiply(x).toBytes();
  const address = addressFor(hex(owner));
  return {
    address,
    sign(message: string) {
      const k = leToBigInt(randomBytes(32)) % (L - 1n) + 1n;
      const nonce = Point.BASE.multiply(k).toBytes();
      const e = schnorrChallenge(nonce, owner, walletDigest(NETWORK_BYTE.esmeralda, address, message));
      return { walletAddress: address, publicNonce: hex(nonce), signature: hex(toLe((k + e * x) % L)) };
    },
  };
}

