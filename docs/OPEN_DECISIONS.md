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
