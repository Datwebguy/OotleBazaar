/** Minimal CBOR decoder (RFC 8949) for reading Ootle events. Definite and indefinite lengths, tags are unwrapped. */
export type Cbor = number | bigint | string | boolean | null | undefined | Uint8Array | Cbor[] | { [k: string]: Cbor } | Map<Cbor, Cbor>;

export function decodeCbor(bytes: Uint8Array): Cbor {
  let p = 0;
  const need = (n: number) => { if (p + n > bytes.length) throw new Error("CBOR: unexpected end"); };
  const uint = (ai: number): bigint | number => {
    if (ai < 24) return ai;
    const len = ai === 24 ? 1 : ai === 25 ? 2 : ai === 26 ? 4 : ai === 27 ? 8 : -1;
    if (len < 0) throw new Error("CBOR: bad additional info");
    need(len);
    let v = 0n;
    for (let i = 0; i < len; i++) v = (v << 8n) | BigInt(bytes[p++]);
    return v <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(v) : v;
  };
  const item = (depth: number): Cbor => {
    if (depth > 32) throw new Error("CBOR: nesting too deep");
    need(1);
    const ib = bytes[p++];
    const major = ib >> 5, ai = ib & 31;
    if (major === 7) {
      if (ai === 20) return false;
      if (ai === 21) return true;
      if (ai === 22) return null;
      if (ai === 23) return undefined;
      throw new Error("CBOR: unsupported simple/float value");
    }
    if (major === 6) { uint(ai); return item(depth + 1); }
    if (ai === 31) {
      if (major === 4) { const a: Cbor[] = []; while (bytes[p] !== 0xff) a.push(item(depth + 1)); p++; return a; }
      if (major === 5) { const m = new Map<Cbor, Cbor>(); while (bytes[p] !== 0xff) m.set(item(depth + 1), item(depth + 1)); p++; return mapOut(m); }
      throw new Error("CBOR: indefinite string unsupported");
    }
    const n = uint(ai);
    if (major === 0) return n;
    if (major === 1) return typeof n === "bigint" ? -1n - n : -1 - n;
    const len = Number(n);
    if (major === 2 || major === 3) {
      need(len);
      const s = bytes.slice(p, p + len); p += len;
      return major === 2 ? s : new TextDecoder("utf-8", { fatal: true }).decode(s);
    }
    if (major === 4) { const a: Cbor[] = []; for (let i = 0; i < len; i++) a.push(item(depth + 1)); return a; }
    const m = new Map<Cbor, Cbor>();
    for (let i = 0; i < len; i++) m.set(item(depth + 1), item(depth + 1));
    return mapOut(m);
  };
  const mapOut = (m: Map<Cbor, Cbor>): Cbor => {
    if ([...m.keys()].every((k) => typeof k === "string")) return Object.fromEntries(m as Map<string, Cbor>);
    return m;
  };
  const v = item(0);
  if (p !== bytes.length) throw new Error("CBOR: trailing bytes");
  return v;
}
