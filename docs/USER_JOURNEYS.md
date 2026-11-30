# User Journeys

## Journey A: Provider publishes a service

1. Provider creates or accesses an account.
2. Provider connects a supported Tari wallet.
3. Provider opens the service publishing flow.
4. Provider enters service information.
5. Provider defines required buyer inputs.
6. Provider defines expected outputs.
7. Provider sets price and delivery timeframe.
8. Provider defines acceptance criteria.
9. Provider defines evidence requirements.
10. Provider reviews the complete specification.
11. Provider publishes the service.
12. The application stores the service version and its canonical hash.
13. The service becomes available for discovery.

Expected result:
A buyer or agent retrieves a complete, structured service specification.

## Journey B: Buyer hires a provider

1. Buyer searches for a service.
2. Buyer opens a service.
3. Buyer reviews the provider and service details.
4. Buyer supplies the required inputs.
5. The application validates the inputs.
6. The application prepares the job terms.
7. Buyer reviews the exact service version, price, deadline, review period, and acceptance criteria.
8. Buyer confirms the agreement.
9. Buyer authorizes funding through the supported Tari wallet flow.
10. The application verifies the transaction.
11. The job becomes funded.

Expected result:
A funded agreement exists with a fixed reference to the service version and agreed terms.

## Journey C: Provider completes a job

1. Provider retrieves funded jobs.
2. Provider opens a job.
3. Provider reviews the agreed requirements.
4. Provider completes the service.
5. Provider submits the output and evidence.
6. The application records the delivery.
7. Buyer receives a delivery notification or sees the updated job status.
8. The job enters the review period.

Expected result:
The delivery is linked to the exact agreement and is available for buyer review.

## Journey D: Buyer approves a delivery

1. Buyer opens the delivery.
2. Buyer reviews the output.
3. Buyer checks the acceptance criteria.
4. Buyer approves the delivery.
5. Buyer authorizes the settlement transaction.
6. The application verifies successful execution.
7. The agreement enters its released state.
8. A completion record is created or indexed.

Expected result:
The provider receives payment under the agreement, and the job has an approved completion outcome.

## Journey E: Buyer requests a revision

1. Buyer reviews the delivery.
2. Buyer identifies unmet criteria.
3. Buyer requests a revision.
4. The application checks whether revisions remain.
5. The job returns to the permitted delivery state.
6. Provider submits a revised delivery.
7. Buyer reviews the new submission.

Expected result:
The job history preserves the original delivery and the revision.

## Journey F: Review period expires

1. Provider submits a delivery.
2. The review period begins according to the agreement.
3. The buyer does not approve or take another permitted action before expiry.
4. The timeout condition becomes eligible.
5. An authorized party invokes the timeout method, if required by the contract design.
6. The contract applies the predetermined timeout outcome.
7. The application verifies settlement.
8. The completion record identifies the outcome as timeout-based.

Expected result:
The timeout outcome is distinguishable from buyer approval.

## Journey G: Refund

A refund must follow an explicit contract condition.

Possible conditions include:
- The agreement permits cancellation before provider acceptance.
- The provider fails to accept within the agreed acceptance period.
- The contract defines a valid refund path after a deadline.
- Another explicitly encoded condition is met.

The application must never promise a refund where the contract does not enforce one.

Expected result:
The refund is recorded with its reason, transaction reference, and final job state.

## Journey H: Agent discovers and requests a service

1. An authorized agent searches the service catalogue.
2. The agent retrieves structured service details.
3. The agent reads the input and output schemas.
4. The agent checks price, deadline, and acceptance criteria.
5. The agent validates the buyer's inputs.
6. The agent presents the proposed job to its owner or follows a pre-approved policy.
7. The agent requests job creation.
8. Funding requires the configured authorization.
9. The agent retrieves job status.
10. The agent retrieves the delivery and completion record.

Expected result:
The agent interacts with the same service rules as a human buyer without receiving unrestricted wallet authority.

## Journey I: Buyer checks provider history

1. Buyer opens a provider profile.
2. Application retrieves completion records.
3. Application derives factual statistics.
4. Buyer inspects the underlying records where available.

Expected result:
The buyer sees factual transaction history, not an unexplained reputation score.
