# Instructions for Coding Agents

## Project

You are working on Ootle Bazaar, a service marketplace built on Tari Ootle.

Read README.md and the documentation in /docs before making significant changes.

The product requirements and business rules in those documents are the source of truth.

## Your responsibility

Build a working product that satisfies the documented requirements.

You have freedom to make frontend design and implementation decisions.

Do not interpret the absence of prescribed UI layouts as permission to omit product functionality.

The frontend must communicate the required information and support the documented user journeys.

## First task: inspect the repository

Before changing files:

1. Inspect the complete repository structure.
2. Read the existing README.
3. Identify the framework and dependencies.
4. Identify existing application features.
5. Inspect Tari contract code.
6. Inspect Tari SDK usage.
7. Inspect existing tests.
8. Identify incomplete or broken functionality.
9. Check the current Rust and Node versions.
10. Check the current Tari Template Library version.
11. Compare existing code with official Tari examples.
12. Report what exists and what remains.

Do not replace working code without understanding it.

## Tari implementation

Use current official Tari documentation and repository examples.

Verify:
- Package versions.
- Rust APIs.
- TypeScript SDK APIs.
- Wallet integration.
- Transaction submission.
- Transaction receipts.
- Contract access rules.
- Resource access rules.
- Vault operations.
- Events.
- Consensus epoch access.
- Contract testing tools.

Do not invent methods or assume an old example still works.

The official Tari documentation is available at:

https://ootle.tari.com/

The official repository is:

https://github.com/tari-project/tari-ootle

## Product requirements

Preserve the product's core:

1. Structured service specifications.
2. Immutable service versions.
3. Job agreements referencing exact service versions.
4. Ootle-enforced payment conditions.
5. Delivery evidence.
6. Explicit settlement outcomes.
7. Completion records.
8. Factual provider history.
9. Human and agent access to the same service information.

Do not turn the product into a generic freelance marketplace or generic escrow application.

## Scope control

Do not add the following to the MVP without an explicit product decision:

- Bidding.
- Social networking.
- Complex arbitration.
- Reputation tokens.
- Subscriptions.
- Multi-milestone workflows.
- Complex agent identity infrastructure.
- Unrestricted autonomous spending.
- Unnecessary microservices.
- Unnecessary vector databases.

## Frontend freedom

You are responsible for translating the product requirements into a complete frontend experience.

Choose an appropriate visual direction, information architecture, components, interactions, and responsive behavior.

Do not expect the documentation to prescribe every screen or visual detail.

Do ensure the interface supports all required user journeys and exposes the information users need to make informed decisions.

## Contract integrity

The contract must independently enforce payment conditions.

The backend must not be able to mark funds as released without verified transaction evidence.

Test every state transition.

Test unauthorized operations.

Test duplicate operations.

Test invalid amounts and assets.

Test deadline boundaries.

Test vault reconciliation.

## Financial integrity

Never use floating-point arithmetic for token amounts.

Use integer base units or a decimal-safe representation.

Validate asset identifiers.

Validate payment amounts.

Prevent duplicate funding and settlement.

## Data integrity

Published service versions must remain immutable.

Existing jobs must preserve their original service version.

Agreement hashes must be deterministic.

Evidence hashes must be reproducible.

Completion records must match the actual agreement and settlement outcome.

## Agent permissions

Agents must use the same business rules as human users.

Keep read permissions separate from transaction permissions.

Do not expose private keys or seed phrases.

Require owner authorization for transactions unless an explicit, limited policy grants permission.

## Security

Treat user input, service descriptions, uploaded files, and agent-provided content as untrusted.

Validate inputs.

Protect private data.

Enforce authorization server-side.

Never claim that a hash proves the truth or quality of submitted work.

Never claim complete privacy without evidence.

## Testing

Write tests as features are implemented.

Do not postpone all testing until the end.

Use actual Ootle engine tests for contract behavior.

Use integration tests for application and network interactions.

Clearly distinguish mocked, simulated, local-network, testnet, and mainnet behavior.

## Git and authorship

Keep Git author and committer information accurate.

AI assistants are development tools, not human authors or co-authors.

Do not add an AI assistant to:
- Git author metadata.
- Git committer metadata.
- Co-authored-by trailers.
- Human contributor lists.
- Human authorship credits.

Do not falsify Git history.

Follow official contest disclosure requirements accurately.

## Documentation

Update documentation when implementation decisions change.

Document:
- Dependencies.
- Environment variables.
- Local setup.
- Contract deployment.
- Network configuration.
- Wallet integration.
- API operations.
- Agent tools.
- Testing commands.
- Deployment.
- Known limitations.

Never document an unimplemented feature as complete.

## Implementation sequence

Use this order as a suggested development sequence, adjusting where repository findings require it:

1. Repository inspection.
2. Tari tooling verification.
3. Service specification validation.
4. Database and application foundations.
5. Service publication and discovery.
6. Agreement preparation.
7. Contract implementation and tests.
8. Wallet and payment integration.
9. Delivery and evidence.
10. Buyer review and settlement.
11. Completion records.
12. Provider history.
13. Agent interface.
14. End-to-end testing.
15. Deployment and demo verification.

## Completion reporting

At the end of each meaningful milestone, report:

- What was implemented.
- Files changed.
- Tests executed.
- Test results.
- Tari APIs verified.
- Features still incomplete.
- Known limitations.
- Next implementation milestone.

Never report success without evidence.
Read the entire documentation pack before implementation.

Inspect the existing repository and current Tari tooling first.

Treat the product requirements, business rules, contract requirements, security requirements, and acceptance criteria as authoritative.

You have freedom over frontend design and implementation. Do not wait for prescribed layouts or component specifications.

Report your repository findings and verified Tari APIs first. Then begin implementation with a complete vertical slice.

Do not claim deployment, transaction execution, or feature completion without evidence.
