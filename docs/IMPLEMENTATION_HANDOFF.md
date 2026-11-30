# Ootle Bazaar: Implementation Handoff

You are taking over development of Ootle Bazaar.

Read:
- README.md
- AGENTS.md
- All relevant files in /docs

The product is a service marketplace built around structured service specifications, Ootle-enforced job agreements, delivery evidence, completion records, and factual provider history.

Your first responsibility is to inspect the existing repository.

Do not immediately replace the project or generate a new architecture without examining what already exists.

## What you are building

A provider publishes a structured service.

A buyer or authorized agent discovers that service and reads its complete specification.

The buyer provides the required inputs and confirms an agreement referencing an exact service version.

The buyer funds the agreement through Tari Ootle.

The provider delivers the agreed output and evidence.

The buyer reviews the delivery against the acceptance criteria.

The contract settles according to the agreement.

A completion record connects the service specification, agreement, evidence, and final outcome.

Provider history derives from these records.

## Product requirements

The marketplace must support:
- Human buyers.
- Service providers.
- Authorized software agents.
- Structured service listings.
- Immutable service versions.
- Fixed-price job agreements.
- Ootle payment enforcement.
- Delivery submissions.
- Evidence references and hashes.
- Buyer approval.
- Defined timeout behavior.
- Defined refund behavior.
- Completion records.
- Factual provider history.
- Documented API operations.

## Important constraints

Do not build a generic escrow application.

Do not build a generic agent directory.

Do not add bidding, subscriptions, social networking, complex arbitration, or multi-milestone workflows to the MVP.

Do not expose wallet secrets to agents.

Do not claim a simulated transaction is a live transaction.

Do not claim a hash proves work quality.

Do not prescribe or constrain the frontend's visual design. Make your own design decisions while satisfying the product requirements and user journeys.

## Technical expectations

Inspect the current Tari tooling and verify all APIs against official documentation and working examples.

The proposed architecture uses:
- Next.js and TypeScript.
- A TypeScript backend.
- PostgreSQL.
- Rust Tari templates.
- Tari wallet integration.
- Ootle event indexing.
- A REST API.
- A thin agent interface.

These are proposed technical choices, not permission to ignore repository constraints or current Tari compatibility.

## First deliverable

Before implementation, report:

1. Repository structure.
2. Existing functionality.
3. Existing Tari integration.
4. Current dependency versions.
5. Contract implementation status.
6. Existing tests.
7. Missing functionality.
8. Technical risks.
9. Recommended implementation sequence.

Then proceed with the smallest complete vertical slice.

## MVP completion

The first complete vertical slice must demonstrate:

Provider publishes service.
Buyer discovers service.
Buyer prepares agreement.
Buyer funds agreement.
Provider submits delivery.
Buyer approves delivery.
Contract releases payment.
Application verifies settlement.
Completion record is available.

The implementation must also demonstrate the defined timeout and refund paths through contract tests.

## Final requirement

Build a working product, not a collection of screens or a simulated marketplace presented as live.

Keep the product simple, complete, testable, and honest about its limitations.
