# Product Requirements

## 1. Accounts and identity

The application must support buyer and provider accounts.

A user may act as both a buyer and a provider.

Each account should have:
- A stable application identifier.
- Display name.
- Public profile information.
- Connected Tari account or wallet reference.
- Account creation timestamp.
- Account status.

Wallet connection and transaction signing must follow the current supported Tari wallet flow.

The application must never request or store wallet seed phrases or private keys.

## 2. Provider profiles

A provider profile must include:
- Provider identifier.
- Display name.
- Description.
- Services published.
- Wallet or payment destination reference.
- Service history.
- Factual completion statistics.

Provider statistics must derive from recorded jobs.

Do not present raw transaction counts as a quality score.

## 3. Service publishing

Providers must be able to publish a service with a structured specification.

A service must have:
- Unique service identifier.
- Provider identifier.
- Name.
- Description.
- Category.
- Price.
- Currency or asset identifier.
- Required inputs.
- Expected outputs.
- Delivery timeframe.
- Acceptance criteria.
- Evidence requirements.
- Revision policy.
- Publication status.
- Version number.
- Creation and update timestamps.

Every published version must remain identifiable.

Editing a service must create a new version. Existing jobs must continue referencing the version agreed upon when the job was created.

## 4. Service discovery

Users must be able to:
- Browse published services.
- Search by service name and description.
- Filter by relevant categories.
- View provider profiles.
- View service prices.
- Inspect required inputs.
- Inspect expected outputs.
- Inspect delivery terms.
- Inspect acceptance criteria.
- Identify whether a service is active.

Search results must not imply quality or trustworthiness without supporting evidence.

## 5. Job creation

A buyer selects a service and supplies the required inputs.

The application validates the inputs against the service specification.

The buyer must see the exact service version and job terms before confirming the agreement.

A job must preserve:
- Service ID.
- Service version.
- Service specification hash.
- Buyer.
- Provider.
- Agreed price.
- Delivery deadline.
- Review period.
- Acceptance criteria.
- Evidence requirements.

The job must not silently inherit later changes to the service listing.

## 6. Funding

The buyer funds the agreement through the supported Tari transaction flow.

The application must display:
- Amount.
- Asset.
- Provider.
- Agreement reference.
- Funding status.
- Relevant transaction reference.

The job must not enter its funded state until the application verifies successful on-chain execution.

A pending transaction must remain distinguishable from a confirmed transaction.

## 7. Provider delivery

The provider must be able to submit a delivery for a funded job.

A delivery includes:
- Delivery description.
- Output references.
- Evidence references.
- Evidence hashes.
- Submission timestamp.

The application must associate every delivery with its job.

The provider must not change a previously submitted delivery record silently. A revision must create a new delivery version or submission event.

## 8. Buyer review

The buyer must be able to:
- Inspect the submitted delivery.
- Compare the delivery against the agreed acceptance criteria.
- Approve the delivery.
- Request a revision where the agreement permits revisions.
- Reject the delivery where the agreement permits rejection.

The application must enforce the revision limit and review period agreed at job creation.

The application must not describe a revision request as a refund or settlement.

## 9. Settlement

Settlement follows the on-chain agreement rules.

Supported outcomes must distinguish:
- Buyer-approved release.
- Timeout-based settlement.
- Refund.
- Cancellation before funding, where supported.

The application must show the actual outcome and transaction reference.

A timeout settlement must never be labelled as buyer approval.

## 10. Completion records

A completed or refunded job must produce a completion record.

The record must reference:
- Job agreement.
- Service specification version.
- Service specification hash.
- Delivery evidence commitment.
- Final outcome.
- Settlement transaction.
- Relevant timestamps.

The application must make the record retrievable by job and provider.

## 11. Provider history

Provider history must use factual records.

Initial statistics:
- Total funded jobs.
- Completed jobs.
- Buyer-approved jobs.
- Jobs approved after revision.
- Timeout-settled jobs.
- Refunded jobs.
- Cancelled jobs.
- First-submission approvals.

Do not combine timeout settlement with buyer approval.

Do not label these statistics as a quality score.

## 12. Agent access

The same service and job information available to humans must be available through documented machine-readable interfaces.

Authorized agents must be able to:
- Search services.
- Retrieve service specifications.
- Validate required inputs.
- Request a quote or job.
- Retrieve job status.
- Retrieve delivery information.
- Retrieve completion records.
- Retrieve factual provider history.

Creating or funding jobs must require the permissions and transaction authorization defined by the user.

## 13. Application integrity

The application must:
- Validate user input.
- Validate service specification versions.
- Verify transaction outcomes.
- Preserve job history.
- Prevent duplicate settlement actions.
- Handle network and indexer delays.
- Distinguish application records from on-chain facts.
- Display incomplete or unavailable data honestly.
