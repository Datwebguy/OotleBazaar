/** Decodes an Ootle wallet address (bech32m). Payload layout, checked against a real address: account key (32 bytes), view key (32 bytes), optional tag. The network is the prefix. */
const CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const BECH32M = 0x2bc830a3;

const polymod = (values: number[]) => {
  const G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let chk = 1;
  for (const v of values) {
    const b = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) if ((b >>> i) & 1) chk ^= G[i];
  }
  return chk >>> 0;
};
const hrpExpand = (h: string) => [...[...h].map((c) => c.charCodeAt(0) >> 5), 0, ...[...h].map((c) => c.charCodeAt(0) & 31)];

export interface OotleAddress { hrp: string; network: "esmeralda" | "mainnet" | "other"; viewKey: string; accountKey: string }

export function decodeOotleAddress(address: string): OotleAddress {
  const s = address.toLowerCase();
  const sep = s.lastIndexOf("1");
  if (sep < 1 || s.length < sep + 7 || s !== address) throw new Error("Not a valid Ootle address");
  const hrp = s.slice(0, sep);
  const data = [...s.slice(sep + 1)].map((c) => { const i = CHARSET.indexOf(c); if (i < 0) throw new Error("Invalid character in address"); return i; });
  if (polymod([...hrpExpand(hrp), ...data]) !== BECH32M) throw new Error("Address checksum failed");
  // 5-bit groups to bytes, dropping the 6 checksum symbols
  let acc = 0, bits = 0; const out: number[] = [];
  for (const v of data.slice(0, -6)) { acc = (acc << 5) | v; bits += 5; while (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); acc &= (1 << bits) - 1; } }
  if (bits >= 5 || acc !== 0) throw new Error("Invalid address padding");
  if (out.length < 64) throw new Error("Address is too short");
  const hex = (b: number[]) => Buffer.from(b).toString("hex");
  return { hrp, network: hrp === "otl_esm_" ? "esmeralda" : hrp === "otl_" ? "mainnet" : "other", accountKey: hex(out.slice(0, 32)), viewKey: hex(out.slice(32, 64)) };
}
