# Tari Ootle Contract Requirements

## Purpose

The contract enforces the payment and agreement lifecycle for Ootle Bazaar jobs.

The application manages service discovery, structured specifications, user workflows, evidence storage, and indexing.

The contract controls funds and enforces the agreed settlement conditions.

## Contract responsibilities

The contract design must support:

1. Agreement creation.
2. Agreement funding.
3. Provider and buyer authorization.
4. Delivery commitment recording, where appropriate.
5. Buyer-approved settlement.
6. Timeout-based settlement.
7. Valid refund paths.
8. Duplicate-action prevention.
9. Event emission for application indexing.
10. Readable agreement state.

## Suggested contract model

Use a focused job agreement component.

A service registry may be added only if it provides a clear MVP benefit.

The initial design should not require every service description, file, or large schema to live on-chain.

The application should store detailed service information off-chain and commit to its canonical hash.

## Contract state

The component should hold the minimum state needed to enforce the agreement.

Candidate fields:
- Buyer identity or authorized account.
- Provider payout destination.
- Agreed asset.
- Agreed amount.
- Service specification hash.
- Agreement hash.
- Current job state.
- Delivery commitment.
- Relevant deadline epochs.
- Revision count, if enforced on-chain.
- Settlement outcome.

The final state representation must be based on the current Tari Template Library.

## Required operations

The exact Rust method signatures must be verified against current Tari APIs.

Conceptual operations:

### Create agreement
Creates the agreement component with fixed terms and authorization rules.

### Fund agreement
Accepts the agreed asset and amount into the contract-controlled vault.

The contract must reject:
- Wrong asset.
- Wrong amount.
- Duplicate funding.
- Funding after an invalid deadline.
- Invalid caller or authorization.

### Submit delivery
Records the delivery commitment or evidence hash.

The contract must reject:
- Delivery from an unauthorized provider.
- Delivery in an invalid state.
- Duplicate delivery where not permitted.
- Delivery after an enforced deadline.

### Request revision
Records a permitted revision request.

If revision limits are enforced on-chain, the contract must reject requests beyond the agreed limit.

If revisions are handled off-chain, the contract must still preserve the final settlement rules and the application must maintain the revision history.

### Approve and release
Allows the authorized buyer to approve the delivery and release funds to the provider.

The contract must reject:
- Approval by an unauthorized identity.
- Approval before valid delivery.
- Duplicate release.
- Release after the agreement has reached a terminal state.

### Timeout settlement
Applies the predetermined timeout outcome when the required epoch condition is satisfied.

The exact condition must be explicit.

For example, distinguish:
- Provider fails to accept.
- Provider fails to deliver.
- Buyer fails to review a submitted delivery.

These situations must not share an ambiguous timeout rule.

### Refund
Returns funds only under an explicitly encoded refund condition.

The contract must reject refunds when the agreement does not permit them.

## State machine

A proposed conceptual state machine:

`Created -> Funded -> InProgress -> Delivered -> Released`

Alternative branches:

- `Delivered -> RevisionRequested -> InProgress`
- `Delivered -> TimeoutSettled`
- `Funded -> Refunded`
- `Created -> Cancelled`

The actual contract must define which actors may trigger each transition and the exact epoch conditions.

Terminal states must not transition back into active states.

## Authorization

Use least-privilege access rules.

The contract must distinguish:
- Buyer permissions.
- Provider permissions.
- Public read access.
- Permissionless timeout execution, if selected.
- Any administrative authority.

Avoid hidden administrator powers.

Do not assume `OwnerRule::None` alone makes a component immutable or unupgradeable.

Verify component ownership, template upgrade behavior, and access-rule updater semantics independently.

Tari's authorization documentation distinguishes the access rule from the rule governing who can update it. `UpdateRule::Locked` is relevant when a permission must never be changed later.

Official reference:
https://ootle.tari.com/guides/authorization-and-access/

## Epoch handling

Read consensus epoch information through the supported Tari API.

The official template testing guide documents `Consensus::current_epoch()` and virtual-substate overrides for tests.

Do not use invented helpers such as `current_epoch()` without verifying their source and availability.

Reference:
https://ootle.tari.com/guides/testing-templates/

## Vault handling

The agreement must hold the buyer's payment in a contract-controlled vault until a valid settlement path executes.

The contract must account for:
- Exact asset.
- Exact amount.
- Provider payout.
- Refund payout.
- Any permitted remainder.

Use integer base units or a verified decimal-safe representation.

Never use floating-point arithmetic for token amounts.

## Events

Emit structured events for relevant state transitions.

Candidate events:
- `AgreementCreated`
- `AgreementFunded`
- `DeliverySubmitted`
- `RevisionRequested`
- `AgreementReleased`
- `AgreementTimeoutSettled`
- `AgreementRefunded`
- `AgreementCancelled`

Events should contain stable identifiers and commitments needed by the indexer.

Do not put private buyer inputs, private files, or sensitive personal information in public events.

## Contract tests

Test at minimum:

- Valid agreement creation.
- Invalid agreement terms.
- Correct funding.
- Incorrect amount.
- Incorrect asset.
- Unauthorized funding.
- Duplicate funding.
- Valid delivery.
- Unauthorized delivery.
- Delivery in the wrong state.
- Buyer approval.
- Unauthorized approval.
- Duplicate approval.
- Revision limit.
- Timeout before deadline.
- Timeout after deadline.
- Refund under valid conditions.
- Refund under invalid conditions.
- Duplicate settlement.
- Terminal-state protection.
- Vault balance reconciliation.
- Correct event emission.

## Implementation requirements

The coding agent must:
1. Inspect the current Tari repository.
2. Read the current template examples.
3. Verify crate versions.
4. Verify method signatures.
5. Verify authorization APIs.
6. Verify vault APIs.
7. Verify event APIs.
8. Build the smallest valid contract.
9. Test against the actual Ootle engine.
10. Document any difference between this conceptual specification and the final contract.

Do not treat pseudocode in planning documents as production Rust.
