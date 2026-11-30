# Esmeralda deployment record

The `JobAgreement` template was published to the Tari Ootle Esmeralda test network on 30 November 2026, and one complete order was run against it on the network. This page records what was done and how to check it.

## Published template

| | |
|---|---|
| Template address | `template_19518fb4c7a4ebfbb8f0a6cd6c0f84d86a41459d99bbddf5b4399871526967d3` |
| Publishing transaction | `534aacea6249a5ed6a81c64a8891ec80e706db584e1ae032e0c2b565adda12eb` |
| Fee paid | 1,404,194 base units (about 1.4 TARI) |
| WASM size | 192,097 bytes |

Check it independently: `GET https://esme-indexer-a.ootle.tari.com/templates/19518fb4c7a4ebfbb8f0a6cd6c0f84d86a41459d99bbddf5b4399871526967d3` returns the template's name and function signatures.

## One complete order on the network

Two wallet accounts were used: a buyer and a provider, each signing with its own key. The price was 1 TARI. Windows were 20, 10 and 15 epochs for delivery, review and revision.

| Step | Signed by | Transaction | Event emitted |
|---|---|---|---|
| Fund (create the agreement) | Buyer | `ae64644a2f36b9087d79365cd8995a650c9c7a02cb8c89fbf64cfb7a5be85895` | `JobAgreement.AgreementFunded` |
| Deliver | Provider | `4933428619062d2ffeae8fa404cfd63cdafb579dd28164d29be4ab42187dc82b` | `JobAgreement.DeliverySubmitted` |
| Approve and release | Buyer | `856d309e2e66b440e733d5d62485a541e2a1f054238f1a58539995263d384fef` | `JobAgreement.AgreementReleased` |

The agreement component is `component_ff63ba6c022f1678579a6cf8842db5b37e9fbdbeafb9a03029cdeec5c243e618` and the agreement hash carried by every event is `ca1ca7298c7a3055d869315cb05d3ba282d886859cde9850eac17c0925cb4a8f`. After the approval the provider's revealed balance had risen by the payment (less its own fees), and every transaction was accepted by the network.

The contract's access rules were exercised for real: the delivery was signed with the provider's key and the approval with the buyer's key, which are the only keys the contract accepts for those methods.

## Funding the accounts

Testnet funds came from burning base-layer test coins and claiming them on Ootle. Claim transaction: `0e514ac4457cfce6b85553276cc7934f127f669639cc63ed857528c845c49806`. Revealing part of the private balance to create the account on-chain: `0807e34b1b7c0051d36be2766a4b7fb196103432648302b34f4b860357880cde`. Funding the provider account: `e1fccaa31db6e66cfcac3fccf144a7a2600e2b7628d052c3289f71a0ff9dc32d`.

## What this run was, and was not

This run was driven directly from the Ootle wallet daemon with the scripts in [`contracts/job_agreement/scripts`](../contracts/job_agreement/scripts), not through the web application. The service specification and agreement hashes used were fixed test strings, not an agreement prepared by the application.

What it proves: the published contract enforces its rules on the real network, and the application's transaction verifier correctly accepts these three real transactions and rejects one when given a different agreement hash. Run `RUN_NETWORK_TESTS=1 npx vitest run tests/esmeralda.network.test.ts` in `web/` to repeat that check against the live indexer.

What it does not cover: a real order placed through the web application with a Sapient wallet. That path is implemented and tested against a stubbed indexer, and the template address is now configured, but it has not been run with a real wallet.

## Measured on this network

| Measurement | Value |
|---|---|
| Publishing fee for the 192 KB template | 1,404,194 base units |
| Fee for a delivery or approval call | roughly 4,000 to 5,000 base units |
| Epoch length | 80 base-layer blocks, measured at about 57 minutes over one hour |
