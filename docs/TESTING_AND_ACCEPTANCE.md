# Testing and acceptance

Every result below says what kind of environment it ran in. Nothing here is a mainnet or testnet result unless it says so.

## Commands

| What | Command | Environment |
|---|---|---|
| Contract rules | `cd contracts/job_agreement && cargo test` | Real Ootle engine, in-process (`tari_template_test_tooling 0.57.0`) |
| App unit and integration | `cd web && npx vitest run` | Local PostgreSQL, practice ledger (a TypeScript mirror of the contract) |
| HTTP smoke | `web/scripts/smoke.sh` against a running app | Running app; forged cookies, forged sign-in, agent limits |
| Browser journey | `node web/scripts/e2e.mjs` | Playwright against a running app in practice mode, including phone width |

## What is covered

- **Contract (28 tests):** every state transition, unauthorized callers, duplicate funding and settlement, wrong amount and asset, the exact deadline boundary on both sides (a party acts while `epoch <= deadline`, the counterparty may claim from `deadline + 1`), one revision only, and vault balance after each outcome.
- **Preview ledger parity:** the TypeScript mirror is run against the same scenarios as the contract.
- **Hashing:** canonical JSON is deterministic, key order does not matter, floats are rejected.
- **Verification of live transactions:** pending, aborted, wrong-agreement, wrong-transaction and malformed ids are rejected; duplicates, wrong party and wrong state are rejected by the service. This uses constructed event data, not a real network response.
- **Wallet requests:** instruction encodings (addresses, integers, hashes) are compared with values produced by the official `@tari-project/ootle` 0.23.0 SDK; the Ootle address decoder is checked against a real Esmeralda address and its known public key.
- **Live-network orders:** link wallets, create an Esmeralda order, build the funding request, refuse unconfirmed or mismatched transactions, record a confirmed one once. The indexer is stubbed with constructed responses.
- **Live order lifecycle:** a wrong delivery hash on the chain is refused and stores nothing; a matching one is stored with the chain's epochs; one revision, a second delivery, approval and the completion record (outcome, settlement transaction, epoch and evidence hash) all follow the chain's events. The indexer is stubbed with constructed responses.
- **Browser, fake wallet:** a live order page was driven with an injected `window.tari`; the wallet received the 3 funding instructions and the app refused the fake transaction because the real indexer had no record of it.
- **Sign-in:** the wallet signature check (valid, wrong message, wrong address, wrong site, wrong or reused or expired challenge, malformed and non-canonical signatures), the signed session cookie, and the full database flow. The signer in these tests is a stand-in that follows the same scheme. As a cross-check, its signatures were also accepted, and a wrong-challenge signature rejected, by the reference dApp's own verifier running in a browser (universe.tari.mw/paylink). This has **not** been run with a real wallet.
- **Practice isolation:** each practice session sees only its own listings, has its own clock, cannot link a real wallet, and cannot hire or be hired by real accounts; the public marketplace never shows practice data; legacy seeded data is purged once.
- **Real network:** `tests/esmeralda.network.test.ts` (run with `RUN_NETWORK_TESTS=1`) verifies the three real Esmeralda transactions of the recorded run against the public indexer and rejects them for a different agreement.
- **Application lifecycle:** publish, immutable versions, hire, fund, deliver, revise, approve, timeout, refund, completion records, provider history, agent scopes and spending limits.

## Not yet covered

- A real order placed through the web application with a Sapient wallet. (The contract itself was run on Esmeralda; see docs/ESMERALDA_DEPLOYMENT.md.)
- Wallet sign-in and signing with a real Sapient wallet.
- Reading the new agreement's address from a real wallet reply.

## Acceptance

An item is accepted only when the matching command passes and the environment column above is stated in the report. Features without evidence are listed under "Not yet covered" and in the README status table.
