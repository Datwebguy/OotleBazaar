import { describe, it, expect } from "vitest";
import { buildFundInstructions, componentLiteral, resourceLiteral, uintLiteral, hashLiteral } from "@/lib/walletRequest";

// Golden values captured from @tari-project/ootle 0.23.0 (componentAddressLiteral, resourceAddressLiteral,
// amountLiteral, intLiteral, bytesLiteral) on 30 Nov 2026.
const c = (x: string) => "component_" + x.repeat(32);
describe("wallet request encodings match the official SDK", () => {
  it("addresses", () => {
    expect(componentLiteral(c("11")).Literal).toBe("d88058201111111111111111111111111111111111111111111111111111111111111111");
    expect(resourceLiteral("resource_" + "01".repeat(32)).Literal).toBe("d88358200101010101010101010101010101010101010101010101010101010101010101");
  });
  it("integers and hashes", () => {
    expect(uintLiteral(5000000).Literal).toBe("1a004c4b40");
    expect(uintLiteral(240).Literal).toBe("18f0");
    expect(uintLiteral(69).Literal).toBe("1845");
    expect(uintLiteral(103).Literal).toBe("1867");
    expect(uintLiteral(7).Literal).toBe("07");
    expect(hashLiteral("44".repeat(32)).Literal).toBe("58204444444444444444444444444444444444444444444444444444444444444444");
  });
  it("rejects malformed input", () => {
    expect(() => componentLiteral("resource_" + "11".repeat(32))).toThrow();
    expect(() => hashLiteral("zz")).toThrow();
    expect(() => uintLiteral(-1)).toThrow();
  });
});

describe("buildFundInstructions", () => {
  const base = {
    templateAddress: "template_" + "ab".repeat(32), buyerAccount: c("11"), providerAccount: c("22"), providerPublicKey: "33".repeat(32),
    asset: "resource_" + "01".repeat(32), amount: "5000000", serviceSpecHash: "44".repeat(32), agreementHash: "55".repeat(32),
    deliveryWindowEpochs: 240, reviewWindowEpochs: 69, revisionWindowEpochs: 103,
  };
  it("withdraws, stores the bucket, then calls new with the bucket last", () => {
    const ins = buildFundInstructions(base);
    expect(ins.map((i) => Object.keys(i)[0])).toEqual(["CallMethod", "PutLastInstructionOutputOnWorkspace", "CallFunction"]);
    const f = (ins[2] as any).CallFunction;
    expect(f.function).toBe("new");
    expect(f.address).toBe("ab".repeat(32));
    expect(f.args).toHaveLength(11);
    expect(f.args[10]).toEqual({ Workspace: { id: 0, offset: null } });
    expect(f.args[4].Literal).toBe("1a004c4b40");
  });
  it("rejects bad amounts and template addresses", () => {
    expect(() => buildFundInstructions({ ...base, amount: "0" })).toThrow();
    expect(() => buildFundInstructions({ ...base, amount: "1.5" })).toThrow();
    expect(() => buildFundInstructions({ ...base, templateAddress: "nope" })).toThrow();
  });
});
