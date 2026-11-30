import canonicalize from "canonicalize";
import { createHash } from "node:crypto";

/** Canonicalization and hash identifiers are recorded next to every hash we store. */
export const CANONICALIZATION = "RFC8785-JCS" as const;
export const HASH_ALGORITHM = "SHA-256" as const;

/**
 * RFC 8785 JSON Canonicalization Scheme. Plain JSON.stringify is NOT canonical (key order,
 * number formatting), so every hashed document goes through this function.
 * Financial amounts are strings of integer base units, never JS numbers.
 */
export function canonicalJson(value: unknown): string {
  assertNoUnsafeNumbers(value, "$");
  const out = canonicalize(value);
  if (out === undefined) throw new Error("Value cannot be canonicalized");
  return out;
}

export function sha256Hex(data: string | Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

export interface HashedDocument {
  canonical: string;
  hash: string;
  canonicalization: typeof CANONICALIZATION;
  algorithm: typeof HASH_ALGORITHM;
}

export function hashDocument(value: unknown): HashedDocument {
  const canonical = canonicalJson(value);
  return { canonical, hash: sha256Hex(canonical), canonicalization: CANONICALIZATION, algorithm: HASH_ALGORITHM };
}

/** Reject non-integer or unsafe numbers so hashes cannot depend on float formatting. */
function assertNoUnsafeNumbers(value: unknown, path: string): void {
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) {
      throw new Error(`Non-integer or unsafe number at ${path}; use a string for amounts and decimals`);
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => assertNoUnsafeNumbers(v, `${path}[${i}]`));
    return;
  }
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) assertNoUnsafeNumbers(v, `${path}.${k}`);
  }
}
