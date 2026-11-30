# API Specification

## Purpose

The API provides a consistent interface for the frontend, external clients, and agent integration.

The API must call shared application services. It must not implement separate business rules for different clients.

## General conventions

- JSON request and response bodies.
- Stable resource identifiers.
- Explicit status values.
- Consistent error structure.
- Input validation.
- Authentication for private operations.
- Authorization checks for every protected operation.
- Pagination for collection endpoints.
- UTC timestamps.
- Decimal-safe token amount representation.

## Error format

```json
{
  "error": {
    "code": "INVALID_INPUT",
    "message": "The submitted input is invalid.",
    "details": []
  }
}
```

Do not expose stack traces, secrets, internal credentials, or sensitive infrastructure details.

## Service endpoints

### Search services

`GET /api/services`

Supported query parameters:
- `q`
- `category`
- `provider_id`
- `status`
- `page`
- `limit`

Response includes:
- Service identifier.
- Provider identifier.
- Name.
- Short description.
- Category.
- Current version.
- Price.
- Asset.
- Publication status.

### Get service

`GET /api/services/:serviceId`

Returns the service's current published version and public provider information.

### Get service version

`GET /api/services/:serviceId/versions/:version`

Returns the complete immutable specification.

### Create service

`POST /api/services`

Authenticated provider operation.

Validates and creates the initial service identity and specification version.

### Publish service version

`POST /api/services/:serviceId/versions`

Creates a new immutable version.

### Get provider profile

`GET /api/providers/:providerId`

Returns public profile information and factual provider history.

## Job endpoints

### Prepare job

`POST /api/jobs/prepare`

Request includes:
- Service ID.
- Service version.
- Buyer inputs.

Response includes:
- Validated inputs.
- Price.
- Asset.
- Agreement terms.
- Agreement hash.
- Required funding details.

This operation does not itself claim that funds have been transferred.

### Create job

`POST /api/jobs`

Creates the application job and the corresponding agreement workflow.

The exact transaction boundary must be documented by the implementation.

### Get job

`GET /api/jobs/:jobId`

Returns:
- Job details.
- Service version reference.
- Agreement terms.
- Current status.
- Funding status.
- Delivery status.
- Settlement status.
- Relevant transaction references.

### List jobs

`GET /api/jobs`

Supports filters:
- Buyer.
- Provider.
- Status.
- Date range.
- Pagination.

### Submit delivery

`POST /api/jobs/:jobId/deliveries`

Provider-only operation.

Request includes:
- Description.
- Output references.
- Evidence references.
- Evidence hashes.

### Get deliveries

`GET /api/jobs/:jobId/deliveries`

Returns the delivery history.

### Request revision

`POST /api/jobs/:jobId/revisions`

Buyer-only operation where revisions are permitted.

Request includes:
- Revision explanation.
- Criteria not met.
- Requested changes.

### Approve delivery

`POST /api/jobs/:jobId/approve`

Buyer-authorized operation.

Must initiate the supported contract settlement flow.

### Request refund

`POST /api/jobs/:jobId/refund`

Only available when the agreement permits a refund.

The API must verify the contract conditions before presenting a successful result.

### Get completion record

`GET /api/completions/:completionRecordId`

Returns the completion record and its verification references.

### Get provider history

`GET /api/providers/:providerId/history`

Returns factual statistics and relevant completion record references.

### Live-network wallet operations (implemented)

On a live network (for example Esmeralda) the app never signs or submits for anyone.

`POST /api/jobs/{job_id}/wallet-request` with `{ "action": "fund" | "submit_delivery" | "request_revision" | "approve" | "claim_review_timeout" | "claim_refund" }` returns `{ network, action, instructions, max_fee, expected_event, commitment? }`. `submit_delivery` also takes `description` and `outputs` (the uploaded files); `request_revision` takes `reason` and `unmet_criteria`. The server computes the delivery or reason hash itself and puts it in the instructions. `instructions` is the list the party's wallet signs. The caller must be the right party and the job must be in a state that allows the action.

`POST /api/jobs/{job_id}/transactions` with `{ "action", "transaction_id", "component_address"? }` records the outcome. The service asks the network's indexer whether the transaction committed and emitted the expected event for this job's exact agreement hash; only then does the job change state. `component_address` is required for `fund`. For `submit_delivery` and `request_revision` send the same body again; the server recomputes the hash from your files and requires the chain's event to carry exactly that hash, so a delivery the chain recorded differently is refused. A transaction id can be recorded once. Errors: `TRANSACTION_NOT_VERIFIED`, `DUPLICATE_TRANSACTION`, `INVALID_STATE`, `NETWORK_UNAVAILABLE`.

Agent keys need `jobs:approve` (or `jobs:revise` for revision requests). Delivering and claiming payment after the review window are browser-only.

## Transaction handling

For transaction-initiating endpoints:
1. Validate the requested operation.
2. Verify caller authorization.
3. Prepare the transaction.
4. Obtain the required wallet authorization.
5. Submit through the supported Tari flow.
6. Track transaction status.
7. Verify the result.
8. Update application state.
9. Return the verified status.

Do not return a successful settlement response merely because a transaction was submitted.

## Idempotency

Use idempotency protection for operations such as:
- Job creation.
- Funding requests.
- Delivery submission.
- Approval.
- Refund.

A repeated request must not create duplicate agreements or settlements.

## API documentation

Publish an OpenAPI specification.

Document:
- Request schemas.
- Response schemas.
- Authentication.
- Authorization.
- Error codes.
- Rate limits.
- Pagination.
- Idempotency.
- Transaction status behavior.
