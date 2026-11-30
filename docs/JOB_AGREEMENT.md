# Job Agreement

## Purpose

A job agreement binds a buyer and provider to a specific service specification and a set of transaction terms.

The agreement is the source of truth for the job's scope, payment, deadlines, review conditions, and permitted outcomes.

## Required agreement data

- `job_id`
- `buyer_id`
- `provider_id`
- `service_id`
- `service_version`
- `service_spec_hash`
- `agreement_hash`
- `amount`
- `asset_id`
- `created_at`
- `funded_at`
- `delivery_deadline`
- `review_deadline`
- `maximum_revisions`
- `acceptance_criteria`
- `evidence_requirements`
- `contract_component_address`
- `funding_transaction_id`
- `settlement_transaction_id`
- `status`

## Agreement creation

Before funding, the application must establish the exact agreement terms.

The buyer must confirm:
- Provider.
- Service.
- Service version.
- Service specification hash.
- Required inputs.
- Expected outputs.
- Price and asset.
- Delivery deadline.
- Review period.
- Acceptance criteria.
- Revision policy.
- Timeout outcome.
- Refund conditions.

The agreement must not rely on a mutable service listing.

## Agreement commitment

The application must create a deterministic agreement representation.

The agreement hash must commit to the agreed terms.

The contract must store or emit enough information to identify the agreement commitment and connect it to the job.

The detailed agreement may remain off-chain if its integrity is anchored through a cryptographic commitment.

## Job states

The application should represent these states:

- `draft`
- `awaiting_funding`
- `funding_pending`
- `funded`
- `accepted_by_provider`, if provider acceptance is part of the selected workflow
- `in_progress`
- `delivered`
- `revision_requested`
- `released`
- `timeout_settled`
- `refunded`
- `cancelled`
- `expired`

The final state machine must match the actual contract.

Do not create application states with no corresponding business meaning.

## State definitions

### Draft
The buyer is preparing the job. No contract funding exists.

### Awaiting funding
The agreement has been prepared and is awaiting payment.

### Funding pending
A transaction has been submitted but is not yet verified as successful.

### Funded
The agreement's required payment has been secured by the contract.

### In progress
The provider is working under the funded agreement.

### Delivered
The provider has submitted delivery evidence.

### Revision requested
The buyer has requested a permitted revision.

### Released
The contract has released funds under buyer approval.

### Timeout settled
The contract has applied the agreed timeout outcome.

### Refunded
The contract has returned funds under a permitted refund condition.

### Cancelled
The agreement was cancelled under a valid cancellation condition.

## State integrity

The backend must not independently mark a job as funded, released, or refunded without verifying the corresponding contract state or transaction receipt.

Every state transition must be recorded with:
- Previous state.
- New state.
- Actor or triggering condition.
- Timestamp.
- Transaction reference, where applicable.
- Relevant evidence reference.

## Important distinction

Buyer approval and timeout settlement are different outcomes.

Provider history, completion records, and user-facing status must preserve this distinction.
