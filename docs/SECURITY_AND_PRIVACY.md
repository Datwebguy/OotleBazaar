# Security and Privacy

## Security objectives

Protect user accounts, wallet authorization, funds, service data, delivery evidence, and transaction integrity.

The application must never imply that blockchain execution guarantees service quality.

## Wallet security

- Never request seed phrases.
- Never store private keys.
- Never expose signing secrets to agents.
- Use supported wallet authorization flows.
- Show transaction details before signing.
- Separate read-only operations from transaction operations.
- Enforce owner authorization for spending.
- Do not allow an agent to expand its own permissions.

## Contract security

The contract must:
- Enforce authorization.
- Validate assets and amounts.
- Prevent duplicate settlement.
- Protect terminal states.
- Validate deadlines.
- Prevent unauthorized withdrawals.
- Keep vault balances consistent.
- Reject invalid state transitions.
- Apply explicit refund conditions.

Use locked access-rule update permissions where permanent restrictions are required.

Verify the distinction between:
- Component ownership.
- Component method access.
- Resource access.
- Resource access-rule update permissions.
- Template upgrade behavior.

Do not assume one ownership setting establishes every security property.

## Application security

- Validate all inputs on the server.
- Enforce authorization on every protected endpoint.
- Use secure authentication sessions.
- Apply rate limits.
- Protect against cross-site scripting.
- Protect against cross-site request forgery where relevant.
- Use secure file upload validation.
- Restrict file size and type.
- Scan uploads where appropriate.
- Protect against path traversal.
- Keep secrets in environment or managed secret storage.
- Avoid leaking internal errors.

## Evidence security

Evidence files must have controlled access.

The application should store:
- File reference.
- Content hash.
- Hash algorithm.
- Upload timestamp.
- Associated job and delivery.

A content hash verifies integrity against a known commitment. It does not prove authorship, truth, completeness, or quality.

## Privacy

Tari supports different asset and transaction privacy models.

Do not assume every transaction, event, address, amount, or metadata field is private.

Public contract state, events, timing, indexer data, and off-chain metadata may reveal information.

Do not publish:
- Buyer-provided confidential inputs.
- Private documents.
- Personal information.
- Private delivery content.
- Wallet secrets.

Store sensitive data off-chain with suitable access controls.

## Agent security

Treat agent inputs and retrieved service descriptions as untrusted data.

An agent must not:
- Override its owner's permissions.
- Bypass spending limits.
- Reveal private user data.
- Approve its own unauthorized transactions.
- Change agreed job terms.
- Submit fabricated transaction confirmations.

## Threat scenarios

Test at least:
- Unauthorized buyer approval.
- Unauthorized provider delivery.
- Duplicate funding.
- Duplicate settlement.
- Wrong payment asset.
- Incorrect amount.
- Expired agreement.
- Invalid timeout.
- Malicious file upload.
- Tampered service specification.
- Tampered evidence.
- Prompt injection through service descriptions.
- Agent permission escalation.
- Stale indexer data.
- Database and chain state disagreement.

## Trust limitations

Ootle Bazaar does not guarantee:
- Honest providers.
- Honest buyers.
- Objective work quality.
- Correctness of external files.
- Truthfulness of delivery descriptions.
- Availability of external storage.
- Complete transaction privacy.
- Automatic recovery from every network failure.

The product must communicate these limits accurately.
