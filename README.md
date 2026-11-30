# Ootle Bazaar

**Hire services against a written specification. Pay on proof.**

Ootle Bazaar is a marketplace where every service is a structured, versioned specification, every order is an agreement that names the exact version being bought, and the payment is held by a smart contract on [Tari Ootle](https://ootle.tari.com/) until the work is settled. Each order ends in a completion record that anyone can re-check. People and AI agents use the same service information and the same rules.

**Live application:** https://ootlebazaar.vercel.app
**API description:** https://ootlebazaar.vercel.app/api/openapi.json
**Source:** this repository, MIT licensed

---

## Contents

1. [Why this exists](#why-this-exists)
2. [What it does](#what-it-does)
3. [How an order works](#how-an-order-works)
4. [Use it](#use-it)
5. [For AI agents](#for-ai-agents)
6. [What is enforced, and by whom](#what-is-enforced-and-by-whom)
7. [Architecture](#architecture)
8. [The agreement contract](#the-agreement-contract)
9. [Verification and tests](#verification-and-tests)
10. [Run it yourself](#run-it-yourself)
11. [API overview](#api-overview)
12. [Project status](#project-status)
13. [Repository map and documentation](#repository-map-and-documentation)

---

## Why this exists

Most service marketplaces describe work in prose. The buyer has to interpret the listing, negotiate what is included, and decide at the end whether the result is good enough. Payment records say that money moved, but not what was promised or whether the buyer accepted the result.

The problem is sharper for AI agents. An agent cannot reliably choose a service, supply the right inputs, or judge a delivery from a marketing paragraph. It needs the scope in a form it can read, validate against, and act on.

Ootle Bazaar closes that gap by making the agreement itself the product. Scope is written down before anyone pays, payment follows rules that no one can quietly change, and the outcome is recorded as a fact rather than a rating.

## What it does

Ootle Bazaar connects five things, and each one is checked, not asserted.

**1. Structured service specifications.** A provider describes a service as data: what the buyer supplies, what the provider returns, how long delivery takes, the price, the revision policy, and an acceptance checklist written as concrete checks. The specification is validated on publication and fingerprinted with SHA-256 over canonical JSON (RFC 8785), so the same specification always produces the same fingerprint.

**2. Immutable versions and exact agreements.** A published version never changes. A provider who edits a listing publishes a new version. An order records the exact version, the buyer's inputs, the price and the deadline windows in one agreement, and the agreement hash commits to all of it. Existing orders keep the version they were placed against.

**3. Payment held by a contract.** Funds are locked in a `JobAgreement` contract on Tari Ootle. The contract, not this application, decides when money moves. The application cannot mark an order paid: it changes an order's state only after the network confirms that a transaction committed and emitted the expected event for that exact agreement.

**4. Delivery evidence.** Each delivered file is hashed, and the delivery is committed with a single hash over the set. For orders on the network, the server recomputes that commitment from the uploaded files and requires the network's event to carry exactly the same hash. A hash shows that a file was not altered after delivery. It does not show that the work is good, and the product says so wherever it appears.

**5. Completion records.** Every order ends in one of four distinct outcomes: approved, approved after revision, paid after the buyer's review window ended, or refunded. Each produces a record that links the listing version, the agreement, the evidence commitment and the settlement transaction, with an independent check that recomputes the fingerprints. A provider's history is only these recorded outcomes. There is no score and no ranking.

Humans and agents read the same specification, follow the same agreement rules and get the same record.

## How an order works

An order moves through six contract states. Deadlines are measured in network epochs and enforced by the contract; times shown in the interface are estimates, and the exact epoch is always available.

```mermaid
stateDiagram-v2
    [*] --> Funded: buyer funds the agreement
    Funded --> Delivered: provider delivers by the delivery deadline
    Funded --> Refunded: delivery deadline passes, buyer claims refund
    Delivered --> Released: buyer approves within the review window
    Delivered --> RevisionRequested: buyer requests the one included revision
    Delivered --> TimeoutSettled: review window ends, provider claims payment
    RevisionRequested --> Delivered: provider redelivers by the revision deadline
    RevisionRequested --> Refunded: revision deadline passes, buyer claims refund
    Released --> [*]
    TimeoutSettled --> [*]
    Refunded --> [*]
```

The deadline rule is strict and has no overlap. A party can act while the current epoch is at or before the deadline. The counterparty's claim opens at the next epoch. There is no epoch in which both can act.

| Step | Who | Allowed when |
|---|---|---|
| Deliver | Provider | Current epoch is at or before the delivery deadline |
| Approve | Buyer | At or before the review deadline |
| Request revision | Buyer | At or before the review deadline, once per order |
| Redeliver | Provider | At or before the revision deadline |
| Claim payment after silence | Provider | After the review deadline. Recorded as a timed-out review, never as approval |
| Claim refund | Buyer | After the delivery deadline, or after the revision deadline |

Product defaults are seven days to deliver, a 48 hour review window, three days to redeliver after a revision request, and one included revision. They are converted to epoch counts once, when the agreement is prepared, using the network's measured epoch length (about 57 minutes on Esmeralda), and the epoch counts are what the contract enforces.

## Use it

### Try the whole flow in practice mode

No wallet and no sign-up are needed.

1. Open https://ootlebazaar.vercel.app and choose **Sign in**, then **Try practice mode**.
2. You are given a private practice buyer and a private practice provider. Switch between them from the bar at the top of the page.
3. As the provider, open **Sell**, choose **Start from an example**, add a name and descriptions, and publish.
4. As the buyer, open the listing, provide the inputs it asks for, review the agreement, and agree. Funding happens on the practice ledger.
5. As the provider, upload the deliverables and submit the delivery.
6. As the buyer, review the delivery against the checklist and approve it, or request the included revision.
7. Open the completion record and read the independent check.
8. In an order's sidebar, use the practice clock to skip ahead and see what happens when a deadline passes: the refund after a missed delivery, or the payment claim after a silent review window.

Practice mode runs the contract's rules on a TypeScript copy that is tested against the contract for parity. It moves no funds, its transaction ids start with `sim:`, and every page says it is practice. Each visitor has an isolated account pair and a separate clock. Nothing a visitor creates appears in the public marketplace.

### Place real orders with a Tari wallet

Real orders use the Esmeralda test network and the [Sapient](https://sapient.tari.mw) wallet. The agreement contract is published on that network (see [Project status](#project-status) and [`docs/ESMERALDA_DEPLOYMENT.md`](docs/ESMERALDA_DEPLOYMENT.md)).

1. Choose **Sign in with Sapient wallet**. The wallet shows a plain-text message and signs it to prove you control the address. No transaction is sent and no funds move. The signature is verified on the server against the key encoded in your address.
2. In **Profile and payout wallet**, your wallet account is saved so you can take part in orders.
3. Buyers approve the payment in their own wallet. The contract holds the funds. Providers deliver and claim in their wallet. Every state change is recorded only after the network confirms it.

## For AI agents

Agents use the same business rules as people. The interface exists to give an agent the specification it needs, within limits its owner sets.

An owner creates an agent key in the **Agents** page and chooses its scopes and a spending limit. Read permissions and transaction permissions are separate.

| Scope | Allows |
|---|---|
| `services:read` | Search services, read specifications, validate inputs |
| `jobs:read` | Read order status and deliveries |
| `records:read` | Read completion records and provider history |
| `jobs:prepare` | Prepare an agreement without committing to it |
| `jobs:create` | Create an order, within the key's spending limit |
| `jobs:revise` | Request the included revision |
| `jobs:approve` | Approve a delivery |

Publishing a service, delivering work and claiming a timeout are available only to a signed-in person. A key never holds a private key or seed phrase, and a key with a spending limit of zero cannot create an order.

The endpoint is `POST /api/mcp` (JSON-RPC 2.0, Model Context Protocol) with `Authorization: Bearer <key>`. The tools are `search_services`, `get_service_details`, `validate_service_inputs`, `prepare_job`, `create_job`, `get_job_status`, `get_job_delivery`, `get_completion_record` and `get_provider_history`. The same operations are available over REST, described by the OpenAPI document.

## What is enforced, and by whom

| Guarantee | Enforced by |
|---|---|
| Payment moves only under the agreement's rules | The Ootle contract |
| Only the named buyer or provider can call each contract method | Contract access rules, keyed to each party's public key |
| Deadlines, the single revision, and no double settlement | The contract, tested at the exact boundary epochs |
| The application cannot declare an order paid | Server: state changes only after the indexer confirms a committed transaction with the expected event and agreement hash |
| A delivery's hash matches the files uploaded | Server recomputes it; the network's event must carry the same value |
| A published version cannot change under an order | Immutable versions and a deterministic agreement hash |
| Token amounts never use floating point | Integer base units everywhere |
| Sessions cannot be forged | Signed cookies; wallet sign-in uses single-use, expiring challenges |

Some things are deliberately not claimed. A hash proves a file was not changed after delivery, not that the work is correct or good. The platform holds no customer funds. The application makes no claim of complete privacy: the agreement hash, the delivery commitment and the outcome are recorded on a public network.

## Architecture

```mermaid
flowchart LR
    subgraph Clients
      B[Browser: buyer and provider]
      A[AI agent over MCP or REST]
      W[Sapient wallet]
    end
    subgraph App["Next.js application"]
      UI[Marketplace interface]
      API[REST API and MCP endpoint]
      SV[Validation, hashing, agreement preparation]
      VR[Transaction verification]
    end
    DB[(PostgreSQL)]
    IX[Ootle indexer]
    C[JobAgreement contract on Ootle]

    B --> UI
    A --> API
    UI --> API
    API --> SV
    SV --> DB
    B -- sign and submit --> W
    W -- transaction --> C
    C -- events --> IX
    API --> VR
    VR -- confirm committed transaction and event --> IX
    VR --> DB
```

| Layer | Choice |
|---|---|
| Contract | Rust, Tari Ootle template (`tari_template_lib` 0.42.1) |
| Contract tests | Real Ootle engine (`tari_template_test_tooling` 0.57.0, `tari_ootle_transaction` 0.57.0) |
| Application | Next.js 16, TypeScript, React, Tailwind CSS |
| Data | PostgreSQL; amounts as `NUMERIC(40,0)` integer base units |
| Validation and hashing | Zod, RFC 8785 canonical JSON, SHA-256 |
| Wallet | Sapient through `window.tari`: sign-in by address ownership proof, and the transaction-request methods for payments |
| Chain reads | Ootle indexer REST API |
| Agent interface | Model Context Protocol over HTTP, scoped keys, spending limits |

The marketplace core knows nothing about any one kind of service. A service category is data in a specification.

## The agreement contract

The `JobAgreement` template lives in [`contracts/job_agreement/src/lib.rs`](contracts/job_agreement/src/lib.rs). It creates one component per order, holds the payment in a vault, and sets per-method access rules from the two parties' public keys, with no owner and rules that cannot be updated.

| Method | Caller | Effect |
|---|---|---|
| `new(...)` | Buyer | Validates the asset and amount, locks the payment, records the agreement hash and windows, emits `AgreementFunded` |
| `submit_delivery(hash)` | Provider | Records the delivery commitment and opens the review window |
| `request_revision(hash)` | Buyer | Uses the one included revision and sets the revision deadline |
| `approve(delivery_number)` | Buyer | Releases payment to the provider |
| `claim_review_timeout()` | Provider | After the review window, releases payment, recorded as a timeout |
| `claim_refund()` | Buyer | After a missed deadline, returns the full payment |
| `status`, `*_deadline`, `delivery_number`, `revisions_used`, `vault_balance` | Anyone | Read-only views |

Each state change emits an event carrying the agreement hash, so an indexer, an auditor or this application can confirm exactly which agreement a transaction belongs to.

## Verification and tests

| What | Command | What it covers |
|---|---|---|
| Contract | `cd contracts/job_agreement && cargo test` | 28 tests on the real Ootle engine: every state transition, unauthorized callers, duplicate funding and settlement, wrong amounts and assets, the exact deadline epoch on both sides, one revision only, vault balance after every outcome |
| Network check | `cd web && RUN_NETWORK_TESTS=1 npx vitest run tests/esmeralda.network.test.ts` | Verifies the real Esmeralda transactions against the live public indexer |
| Application | `cd web && npx vitest run` | 66 unit and integration tests against PostgreSQL: hashing, validation, contract parity, transaction verification, wallet sign-in, signed sessions, practice isolation, the full order lifecycle on both the practice ledger and a stubbed network |
| HTTP | `web/scripts/smoke.sh` | Forged cookies and forged sign-ins refused, agent limits, OpenAPI |
| Browser | `node web/scripts/e2e.mjs` | The whole journey in a real browser, including isolation from another visitor and the phone layout |

Contract tests were checked by mutation: deliberately breaking a rule makes a test fail. The practice ledger is held to the contract by parity tests.

## Run it yourself

Requirements: Rust with the `wasm32-unknown-unknown` target, Node 22, pnpm, PostgreSQL 16.

```bash
# the contract
cd contracts/job_agreement
cargo test
cargo build --target wasm32-unknown-unknown --release     # about 192 KB WASM

# the application
cd ../../web
pnpm install
export DATABASE_URL=postgres://bazaar:bazaar@127.0.0.1:5432/bazaar
pnpm build && pnpm start                                  # http://localhost:3000
```

The schema is created on first request. To run the tests, create a `bazaar_test` database and run `npx vitest run`; to exercise a running instance, run `./scripts/smoke.sh` and `node scripts/e2e.mjs`.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection (required) |
| `SESSION_SECRET` | 32 or more characters used to sign session cookies. If unset, a key is derived from `DATABASE_URL` |
| `NEXT_PUBLIC_ESME_TEMPLATE_ADDRESS` | Published `JobAgreement` template on Esmeralda. Enables real orders. The deployed value is the address above |
| `NEXT_PUBLIC_TARI_RESOURCE_ADDRESS` | Payment resource; defaults to the native TARI resource |
| `ESME_INDEXER_URL` | Override for the indexer used to verify transactions |
| `NEXT_PUBLIC_ESME_EPOCH_SECONDS` | Epoch length used to estimate times; default 3420 (about 57 minutes, measured) |

## API overview

Amounts are strings of integer base units. All identifiers are opaque. The full description is the OpenAPI document at `/api/openapi.json`.

| Area | Operations |
|---|---|
| Services | List and search, read a version, validate inputs, publish, publish a new version, retire a listing |
| Orders | Prepare an agreement, create an order, read status and deliveries, upload files |
| Practice ledger | Submit a delivery, request a revision, approve, claim timeout, claim refund, advance the practice clock |
| Live network | Get the wallet instructions for an action, then record the confirmed transaction |
| Records | Completion records, provider history |
| Accounts | Start practice mode, wallet sign-in challenge and verification, sign out, profile, payout wallet, notifications |
| Agents | Create and revoke keys, MCP endpoint |

## Project status

| Part | State | Evidence |
|---|---|---|
| `JobAgreement` contract | Complete | 28 passing engine tests, mutation-checked |
| Marketplace, API, MCP endpoint | Complete | 66 passing tests, smoke test and browser journey, run against the live site |
| Practice mode | Complete | Isolated per visitor, each with its own clock; parity-tested against the contract |
| Wallet sign-in | Implemented | Signature check follows the wallet reference implementation and was cross-checked against its own verifier in a browser. Awaiting a run with a real wallet |
| Wallet checkout and live-network recording | Implemented | Instruction encodings match the official SDK's output. The server's verifier accepts the three real Esmeralda transactions above and rejects them for a different agreement; the full order lifecycle is also tested against a stubbed indexer. A real order through the application with a Sapient wallet has not yet been run |
| Esmeralda deployment | Published and exercised | The contract is published (`template_19518fb4c7a4ebfbb8f0a6cd6c0f84d86a41459d99bbddf5b4399871526967d3`) and one full order, funded, delivered and approved, ran on the network with each party signing with its own key. Transaction ids are in [`docs/ESMERALDA_DEPLOYMENT.md`](docs/ESMERALDA_DEPLOYMENT.md). That run used the wallet daemon directly, not the web application |

The interface says plainly what each mode is: practice mode is labelled throughout, and the status bar shows that real orders are open on the test network.

## Repository map and documentation

```
contracts/job_agreement/   Rust Ootle template and engine tests
web/                       Next.js application, REST API, MCP endpoint, tests and scripts
docs/                      Product and engineering documentation
```

| Document | Contents |
|---|---|
| [`docs/PRODUCT_BRIEF.md`](docs/PRODUCT_BRIEF.md) | The problem, audience and positioning |
| [`docs/PRODUCT_REQUIREMENTS.md`](docs/PRODUCT_REQUIREMENTS.md) | Requirements and acceptance criteria |
| [`docs/USER_JOURNEYS.md`](docs/USER_JOURNEYS.md) | Buyer, provider and agent journeys |
| [`docs/SERVICE_SPECIFICATION.md`](docs/SERVICE_SPECIFICATION.md) | The structured specification format |
| [`docs/JOB_AGREEMENT.md`](docs/JOB_AGREEMENT.md) | The agreement and its hash |
| [`docs/CONTRACT_REQUIREMENTS.md`](docs/CONTRACT_REQUIREMENTS.md) | Contract requirements |
| [`docs/CONTRACT_STATE_MACHINE_PROPOSAL.md`](docs/CONTRACT_STATE_MACHINE_PROPOSAL.md) | The agreed state machine and deadline rule |
| [`docs/COMPLETION_RECORDS.md`](docs/COMPLETION_RECORDS.md) | Completion records and their checks |
| [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md) | Database model |
| [`docs/API_SPECIFICATION.md`](docs/API_SPECIFICATION.md) | API behaviour |
| [`docs/AGENT_INTERFACE.md`](docs/AGENT_INTERFACE.md) | Agent tools, scopes and limits |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | System design |
| [`docs/SECURITY_AND_PRIVACY.md`](docs/SECURITY_AND_PRIVACY.md) | Threats and privacy statements |
| [`docs/ESMERALDA_DEPLOYMENT.md`](docs/ESMERALDA_DEPLOYMENT.md) | The published template, the recorded on-network order and its transaction ids |
| [`docs/TESTING_AND_ACCEPTANCE.md`](docs/TESTING_AND_ACCEPTANCE.md) | Test strategy and what each result covers |
| [`docs/OPEN_DECISIONS.md`](docs/OPEN_DECISIONS.md) | Decisions made and their reasons |
| [`docs/SOURCES.md`](docs/SOURCES.md) | Technical sources |

## License

MIT. See [LICENSE](LICENSE).
