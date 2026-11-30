# Completion Records

## Purpose

A completion record connects the service specification, job agreement, delivery evidence, settlement, and final outcome.

It gives buyers, providers, and authorized agents a consistent record of what happened.

## Required fields

- `completion_record_id`
- `job_id`
- `buyer_id`
- `provider_id`
- `service_id`
- `service_version`
- `service_spec_hash`
- `agreement_hash`
- `delivery_id`
- `evidence_hash`
- `outcome`
- `settlement_transaction_id`
- `contract_component_address`
- `created_at`
- `completed_at`

## Supported outcomes

### approved
The buyer approved the delivery and the contract released payment.

### approved_after_revision
The buyer approved a delivery after one or more permitted revisions.

### timeout_settled
The contract applied the agreed timeout outcome.

This outcome does not mean the buyer approved the work.

### refunded
The contract returned the funds under an allowed refund condition.

### cancelled
The agreement ended through a valid cancellation path.

## Evidence

Evidence may include:
- File references.
- Content hashes.
- Delivery descriptions.
- Validation reports.
- Timestamps.
- External references.

The application must preserve evidence integrity.

A hash proves that a piece of data matches a commitment. It does not prove that the data is truthful, complete, original, or high quality.

## Record integrity

The record must link to:
- The exact service version.
- The exact agreement.
- The delivery submission.
- The settlement result.

Where appropriate, anchor hashes or identifiers on-chain.

Keep large files and sensitive information off-chain.

## Provider history

Provider history must derive from completion records.

Initial counters:
- Total funded jobs.
- Approved jobs.
- Approved after revision.
- Timeout-settled jobs.
- Refunded jobs.
- Cancelled jobs.
- First-submission approvals.

Do not count refunded or cancelled jobs as completed work.

Do not count timeout settlement as buyer approval.

## Reviews

Reviews are optional user opinions.

Keep reviews separate from on-chain transaction facts.

A review must not alter:
- Settlement outcome.
- Delivery evidence hash.
- Service specification hash.
- Agreement hash.

The MVP does not require a complex rating algorithm.

## Verification

A completion record should provide enough references for an independent verifier to:
1. Retrieve the service specification version.
2. Recalculate its canonical hash.
3. Compare the hash with the agreement.
4. Retrieve the agreement state.
5. Retrieve delivery evidence.
6. Recalculate the evidence hash.
7. Inspect the settlement transaction.
8. Confirm the recorded outcome.

If an external indexer is unavailable, the application must distinguish unavailable verification from failed verification.
