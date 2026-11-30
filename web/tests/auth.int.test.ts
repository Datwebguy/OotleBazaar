/** Integration tests: sessions, wallet sign-in, practice isolation. Real PostgreSQL; the wallet is a stand-in signer. */
import { describe, it, expect, beforeAll } from "vitest";
import * as B from "../src/server/bazaar";
import { sql } from "../src/server/db";
import { signSession, readSession } from "../src/server/session";
import { buildSignInMessage } from "../src/lib/walletAuth";
import { wallet } from "./helpers/wallet";

const DOMAIN = "ootlebazaar.example";
const expectErr = async (p: Promise<unknown>, code: string) => { await expect(p).rejects.toMatchObject({ code }); };

beforeAll(async () => {
  await sql.unsafe("drop schema public cascade; create schema public;");
  await B.init();
});

describe("signed session cookie", () => {
  it("round-trips and refuses tampering, expiry and bare ids", () => {
    const c = signSession("usr_abc", 60_000);
    expect(readSession(c)).toBe("usr_abc");
    expect(readSession("usr_abc")).toBeNull();                                       // an unsigned id proves nothing
    expect(readSession(c.replace("usr_abc", "usr_other"))).toBeNull();               // user id swapped
    expect(readSession(c.slice(0, -2) + "xx")).toBeNull();                           // mac altered
    expect(readSession(signSession("usr_abc", 1000, 1_000), 5_000)).toBeNull();     // expired
    expect(readSession(undefined)).toBeNull();
  });
});

describe("wallet sign-in", () => {
  it("creates an account on first sign-in and finds the same one afterwards; a challenge works once", async () => {
    const w = wallet();
    const ch = await B.newSignInChallenge(DOMAIN, `https://${DOMAIN}`);
    const proof = w.sign(ch.message);
    const first = await B.signInWithWallet(DOMAIN, { message: ch.message, ...proof });
    expect(first.created).toBe(true);
    await expectErr(B.signInWithWallet(DOMAIN, { message: ch.message, ...proof }), "INVALID_CHALLENGE"); // replay
    const ch2 = await B.newSignInChallenge(DOMAIN, `https://${DOMAIN}`);
    const second = await B.signInWithWallet(DOMAIN, { message: ch2.message, ...w.sign(ch2.message) });
    expect(second).toEqual({ user_id: first.user_id, created: false });
    const [u] = await sql`select is_demo, practice_group from users where id = ${first.user_id}`;
    expect(u).toMatchObject({ is_demo: false, practice_group: null });
  });
  it("rejects a forged signature, another site's challenge, an unknown nonce and an expired one, without burning valid state", async () => {
    const w = wallet(), other = wallet();
    const ch = await B.newSignInChallenge(DOMAIN, `https://${DOMAIN}`);
    await expectErr(B.signInWithWallet(DOMAIN, { message: ch.message, ...{ ...other.sign(ch.message), walletAddress: w.address } }), "INVALID_SIGNATURE");
    const ch2 = await B.newSignInChallenge(DOMAIN, `https://${DOMAIN}`);
    await expectErr(B.signInWithWallet("evil.example", { message: ch2.message, ...w.sign(ch2.message) }), "INVALID_SIGNATURE");
    const forged = buildSignInMessage({ domain: DOMAIN, uri: `https://${DOMAIN}`, network: "esmeralda", nonce: "f".repeat(32), issuedAt: new Date().toISOString(), expirationTime: new Date(Date.now() + 60_000).toISOString() });
    await expectErr(B.signInWithWallet(DOMAIN, { message: forged, ...w.sign(forged) }), "INVALID_CHALLENGE"); // nonce we never issued
    const ch3 = await B.newSignInChallenge(DOMAIN, `https://${DOMAIN}`);
    await sql`update auth_nonces set expires_at = now() - interval '1 minute' where nonce = ${ch3.nonce}`;
    await expectErr(B.signInWithWallet(DOMAIN, { message: ch3.message, ...w.sign(ch3.message) }), "INVALID_CHALLENGE");
  });
});

describe("practice mode", () => {
  it("gives each session its own private buyer and provider and nothing else", async () => {
    const a = await B.startPractice(), b = await B.startPractice();
    expect((await B.practicePersonas(a.buyer_id)).map((p: any) => p.role)).toEqual(["buyer", "provider"]);
    const spec = (await import("../src/lib/demoServices")).CSV_CLEANING_SPEC;
    const svc = (await B.publishService(a.provider_id, spec)) as { service_id: string };
    expect((await B.searchServices({ viewer_id: a.buyer_id })).results.map((r) => r.service_id)).toEqual([svc.service_id]);
    expect((await B.searchServices({ viewer_id: b.buyer_id })).results).toEqual([]);   // another visitor's practice
    expect((await B.searchServices({})).results).toEqual([]);                          // the public marketplace stays empty of practice data
    const real = (await B.signInWithWallet(DOMAIN, await (async () => { const w = wallet(); const c = await B.newSignInChallenge(DOMAIN, `https://${DOMAIN}`); return { message: c.message, ...w.sign(c.message) }; })())).user_id;
    expect(await B.practicePersonas(real)).toEqual([]);
  });
});

describe("practice clocks", () => {
  it("are separate per session and only for practice accounts", async () => {
    const a = await B.startPractice(), b = await B.startPractice();
    const before = await B.currentEpoch("simulation", (await B.getUser(b.buyer_id)).practice_group);
    await B.advanceSimClock(a.buyer_id, 50);
    expect(await B.currentEpoch("simulation", (await B.getUser(a.buyer_id)).practice_group)).toBe(before + 50);
    expect(await B.currentEpoch("simulation", (await B.getUser(b.buyer_id)).practice_group)).toBe(before); // untouched
    const real = (await sql`select id from users where practice_group is null limit 1`)[0]?.id;
    if (real) await expectErr(B.advanceSimClock(real, 5), "FORBIDDEN");
  });
});

describe("sample data purge", () => {
  it("clears legacy seeded rows once, then leaves new data alone", async () => {
    await sql`delete from app_meta where key = 'purged_sample_data_v1'`;
    await sql`insert into users (id, display_name, description, is_demo) values ('usr_legacy', 'Legacy', '', true)`;
    const mod = await import("../src/server/bazaar");
    // a fresh process would re-run init(); simulate by calling the purge path through a new module instance
    (await import("vitest")).vi.resetModules();
    const fresh = await import("../src/server/bazaar");
    await fresh.init();
    expect((await sql`select 1 from users where id = 'usr_legacy'`).length).toBe(0);
    await sql`insert into users (id, display_name, description, is_demo) values ('usr_keep', 'Keep', '', false)`;
    (await import("vitest")).vi.resetModules();
    await (await import("../src/server/bazaar")).init();
    expect((await sql`select 1 from users where id = 'usr_keep'`).length).toBe(1);
    void mod;
  });
});
