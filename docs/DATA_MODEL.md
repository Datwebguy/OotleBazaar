# Data Model

## General rules

PostgreSQL is the proposed application database.

Use stable identifiers and explicit relationships.

Store token amounts as integer base units or a decimal-safe representation.

Do not use JavaScript floating-point numbers for financial calculations.

Store timestamps in UTC.

Preserve historical records. Do not overwrite completed job history.

## users

- `id`
- `email` or supported authentication identifier
- `display_name`
- `account_status`
- `created_at`
- `updated_at`

Authentication details must follow the selected authentication provider's security requirements.

## wallets

- `id`
- `user_id`
- `network`
- `wallet_address`
- `wallet_type`
- `is_primary`
- `created_at`

Do not store private keys or seed phrases.

## provider_profiles

- `id`
- `user_id`
- `display_name`
- `description`
- `profile_status`
- `created_at`
- `updated_at`

## services

- `id`
- `provider_id`
- `current_version`
- `status`
- `created_at`
- `updated_at`

This table represents the stable service identity.

## service_spec_versions

- `id`
- `service_id`
- `version`
- `name`
- `description`
- `category`
- `specification_json`
- `canonicalization_version`
- `hash_algorithm`
- `specification_hash`
- `publication_status`
- `created_at`

Published versions must remain immutable.

## jobs

- `id`
- `buyer_id`
- `provider_id`
- `service_id`
- `service_version_id`
- `agreement_hash`
- `amount`
- `asset_id`
- `status`
- `contract_component_address`
- `created_at`
- `updated_at`

## job_agreements

- `id`
- `job_id`
- `agreement_json`
- `canonicalization_version`
- `hash_algorithm`
- `agreement_hash`
- `delivery_deadline`
- `review_deadline`
- `maximum_revisions`
- `created_at`

The stored agreement must match the terms committed to the contract.

## job_deliveries

- `id`
- `job_id`
- `provider_id`
- `delivery_number`
- `description`
- `status`
- `submitted_at`

Do not overwrite previous submissions.

## job_evidence

- `id`
- `delivery_id`
- `evidence_type`
- `storage_reference`
- `content_hash`
- `hash_algorithm`
- `metadata_json`
- `created_at`

Sensitive evidence must use appropriate access controls.

## job_events

- `id`
- `job_id`
- `event_type`
- `actor_id`
- `previous_status`
- `new_status`
- `transaction_id`
- `event_data`
- `created_at`

This table preserves application-level history.

## completion_records

- `id`
- `job_id`
- `service_spec_hash`
- `agreement_hash`
- `evidence_hash`
- `outcome`
- `settlement_transaction_id`
- `contract_component_address`
- `created_at`

Completion records must be reproducible from the underlying job, evidence, and chain data.

## reviews

- `id`
- `job_id`
- `reviewer_id`
- `reviewed_user_id`
- `review_text`
- `created_at`

Reviews must remain separate from contract outcomes.

## chain_transactions

- `id`
- `job_id`
- `transaction_id`
- `transaction_type`
- `network`
- `status`
- `submitted_at`
- `confirmed_at`
- `receipt_data`

## agent_sessions

- `id`
- `owner_user_id`
- `agent_identifier`
- `permission_scope`
- `status`
- `created_at`
- `expires_at`

Do not store wallet signing secrets in agent sessions.

## agent_permissions

- `id`
- `agent_session_id`
- `permission`
- `resource_scope`
- `spending_limit`
- `approval_required`
- `expires_at`

Only implement permissions required by the MVP.

## Indexing requirements

Index:
- Service category.
- Service status.
- Provider ID.
- Service name.
- Job status.
- Buyer ID.
- Provider ID.
- Contract component address.
- Transaction ID.
- Completion record ID.

## Data integrity

Use database constraints for:
- Unique service version per service.
- Unique delivery number per job.
- Unique completion record per settled job.
- Unique chain transaction identifier where applicable.
- Valid foreign keys.
- Valid status values.

Use transactions for multi-table operations that must succeed or fail together.

Chain state and database state are separate systems. Reconciliation must handle delayed, missing, or failed indexer updates.
