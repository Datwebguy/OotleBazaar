# Agent Interface

## Purpose

Ootle Bazaar supports software agents that discover and request services on behalf of users.

Agents use the same service specifications, job agreements, and completion records as human users.

The interface must expose structured data and predictable operations.

## Design principles

- Agents receive structured service information.
- Agents must follow service input schemas.
- Agents must understand price and delivery terms before requesting a job.
- Agents must not bypass agreement rules.
- Agents must not receive unrestricted wallet authority.
- Sensitive user information must not be exposed without permission.
- Transaction authorization remains controlled by the user or an explicitly configured policy.

## Initial operations

### `search_services`

Searches published services.

Inputs:
- Query.
- Category.
- Optional price constraints.
- Pagination.

Returns:
- Service identifiers.
- Provider identifiers.
- Service names.
- Descriptions.
- Prices.
- Current versions.
- Availability status.

### `get_service_details`

Retrieves a complete service specification.

Input:
- Service ID.
- Optional version.

Returns:
- Full service specification.
- Input schema.
- Output schema.
- Price.
- Delivery terms.
- Acceptance criteria.
- Revision policy.
- Specification hash.

### `validate_service_inputs`

Validates proposed inputs against a service specification.

Returns:
- Valid or invalid result.
- Missing fields.
- Invalid fields.
- Validation messages.

### `prepare_job`

Prepares an agreement for a selected service.

Returns:
- Provider.
- Service version.
- Validated inputs.
- Price.
- Asset.
- Delivery deadline.
- Review period.
- Acceptance criteria.
- Agreement hash.
- Required next action.

Preparing a job must not imply funding.

### `create_job`

Creates the job after authorization.

The operation must enforce the user's permissions and the application's normal agreement rules.

### `get_job_status`

Retrieves:
- Job state.
- Funding state.
- Delivery state.
- Deadline information.
- Transaction references.

### `get_job_delivery`

Retrieves delivery descriptions and permitted evidence references.

### `approve_delivery`

Requests buyer approval and initiates the required authorization flow.

An agent must not approve work unless its owner has granted the relevant authority.

### `get_completion_record`

Retrieves the final completion record.

### `get_provider_history`

Retrieves factual provider history.

## Agent permissions

The application must distinguish read permissions from transaction permissions.

Read permissions may include:
- Search services.
- Read service details.
- Read public provider profiles.
- Read permitted job status.
- Read permitted completion records.

Transaction permissions may include:
- Prepare a job.
- Create a job.
- Request a revision.
- Approve a delivery.
- Initiate a refund.

Transaction permissions must be granted explicitly.

## Spending authorization

An agent must not access wallet seed phrases or private keys.

An agent must not independently increase its own spending limits.

A funding request must be checked against:
- Owner authorization.
- Approved spending policy.
- Per-transaction limit.
- Total spending limit, if configured.
- Approved recipient or provider policy, if configured.
- Expiry of authorization.

The MVP should prefer owner-confirmed transactions.

## MCP

A thin MCP server is sufficient for the initial agent interface if the implementation uses MCP.

Expose the operations above as documented tools.

The MCP server must call the same application services as the REST API.

Do not duplicate marketplace or settlement logic inside the MCP layer.

## Agent errors

Return structured errors for:
- Service not found.
- Service inactive.
- Invalid inputs.
- Unsupported asset.
- Price changed.
- Specification version unavailable.
- Job not found.
- Unauthorized operation.
- Insufficient permissions.
- Funding not confirmed.
- Invalid job state.
- Transaction pending.
- Transaction failed.
- Evidence unavailable.

## Agent safety and audit

Record:
- Agent identifier.
- Owner identifier.
- Requested operation.
- Permission used.
- Job identifier.
- Transaction reference, where applicable.
- Timestamp.
- Result.

Do not log private inputs or secrets unnecessarily.
