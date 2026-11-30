# Ootle Bazaar

A service marketplace built on Tari Ootle, designed for people and AI agents.

Ootle Bazaar turns services into structured, machine-readable specifications. Buyers hire providers against clearly defined deliverables and acceptance criteria. Ootle enforces the payment agreement. Delivery evidence and the final outcome produce a verifiable completion record.

## The problem

Most service marketplaces describe work in human-readable listings. Buyers must interpret descriptions, negotiate expectations, and decide whether a delivery meets the agreement.

AI agents face an additional problem. They need structured information about a service before they can reliably select it, provide inputs, request work, and evaluate its output.

Payment records alone do not explain what work a provider agreed to perform or whether the buyer accepted the result.

## The solution

Ootle Bazaar connects five things:

1. Structured service specifications.
2. Explicit job agreements.
3. Ootle-enforced payment conditions.
4. Delivery evidence.
5. Verifiable completion records.

Every service has a defined scope. Every job references a specific version of its service specification. Every completed job records the agreement, evidence commitment, outcome, and settlement reference.

## Core product flow

1. A provider publishes a service.
2. A buyer or authorized agent selects the service.
3. The buyer provides the required inputs.
4. The parties establish the job agreement.
5. The buyer funds the agreement.
6. The provider delivers the agreed output.
7. The buyer reviews the delivery against the acceptance criteria.
8. The agreement settles according to its rules.
9. A completion record becomes available.
10. Provider history reflects the recorded outcomes.

## Product principles

- Clear scope before payment.
- Explicit acceptance criteria.
- Immutable references to agreed service versions.
- Payment rules enforced by Ootle.
- Evidence linked to the job outcome.
- Human and agent access to the same service information.
- Factual provider history.
- No platform custody of customer funds.
- No unsupported claims about privacy, quality, or trustlessness.

## MVP scope

The MVP focuses on one complete service transaction, from publication through settlement and completion recording.

It includes:
- Provider accounts and profiles.
- Structured service listings.
- Service versioning.
- Service discovery and detail retrieval.
- Job creation.
- Agreement confirmation.
- Ootle payment escrow.
- Delivery submission.
- Buyer approval.
- Explicit timeout handling.
- Refund handling under defined conditions.
- Completion records.
- Provider history.
- A documented API.
- A basic agent integration interface.
- A usable public demo.

## Out of scope

- Bidding and proposal systems.
- Social networking.
- Complex arbitration.
- Reputation tokens.
- Subscription management.
- Multi-stage milestone workflows.
- Autonomous access to unrestricted user funds.
- A complex agent identity network.
- Platform custody of funds.
- Claims that a hash proves the truth or quality of submitted work.

## Technology direction

The proposed stack is documented in `docs/ARCHITECTURE.md`.

The implementation must use current, verified Tari Ootle tooling. The coding agent must inspect the repository and official documentation before selecting exact package versions or relying on API signatures.

## Documentation

- `docs/PRODUCT_BRIEF.md`
- `docs/PRODUCT_REQUIREMENTS.md`
- `docs/USER_JOURNEYS.md`
- `docs/SERVICE_SPECIFICATION.md`
- `docs/JOB_AGREEMENT.md`
- `docs/CONTRACT_REQUIREMENTS.md`
- `docs/COMPLETION_RECORDS.md`
- `docs/DATA_MODEL.md`
- `docs/API_SPECIFICATION.md`
- `docs/AGENT_INTERFACE.md`
- `docs/ARCHITECTURE.md`
- `docs/SECURITY_AND_PRIVACY.md`
- `docs/TESTING_AND_ACCEPTANCE.md`
- `docs/CONTEST_SUBMISSION.md`
- `docs/OPEN_DECISIONS.md`
- `AGENTS.md`

## Important implementation rule

The documents define the product's required behavior. They do not prescribe the frontend's visual design, component library, page layout, styling system, or interaction design.

