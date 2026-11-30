# Open Decisions

This document records decisions requiring confirmation during implementation.

The coding agent should not silently invent product decisions.

## 1. Initial service category

Status: OPEN

The marketplace must support multiple service categories.

The MVP demo should begin with one service category that has:
- Clear buyer inputs.
- Defined provider outputs.
- A fixed price.
- A checkable delivery deadline.
- Explicit acceptance criteria.
- A straightforward evidence format.

The first category has not been selected.

Do not treat the example in SERVICE_SPECIFICATION.md as the final choice.

## 2. Asset and network

Status: VERIFY

Confirm:
- Target network.
- Payment asset.
- Asset identifier.
- Wallet support.
- Transaction fees.
- Current mainnet and testnet configuration.

Do not assume an asset identifier from an outdated example.

## 3. Provider acceptance

Status: OPEN

Decide whether a provider must explicitly accept a job before funding or whether the buyer funds an offer that is immediately available to the provider.

The choice affects:
- Job state.
- Timeout conditions.
- Refund conditions.
- User journey.
- Contract methods.

The selected flow must be explicit.

## 4. Timeout rules

Status: OPEN

Define separate rules for:
- Provider acceptance timeout.
- Delivery deadline.
- Buyer review timeout.

For each rule, specify:
- Starting event.
- Epoch or time condition.
- Authorized caller.
- Settlement result.
- Refund result.
- Final status.

Do not use one generic timeout for every situation.

## 5. Revision enforcement

Status: OPEN

Determine which revision rules require on-chain enforcement and which are application-level workflow rules.

The contract must still protect funds and settlement.

## 6. Service registry

Status: OPEN

Decide whether service publication needs an on-chain registry in the MVP.

The minimum design may keep service specifications off-chain and commit their hashes in job agreements.

Do not add a separate contract without a clear requirement.

## 7. Completion record location

Status: OPEN

Determine which completion fields belong on-chain and which remain in the database.

At minimum, the on-chain agreement and settlement must be independently identifiable.

## 8. Agent integration

Status: OPEN

Determine whether the MVP ships:
- REST API only.
- REST API plus a thin MCP server.

Do not build a complex agent infrastructure before the core marketplace flow works.

## 9. File storage

Status: OPEN

Select storage for delivery files.

Define:
- Access control.
- File size limits.
- File retention.
- Hash calculation.
- Evidence availability.
- Deletion and privacy policy.

## 10. Authentication

Status: OPEN

Select an authentication method compatible with the product and deployment environment.

Keep application identity separate from wallet signing authority.

## 11. Reviews

Status: DEFERRED

Reviews are not required for the initial MVP.

If implemented later, keep reviews separate from verified transaction outcomes.

## 12. Multi-milestone jobs

Status: OUT OF SCOPE

The initial MVP uses one funded agreement and one final settlement lifecycle.

## Decision record format

For every resolved decision, record:
- Decision.
- Reason.
- Alternatives considered.
- Consequences.
- Date.
- Relevant code or documentation references.

## Resolutions (30 Nov 2026, decided by the project owner)

1. Initial service category: CSV data cleaning and normalization (`web/src/lib/demoServices.ts`). The core stays category-independent.
2. Asset and network: simulation network for the demo; Esmeralda configured but not deployed (faucet empty). Epoch length is an explicit, unverified estimate per network (`web/src/lib/network.ts`).
3. Provider acceptance: none. Funding makes the job available to the provider.
4. Timeouts: delivery 7 days from funding (buyer refund after); buyer review 48 hours after each delivery (provider timeout claim after); revision redelivery 3 days from the revision request epoch (buyer refund after). Strict boundaries: act while `epoch <= deadline`, counter-claim from `deadline + 1`. See `CONTRACT_STATE_MACHINE_PROPOSAL.md`.
5. Revisions: one per agreement, enforced by the contract and by the application; reason and full history kept in the application.
6. Service registry: none on-chain. Specs stay off-chain; agreements commit to their hash.
7. Completion records: application database, reproducible from stored spec, agreement, evidence and settlement data.
8. Agent integration: REST plus a thin MCP endpoint over HTTP, with scoped owner-issued keys and a spending limit.
9. File storage: PostgreSQL bytea, 5 MB, csv/txt/md/json, SHA-256 on upload, access limited to job parties.
10. Authentication: demo identities for the MVP (known limitation).
