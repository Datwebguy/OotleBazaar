import { describe, it, expect } from "vitest";
import { decodeOotleAddress } from "@/lib/ootleAddress";

// A real Esmeralda address created by Ootle wallet daemon 0.57.0. Its account key is the public key
// the faucet burn was addressed to.
const ADDR = "otl_esm_1djl4wl7qthlcrtwl9v6mv3jdv0zzkhcudxv8aknkyh2t6xehlafcgnst64rul8a7cmavg00qcg6ttysynkhrqmd5uugsela20f7gzus6ld28u";
describe("decodeOotleAddress", () => {
  it("reads the account key of a real address", () => {
    const a = decodeOotleAddress(ADDR);
    expect(a.hrp).toBe("otl_esm_");
    expect(a.network).toBe("esmeralda");
    expect(a.accountKey).toBe("6cbf577fc05dff81addf2b35b6464d63c42b5f1c69987eda7625d4bd1b37ff53");
  });
  it("rejects corrupted and mixed-case addresses", () => {
    expect(() => decodeOotleAddress(ADDR.slice(0, -1) + "q")).toThrow();
    expect(() => decodeOotleAddress(ADDR.toUpperCase())).toThrow();
    expect(() => decodeOotleAddress("nonsense")).toThrow();
  });
});
