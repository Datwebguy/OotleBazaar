import { describe, it, expect } from "vitest";
import { buildSignInMessage, parseSignInMessage, verifySignIn } from "@/lib/walletAuth";
import { wallet, hex, toLe, L } from "./helpers/wallet";

const NOW = Date.parse("2026-11-30T19:00:00Z");
const msg = (over = {}) => buildSignInMessage({ domain: "ootlebazaar.vercel.app", statement: "Sign in to Ootle Bazaar. No funds move.", uri: "https://ootlebazaar.vercel.app", network: "esmeralda", nonce: "n-123", issuedAt: "2026-11-30T18:59:00Z", expirationTime: "2026-11-30T19:04:00Z", ...over });
const expectOk = { domain: "ootlebazaar.vercel.app", nonce: "n-123", now: NOW };

describe("sign in with a wallet", () => {
  it("accepts a valid signature and returns the address's own key", () => {
    const w = wallet(); const m = msg();
    const r = verifySignIn(m, w.sign(m), expectOk);
    expect(r).toMatchObject({ ok: true, network: "esmeralda" });
  });
  it("round-trips the message format", () => {
    expect(parseSignInMessage(msg())).toMatchObject({ domain: "ootlebazaar.vercel.app", nonce: "n-123", statement: "Sign in to Ootle Bazaar. No funds move." });
    expect(parseSignInMessage("hello")).toBeNull();
  });
  it("rejects a signature made for another message, address, nonce or site, and expired requests", () => {
    const w = wallet(), other = wallet(); const m = msg();
    const p = w.sign(m);
    expect(verifySignIn(msg({ statement: "different" }), p, expectOk)).toMatchObject({ ok: false });          // message changed after signing
    expect(verifySignIn(m, { ...p, walletAddress: other.address }, expectOk)).toMatchObject({ ok: false });    // someone else's address
    expect(verifySignIn(m, { ...other.sign(m), walletAddress: w.address }, expectOk)).toMatchObject({ ok: false }); // another wallet's signature under my address
    expect(verifySignIn(m, p, { ...expectOk, nonce: "n-999" })).toMatchObject({ ok: false });                  // not the issued nonce
    expect(verifySignIn(m, p, { ...expectOk, domain: "evil.example" })).toMatchObject({ ok: false });          // wrong site
    expect(verifySignIn(m, p, { ...expectOk, now: NOW + 10 * 60_000 })).toMatchObject({ ok: false });          // expired
    expect(verifySignIn(msg({ network: "mainnet" }), p, expectOk)).toMatchObject({ ok: false });
  });
  it("rejects malformed and tampered proofs", () => {
    const w = wallet(); const m = msg(); const p = w.sign(m);
    expect(verifySignIn(m, { ...p, signature: "00".repeat(32) }, expectOk)).toMatchObject({ ok: false });
    expect(verifySignIn(m, { ...p, signature: "zz" }, expectOk)).toMatchObject({ ok: false });
    expect(verifySignIn(m, { ...p, publicNonce: "00".repeat(32) }, expectOk)).toMatchObject({ ok: false });
    expect(verifySignIn(m, { ...p, signature: hex(toLe(L + 1n)) }, expectOk)).toMatchObject({ ok: false });   // non-canonical scalar
    expect(verifySignIn(m, { ...p, walletAddress: "otl_esm_1nonsense" }, expectOk)).toMatchObject({ ok: false });
  });
});
