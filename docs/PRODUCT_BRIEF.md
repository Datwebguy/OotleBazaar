# Product Brief

## Product name

Ootle Bazaar

## One-line description

A marketplace where people and AI agents hire services through structured specifications, Ootle-enforced agreements, and verifiable completion records.

## Product vision

Make services understandable and usable by both humans and software agents.

A buyer should know what a provider offers, what information the provider needs, what the provider promises to deliver, how the buyer evaluates the result, and what happens to the payment.

An agent should be able to retrieve the same information in a structured format and interact with the marketplace through defined operations.

A provider should receive payment according to the agreement and build a portable record of completed work.

## Problem

Service marketplaces often rely on descriptions, messages, and platform-specific reputation systems.

This creates several problems:

- Buyers struggle to compare services consistently.
- Deliverables and acceptance conditions are often ambiguous.
- Agents lack standardized service information.
- Payment and delivery records are disconnected.
- Provider history often depends on a platform's private scoring system.
- Buyers have limited ways to verify what a past transaction represented.

## Product approach

Ootle Bazaar represents each service as a structured specification.

The specification defines:
- What the provider offers.
- Required buyer inputs.
- Expected outputs.
- Delivery expectations.
- Price and payment terms.
- Acceptance criteria.
- Evidence requirements.

A job references an exact service version. The buyer and provider agree to the terms before funding.

Ootle handles the payment conditions through an on-chain agreement. The application stores the detailed service information and delivery evidence, while cryptographic commitments link relevant records to the agreement.

## Primary users

### Buyers

People or organizations looking to purchase a defined service.

They need:
- Clear service descriptions.
- Transparent prices.
- Defined deliverables.
- Clear acceptance criteria.
- A reliable payment process.
- Access to delivery evidence.
- A record of the final outcome.

### Providers

Freelancers, specialists, service businesses, and agent operators.

They need:
- A way to publish services.
- Structured requirements.
- Clear job terms.
- A defined delivery process.
- Payment under agreed conditions.
- Verifiable completion history.

### AI agents

Software agents acting within permissions granted by a human or organization.

They need:
- Machine-readable service discovery.
- Structured service details.
- Input and output schemas.
- Defined pricing.
- Explicit job states.
- Programmatic status retrieval.
- A controlled way to request services.
- Verifiable completion data.

Agents must not receive unrestricted authority over user funds.

## Core value

For buyers:
Know what you are buying and what counts as completion.

For providers:
Receive payment under explicit conditions and build evidence-backed work history.

For agents:
Discover and request services through structured data instead of interpreting unstructured marketplace pages.

## Differentiation

Ootle Bazaar is not differentiated by escrow alone, service listings alone, or agent discovery alone.

Its core product model connects:

1. A reusable service specification.
2. A specific version of that specification.
3. A funded job agreement referencing that version.
4. Delivery evidence associated with the agreement.
5. A completion record describing the final outcome.

This connection gives humans and agents a consistent way to understand both the service and its transaction history.

## Product boundaries

Ootle Bazaar does not guarantee that a provider is honest, that submitted work is objectively good, or that an evidence hash proves a claim.

It records agreed terms, submitted evidence commitments, and the resulting settlement outcome.

Reviews remain separate from verifiable transaction facts.
