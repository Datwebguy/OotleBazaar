const err = { $ref: "#/components/schemas/Error" };
const op = (summary: string, extra: Record<string, unknown> = {}) => ({ summary, responses: { 200: { description: "OK" }, 400: { description: "Error", content: { "application/json": { schema: err } } } }, ...extra });

export const OPENAPI = {
  openapi: "3.1.0",
  info: {
    title: "Ootle Bazaar API",
    version: "0.1.0",
    description:
      "Structured service marketplace on Tari Ootle. Amounts are strings of integer base units. Deadlines are exact epochs; any day/hour figure is an estimate. " +
      "On the 'simulation' network no funds move and transaction ids start with 'sim:'. Auth: demo-persona cookie (web) or agent bearer key with scopes " +
      "(services:read, jobs:read, records:read, jobs:prepare, jobs:create, jobs:revise, jobs:approve). Job creation is idempotent by agreement hash.",
  },
  components: {
    securitySchemes: { agentKey: { type: "http", scheme: "bearer" }, demoCookie: { type: "apiKey", in: "cookie", name: "bazaar_actor" } },
    schemas: {
      Error: { type: "object", properties: { error: { type: "object", properties: { code: { type: "string" }, message: { type: "string" }, details: { type: "array" } } } } },
    },
  },
  paths: {
    "/api/services": { get: op("Search services (q, category, provider_id, page, limit)"), post: op("Publish a service (body: {specification}) - provider, web only") },
    "/api/services/{id}": { get: op("Current published version") },
    "/api/services/{id}/versions/{version}": { get: op("Exact immutable version") },
    "/api/services/{id}/versions": { post: op("Publish a new immutable version") },
    "/api/services/{id}/validate-inputs": { post: op("Validate inputs (body: {version, inputs})") },
    "/api/providers/{id}": { get: op("Public provider profile and factual history") },
    "/api/providers/{id}/history": { get: op("Factual outcome counts. Not a quality score.") },
    "/api/jobs/prepare": { post: op("Prepare agreement terms and hash (body: {service_id, version, inputs, network}). Does not fund.") },
    "/api/jobs": { post: op("Create job from prepared agreement (body: {prepared, inputs}); idempotent by agreement hash"), get: op("List my jobs (role, status)") },
    "/api/jobs/{id}": { get: op("Job, agreement, contract state, deliveries, events, transactions (parties only)") },
    "/api/jobs/{id}/deliveries": { get: op("Delivery history"), post: op("Submit delivery (body: {description, outputs:[{output_name,file_id}]}) - provider") },
    "/api/jobs/{id}/revisions": { post: op("Request the single revision (body: {reason, unmet_criteria[]}) - buyer") },
    "/api/jobs/{id}/approve": { post: op("Approve latest delivery (body: {delivery_number}) - buyer") },
    "/api/jobs/{id}/claim-timeout": { post: op("Provider claims settlement after review deadline epoch") },
    "/api/jobs/{id}/refund": { post: op("Buyer claims refund after a missed delivery or revision deadline epoch") },
    "/api/completions/{id}": { get: op("Completion record (by record id or job id)") },
    "/api/completions/{id}/verify": { get: op("Recompute every hash; reports pass/fail/unavailable") },
    "/api/files": { post: op("Upload a file (multipart 'file'; csv/txt/md/json, max 5 MB); returns SHA-256") },
    "/api/files/{id}": { get: op("Download (job parties only); header x-content-sha256") },
    "/api/mcp": { post: op("MCP JSON-RPC 2.0 (initialize, tools/list, tools/call) - agent key required") },
    "/api/me": { get: op("Your profile and linked payout wallets") },
    "/api/me/profile": { post: op("Update display name and description (body: {display_name, description})") },
    "/api/me/wallet": { post: op("Link a payout wallet address (body: {network: esmeralda|mainnet, address}). Address only; never keys.") },
    "/api/notifications": { get: op("Recent events on your orders, with unread count") },
    "/api/notifications/seen": { post: op("Mark notifications as read") },
    "/api/agent-keys": { get: op("List my agent keys"), post: op("Issue key (body: {label, scopes[], spending_limit, days})") },
    "/api/sim/clock": { get: op("Simulation epoch"), post: op("Advance simulation epochs (body: {epochs})") },
  },
};
