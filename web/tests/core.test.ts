import { describe, it, expect } from "vitest";
import { canonicalJson, hashDocument, sha256Hex } from "../src/lib/canonical";
import { validateSpec, validateInputs, formatAmount, parseAmount } from "../src/lib/spec";
import { CSV_CLEANING_SPEC } from "../src/lib/demoServices";
import { NETWORKS, defaultWindows, approxDuration, epochsFor } from "../src/lib/network";
import { prepareAgreement } from "../src/lib/agreement";
import { rateLimit } from "../src/server/rateLimit";

describe("canonical hashing (RFC 8785)", () => {
  it("is independent of key order", () => {
    expect(canonicalJson({ b: 1, a: [2, { d: "x", c: true }] })).toBe(canonicalJson({ a: [2, { c: true, d: "x" }], b: 1 }));
    expect(canonicalJson({ b: 1, a: 2 })).toBe('{"a":2,"b":1}');
  });
  it("matches a fixed SHA-256 test vector", () => {
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(hashDocument({ b: 1, a: 2 }).hash).toBe(sha256Hex('{"a":2,"b":1}'));
  });
  it("rejects floats so amounts cannot depend on number formatting", () => {
    expect(() => canonicalJson({ price: 0.1 })).toThrow(/Non-integer/);
  });
});

describe("service specification", () => {
  it("accepts the CSV demo spec", () => {
    const r = validateSpec(CSV_CLEANING_SPEC);
    expect(r.ok).toBe(true);
  });
  it("rejects empty acceptance criteria, >1 revision, enum without allowed, non-integer price, unsupported asset", () => {
    const bad = (patch: (s: any) => void) => {
      const s = structuredClone(CSV_CLEANING_SPEC) as any;
      patch(s);
      return validateSpec(s);
    };
    expect(bad((s) => (s.acceptance_criteria = [])).ok).toBe(false);
    expect(bad((s) => (s.revision_policy.maximum_revisions = 2)).ok).toBe(false);
    expect(bad((s) => delete s.inputs[3].validation).ok).toBe(false);
    expect(bad((s) => (s.pricing.price_amount = "1.5")).ok).toBe(false);
    expect(bad((s) => (s.pricing.price_amount = "0")).ok).toBe(false);
    expect(bad((s) => (s.pricing.asset_id = "BTC")).ok).toBe(false);
    expect(bad((s) => (s.delivery.delivery_time_value = 8)).ok).toBe(false); // 8 days > 7-day window
    expect(bad((s) => (s.unexpected = 1)).ok).toBe(false);
  });
  it("validates buyer inputs against the spec", () => {
    const good = {
      source_csv: { url: "https://x/f.csv", sha256: "a".repeat(64), media_type: "text/csv", size_bytes: 10, file_name: "f.csv" },
      target_schema: "id:integer",
      cleaning_rules: "trim",
      row_removal_policy: "never_remove",
    };
    expect(validateInputs(CSV_CLEANING_SPEC, good).valid).toBe(true);
    const r = validateInputs(CSV_CLEANING_SPEC, { ...good, row_removal_policy: "delete_everything", target_schema: undefined, extra: 1 } as any);
    expect(r.valid).toBe(false);
    expect(r.missing).toEqual(["target_schema"]);
    expect(r.invalid.map((i) => i.name)).toEqual(["row_removal_policy"]);
    expect(r.unknown).toEqual(["extra"]);
    const wrongType = validateInputs(CSV_CLEANING_SPEC, { ...good, source_csv: { ...good.source_csv, media_type: "application/pdf" } });
    expect(wrongType.invalid[0].name).toBe("source_csv");
  });
  it("formats and parses amounts in integer base units without floats", () => {
    expect(formatAmount("5000000", 6, "TARI")).toBe("5 TARI");
    expect(formatAmount("1234567", 6, "TARI")).toBe("1.234567 TARI");
    expect(parseAmount("1.5", 6)).toBe("1500000");
    expect(() => parseAmount("1.1234567", 6)).toThrow();
  });
});

describe("network epoch configuration", () => {
  it("converts product defaults to epochs per network and labels estimates as approximate", () => {
    const esme = NETWORKS.esmeralda;
    expect(esme.epochEstimateVerified).toBe(false);
    expect(defaultWindows(esme)).toEqual({ delivery_window_epochs: 504, review_window_epochs: 144, revision_window_epochs: 216 });
    expect(approxDuration(504, esme)).toBe("about 7 days (estimate)");
    expect(approxDuration(144, esme)).toBe("about 48 hours (estimate)");
    expect(epochsFor(1, esme)).toBe(1);
  });
});

describe("agreement preparation", () => {
  const base = () => ({
    network: NETWORKS.esmeralda,
    serviceId: "svc_1",
    version: 1,
    spec: CSV_CLEANING_SPEC,
    specHash: hashDocument(CSV_CLEANING_SPEC).hash,
    buyer: { user_id: "u_b", account: "component_b", public_key: "bb" },
    provider: { user_id: "u_p", account: "component_p", public_key: "pp" },
    inputs: {
      source_csv: { url: "https://x/f.csv", sha256: "a".repeat(64), media_type: "text/csv", size_bytes: 10, file_name: "f.csv" },
      target_schema: "id:integer",
      cleaning_rules: "trim",
      row_removal_policy: "never_remove",
    },
    now: new Date("2026-11-30T00:00:00Z"),
  });
  it("is deterministic and commits to the exact spec version", () => {
    const a = prepareAgreement(base());
    const b = prepareAgreement(base());
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    expect(a.agreement_hash).toBe(b.agreement_hash);
    const c = prepareAgreement({ ...base(), specHash: "0".repeat(64) });
    expect(c.ok && c.agreement_hash !== a.agreement_hash).toBe(true);
    expect(a.terms.windows.review_window_epochs).toBe(144);
    expect(JSON.stringify(a.terms)).not.toContain("trim"); // inputs are committed by hash only
  });
  it("refuses invalid inputs and identical parties", () => {
    expect(prepareAgreement({ ...base(), inputs: {} }).ok).toBe(false);
    expect(prepareAgreement({ ...base(), provider: { ...base().buyer } }).ok).toBe(false);
  });
});

describe("rate limiter", () => {
  it("allows up to the limit per window, then refuses with a retry time", () => {
    const k = "test:" + Math.random();
    for (let i = 0; i < 3; i++) expect(rateLimit(k, 3, 60_000).ok).toBe(true);
    const r = rateLimit(k, 3, 60_000);
    expect(r.ok).toBe(false);
    expect(r.retryAfter).toBeGreaterThan(0);
  });
});
