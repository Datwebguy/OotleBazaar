/**
 * Network test: verifies the real transactions of the Esmeralda deployment run (see docs/ESMERALDA_DEPLOYMENT.md)
 * against the live public indexer. Skipped unless RUN_NETWORK_TESTS=1, because it needs internet access.
 */
import { it as base, expect } from "vitest";
const it = base.skipIf(!process.env.RUN_NETWORK_TESTS);
import { verifyTransaction } from "@/lib/chainVerify";
const IX = "https://esme-indexer-a.ootle.tari.com";
const AH = "ca1ca7298c7a3055d869315cb05d3ba282d886859cde9850eac17c0925cb4a8f";
const cases: [string, string, string][] = [
  ["AgreementFunded", "ae64644a2f36b9087d79365cd8995a650c9c7a02cb8c89fbf64cfb7a5be85895", ""],
  ["DeliverySubmitted", "4933428619062d2ffeae8fa404cfd63cdafb579dd28164d29be4ab42187dc82b", ""],
  ["AgreementReleased", "856d309e2e66b440e733d5d62485a541e2a1f054238f1a58539995263d384fef", ""],
];
for (const [topic, tx] of cases) {
  it(`verifies the real ${topic} transaction against the live indexer`, async () => {
    const v = await verifyTransaction({ indexerUrl: IX, transactionId: tx, expectedTopic: topic, agreementHash: AH });
    console.log(topic, JSON.stringify(v).slice(0, 400));
    expect(v.verified).toBe(true);
  }, 60000);
}
it("rejects the same transaction for a different agreement", async () => {
  const v = await verifyTransaction({ indexerUrl: IX, transactionId: cases[0][1], expectedTopic: "AgreementFunded", agreementHash: "00".repeat(32) });
  expect(v.verified).toBe(false);
});
