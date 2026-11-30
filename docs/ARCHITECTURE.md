# Architecture

## Architecture objective

Build a reliable marketplace with a clear separation between application responsibilities and on-chain payment enforcement.

The MVP should remain simple to operate and maintain.

A modular monolith is the preferred starting architecture.

## Proposed technology direction

### Frontend
- Next.js.
- React.
- TypeScript.
- Tailwind CSS.
- A suitable component system selected during implementation.

The frontend requirements are defined by product behavior, not a prescribed visual design.

### Application backend
- Node.js.
- TypeScript.
- Fastify or an equivalent suitable framework.

### Database
- PostgreSQL.
- Drizzle ORM or an equivalent suitable ORM.

### Smart contracts
- Rust.
- `tari_template_lib`.
- WASM target.
- `tari_template_test_tooling`.

### Tari integration
Inspect the current official Tari TypeScript SDK, Rust client, wallet integration, and indexer interfaces before selecting exact packages.

### Agent integration
- TypeScript.
- MCP SDK if MCP is selected.
- Shared application services.

### File storage
Use an S3-compatible object storage service or another suitable storage provider.

Store file references and cryptographic hashes in application records.

### Background processing
Start with a PostgreSQL-backed job queue or another simple, reliable worker mechanism.

Do not introduce a distributed queue system without a demonstrated need.

## Application modules

### Identity module
Manages users, connected wallets, and account permissions.

### Provider module
Manages provider profiles and public provider information.

### Service module
Manages service publication, versions, validation, discovery, and canonical hashes.

### Job module
Manages job preparation, agreements, state, and history.

### Payment module
Coordinates wallet authorization, contract transactions, and settlement verification.

### Delivery module
Manages delivery submissions, revisions, and evidence references.

### Completion module
Creates completion records and derives factual provider history.

### Agent module
Exposes approved marketplace operations to agents.

### Indexer module
Processes relevant Ootle events and transaction information.

## Integration boundaries

The frontend, REST API, and agent interface must use shared application services.

The contract must independently enforce payment and settlement rules.

The backend must not be the sole authority for whether funds were released.

The indexer must not invent transaction outcomes. It must derive them from verified network data.

## On-chain and off-chain responsibilities

### On-chain

Store or enforce:
- Agreement identity.
- Agreed payment amount and asset.
- Relevant parties or authorization references.
- Payment vault state.
- Agreement state.
- Settlement conditions.
- Delivery commitment, where required.
- State transition events.

### Off-chain

Store:
- Rich service descriptions.
- Detailed input and output schemas.
- User profiles.
- Buyer-provided inputs.
- Large files.
- Delivery content.
- Detailed evidence metadata.
- Reviews.
- Search indexes.
- Agent session information.

Use cryptographic commitments to link important off-chain records to the agreement.

## Tari integration requirements

Before implementation, verify:
- Current SDK package names.
- Supported network configuration.
- Wallet connection and signing flow.
- Transaction submission.
- Transaction receipt handling.
- Component creation.
- Template publication.
- Event retrieval.
- Indexer queries.
- Address formats.
- Asset identifiers.
- Epoch handling.
- Fee estimation.

Do not assume old SDK examples match the current mainnet release.

## Transaction lifecycle

The application must distinguish:
1. Transaction preparation.
2. Wallet authorization.
3. Transaction submission.
4. Network execution.
5. Transaction confirmation.
6. Application indexing.
7. Final application status.

A submitted transaction is not automatically a successful transaction.

## Indexing

The indexer must process relevant agreement events.

It must support:
- Initial synchronization.
- Incremental synchronization.
- Duplicate event handling.
- Retry after temporary failures.
- Transaction reconciliation.
- Rebuilding derived completion records.

## Search

PostgreSQL full-text search is sufficient for the initial service catalogue.

A vector database is not an MVP requirement.

## Observability

Track:
- API failures.
- Transaction submission failures.
- Transaction confirmation delays.
- Indexer failures.
- Contract method failures.
- File storage failures.
- Job state inconsistencies.

Do not log wallet secrets, private keys, seed phrases, or unnecessary private user inputs.

## Deployment environments

Maintain separate configuration for:
- Local development.
- Local Ootle network or supported development environment.
- Esmeralda testnet.
- Mainnet.

Never mix testnet and mainnet contract addresses or asset identifiers.

## Architecture decision record

The implementation must document:
- Selected SDK.
- Selected wallet integration.
- Selected network.
- Contract deployment strategy.
- Indexer source.
- Storage provider.
- Authentication provider.
- Hash algorithm.
- Canonicalization method.

Record why each significant choice was made.
