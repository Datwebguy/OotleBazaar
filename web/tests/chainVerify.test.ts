import { describe, it, expect } from "vitest";
import { decodeCbor } from "@/lib/cbor";
import { verifyTransaction, decodeEvent } from "@/lib/chainVerify";

// CBOR helpers (tests only)
const head = (major: number, n: number) => (n < 24 ? Buffer.from([major + n]) : Buffer.from([major + 24, n]));
const txt = (s: string) => { const b = Buffer.from(s); return Buffer.concat([head(0x60, b.length), b]); };
const bytesItem = (b: Buffer) => Buffer.concat([head(0x40, b.length), b]);
const map = (...kv: Buffer[]) => Buffer.concat([Buffer.from([0xa0 + kv.length / 2]), ...kv]);
const arr = (...i: Buffer[]) => Buffer.concat([Buffer.from([0x80 + i.length]), ...i]);
const TX = "ab".repeat(32), HASH = "cd".repeat(32);
const event = (topic: string, hash: string, extra: [string, Buffer][] = []) =>
  arr(Buffer.from([0xf6]), bytesItem(Buffer.alloc(3, 1)), txt(topic),
    Buffer.concat([Buffer.from([0xd9, 0x01, 0x00]), map(txt("agreement_hash"), bytesItem(txt(hash)), ...extra.flatMap(([k, v]) => [txt(k), v]))])).toString("base64");
const ok = { result: { Finalized: { final_decision: "Commit" } } };

describe("cbor", () => {
  it("decodes ints, strings, maps, tags", () => {
    expect(decodeCbor(Uint8Array.from([0x18, 0x64]))).toBe(100);
    expect(decodeCbor(Uint8Array.from(map(txt("a"), txt("b"))))).toEqual({ a: "b" });
  });
  it("rejects trailing bytes and truncation", () => {
    expect(() => decodeCbor(Uint8Array.from([0x01, 0x02]))).toThrow();
    expect(() => decodeCbor(Uint8Array.from([0x18]))).toThrow();
  });
});

describe("verifyTransaction", () => {
  const mk = (res: unknown, events: unknown) => async (u: string) => (u.includes("/result") ? res : events);
  const base = { indexerUrl: "http://x", transactionId: TX, expectedTopic: "AgreementFunded", agreementHash: HASH };
  it("decodes an event", () => {
    expect(decodeEvent(event("JobAgreement.AgreementFunded", HASH)).payload.agreement_hash).toBe(HASH);
  });
  it("accepts a committed tx with the matching event", async () => {
    const v = await verifyTransaction({ ...base, fetcher: mk(ok, { events: [[TX, event("JobAgreement.AgreementFunded", HASH)]] }) });
    expect(v.verified).toBe(true);
  });
  it("checks extra expected fields, such as a delivery hash and number", async () => {
    const ev = event("JobAgreement.AgreementFunded", HASH, [["delivery_hash", bytesItem(txt("aa".repeat(32)))], ["delivery_number", bytesItem(Buffer.from([0x01]))]]);
    const f = mk(ok, { events: [[TX, ev]] });
    expect((await verifyTransaction({ ...base, expectFields: { delivery_hash: "aa".repeat(32), delivery_number: "1" }, fetcher: f })).verified).toBe(true);
    const bad = await verifyTransaction({ ...base, expectFields: { delivery_hash: "bb".repeat(32) }, fetcher: f });
    expect(bad).toMatchObject({ verified: false, reason: expect.stringContaining("different delivery hash") });
  });
  it("treats an unknown transaction as not verified, not as an error", async () => {
    const v = await verifyTransaction({ ...base, fetcher: async () => null });
    expect(v).toMatchObject({ verified: false, reason: expect.stringContaining("no record") });
  });
  it("rejects pending, aborted, other-agreement, other-tx and malformed ids", async () => {
    const good = { events: [[TX, event("JobAgreement.AgreementFunded", HASH)]] };
    expect((await verifyTransaction({ ...base, fetcher: mk({ result: "Pending" }, good) })).verified).toBe(false);
    expect((await verifyTransaction({ ...base, fetcher: mk({ result: { Finalized: { final_decision: { Abort: "x" } } } }, good) })).verified).toBe(false);
    expect((await verifyTransaction({ ...base, fetcher: mk(ok, { events: [[TX, event("JobAgreement.AgreementFunded", "ee".repeat(32))]] }) })).verified).toBe(false);
    expect((await verifyTransaction({ ...base, fetcher: mk(ok, { events: [["00".repeat(32), event("JobAgreement.AgreementFunded", HASH)]] }) })).verified).toBe(false);
    expect((await verifyTransaction({ ...base, transactionId: "nope", fetcher: mk(ok, good) })).verified).toBe(false);
  });
});
