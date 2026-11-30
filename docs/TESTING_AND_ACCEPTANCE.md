# Testing and acceptance

Every result below says what kind of environment it ran in. Nothing here is a mainnet or testnet result unless it says so.

## Commands

| What | Command | Environment |
|---|---|---|
| Contract rules | `cd contracts/job_agreement && cargo test` | Real Ootle engine, in-process (`tari_template_test_tooling 0.57.0`) |
| App unit and integration | `cd web && npx vitest run` | Local PostgreSQL, preview ledger (a TypeScript mirror of the contract) |
| HTTP smoke | `web/scripts/smoke.sh` against a running app | Running app, preview ledger |
| Browser journey | `node web/scripts/e2e.mjs` | Playwright against a running app, preview ledger |

## What is covered

- **Contract (28 tests):** every state transition, unauthorized callers, duplicate funding and settlement, wrong amount and asset, the exact deadline boundary on both sides (a party acts while `epoch <= deadline`, the counterparty may claim from `deadline + 1`), one revision only, and vault balance after each outcome.
- **Preview ledger parity:** the TypeScript mirror is run against the same scenarios as the contract.
- **Hashing:** canonical JSON is deterministic, key order does not matter, floats are rejected.
- **Verification of live transactions:** pending, aborted, wrong-agreement, wrong-transaction and malformed ids are rejected; duplicates, wrong party and wrong state are rejected by the service. This uses constructed event data, not a real network response.
- **Application lifecycle:** publish, immutable versions, hire, fund, deliver, revise, approve, timeout, refund, completion records, provider history, agent scopes and spending limits.

## Not yet covered

- Any run against the Esmeralda testnet. No transaction has been submitted.
- Wallet signing from the browser.
- Delivery evidence hash comparison between the on-chain event and the stored evidence for live jobs.

## Acceptance

An item is accepted only when the matching command passes and the environment column above is stated in the report. Features without evidence are listed under "Not yet covered" and in the README status table.
