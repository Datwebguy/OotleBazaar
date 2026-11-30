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
- `docs/RESEARCH.md`
- `docs/CONTEST_SUBMISSION.md`
- `docs/OPEN_DECISIONS.md`
- `AGENTS.md`

## Important implementation rule

The documents define the product's required behavior. They do not prescribe the frontend's visual design, component library, page layout, styling system, or interaction design.

The frontend implementation should satisfy the product requirements while allowing the coding agent to make appropriate design decisions.

## Project status

This repository is the implementation source of truth.

Do not claim a feature is complete, tested, deployed, or connected to the Tari network until evidence exists in the repository or from a verified network transaction.