The frontend implementation should satisfy the product requirements while allowing the coding agent to make appropriate design decisions.

**Live app:** https://ootlebazaar.vercel.app

## Project status (30 Nov 2026)

| Part | Status | Evidence |
|---|---|---|
| `JobAgreement` Ootle template (Rust) | Implemented | 28 engine tests pass on the real Ootle engine (`tari_template_test_tooling 0.57.0`), including exact deadline boundaries; mutation-checked |
| Web app, REST API, MCP endpoint | Implemented on the **simulation network** | 39 Vitest tests (hashing, validation, contract parity, transaction verification, Postgres lifecycle), HTTP smoke test, Playwright browser journey |
| Esmeralda testnet deployment | **In progress, not done** | Testnet funds were obtained by burning base-layer test coins; the Ootle wallet had not yet claimed them when this was written. The template is not published and no live transaction exists |
| Live transaction verification | Implemented, tested offline | `POST /api/jobs/{id}/transactions` checks the indexer before changing job state; tested with built event data, not yet against a real Esmeralda transaction |
| Sapient wallet checkout | Implemented, **not tested with a real wallet** | Pay, approve and refund/claim flows use the `window.tari` transaction-request methods; instruction encodings are pinned to the official SDK's output. Exercised in a browser with a fake wallet only; never run against a real Sapient wallet or a funded network |

On the simulation network no funds move. Contract rules run in a TypeScript mirror of the template (`web/src/lib/sim`) with parity tests, and every transaction id starts with `sim:`.

## Repository layout

- `contracts/job_agreement/` Rust Ootle template and engine tests.
- `web/` Next.js app: UI, REST API (`/api/...`), MCP endpoint (`/api/mcp`), OpenAPI (`/api/openapi.json`).
- `docs/` product, contract and research documentation. `docs/CONTRACT_STATE_MACHINE_PROPOSAL.md` is the agreed state machine.

## Run locally

Requirements: Rust (with `wasm32-unknown-unknown`), Node 22, pnpm, PostgreSQL 16.

```bash
# contract
cd contracts/job_agreement
cargo test                                            # engine tests
cargo build --target wasm32-unknown-unknown --release # ~192 KB WASM

# app
cd web
pnpm install
export DATABASE_URL=postgres://bazaar:bazaar@127.0.0.1:5432/bazaar
pnpm build && pnpm start                              # http://localhost:3000, schema and demo data are created on first request
TEST_DATABASE_URL=postgres://bazaar:bazaar@127.0.0.1:5432/bazaar_test npx vitest run
./scripts/smoke.sh                                    # HTTP smoke test against a running app
node scripts/e2e.mjs                                  # browser journey (Playwright)
```

Environment variables: `DATABASE_URL` (required), `ESME_INDEXER_URL` (optional override of the Esmeralda indexer used to verify transactions), `NEXT_PUBLIC_TARI_RESOURCE_ADDRESS` (payment resource, defaults to the native TARI resource), `NEXT_PUBLIC_ESME_EPOCH_SECONDS` (epoch estimate for Esmeralda, default 2520, about 42 minutes, measured once on 30 Nov 2026), `NEXT_PUBLIC_ESME_TEMPLATE_ADDRESS` (published template, when available).

## Known limitations

- Live orders: delivery and revision requests cannot yet be sent from a wallet in the app. The new agreement's address is read from the wallet's reply by pattern, which has not been checked against a real reply.
- Wallet fees: the maximum fee offered (3 TARI) is a cap chosen without measurement.
- Demo identities (no login). A real deployment needs authentication and wallet-bound identity.
- Simulation network only; see the status table.
- Epoch-to-time conversion for Esmeralda is an estimate; exact epoch deadlines are always shown.
- Files are stored in PostgreSQL (max 5 MB, csv/txt/md/json).

Do not claim a feature is complete, tested, deployed, or connected to the Tari network until evidence exists in the repository or from a verified network transaction.
