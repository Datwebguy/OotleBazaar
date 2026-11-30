/**
 * Application services. The web UI, REST API and agent interface all call these functions;
 * no business rule is implemented anywhere else.
 *
 * Simulation network: job state transitions are executed by the TypeScript mirror of the
 * JobAgreement contract (src/lib/sim). It moves no funds. Transactions are recorded with
 * status 'simulated' and ids prefixed 'sim:' so they can never be mistaken for chain data.
 */
import { randomBytes, createHash } from "node:crypto";
import { sql, ensureSchema } from "./db";
import { hashDocument, sha256Hex, CANONICALIZATION, HASH_ALGORITHM } from "@/lib/canonical";
import { validateSpec, ServiceSpec, validateInputs } from "@/lib/spec";
import { getNetwork, NETWORKS } from "@/lib/network";
import { prepareAgreement, PartyRef, hashInputs } from "@/lib/agreement";
import { simCreate, simCall, SimAgreement, ContractError, SimCall, derivedStatus } from "@/lib/sim/jobAgreementSim";
import { buildFundInstructions, buildMethodInstructions, type Instruction, type LiveMethod } from "@/lib/walletRequest";
import { decodeOotleAddress } from "@/lib/ootleAddress";
import { verifyTransaction } from "@/lib/chainVerify";
import { buildSignInMessage, parseSignInMessage, verifySignIn } from "@/lib/walletAuth";

export class AppError extends Error {
  constructor(public code: string, message: string, public status = 400, public details: unknown[] = []) {
    super(message);
  }
}

const newId = (p: string) => `${p}_${randomBytes(9).toString("base64url")}`;

// ------------------------------------------------------------------------------------------------
// Start-up
// ------------------------------------------------------------------------------------------------

let ready: Promise<void> | null = null;
export async function init() {
  await ensureSchema();
  if (!ready) ready = purgeLegacySampleData().catch((e) => { ready = null; throw e; });
  return ready;
}

/**
 * Earlier versions seeded invented sample businesses and demo accounts. The product holds no sample data, so on
 * first start after that change everything is cleared once. Real accounts did not exist before this point.
 */
async function purgeLegacySampleData() {
  const [done] = await sql`select 1 from app_meta where key = 'purged_sample_data_v1'`;
  if (done) return;
  await sql.begin(async (q) => {
    await q`truncate table users cascade`;
    await q`insert into app_meta (key, value) values ('purged_sample_data_v1', now()::text)`;
  });
}

// ------------------------------------------------------------------------------------------------
// Practice mode and sign-in
// ------------------------------------------------------------------------------------------------

/** A practice session: two private accounts (a buyer and a provider) that can only see each other's data. */
export async function startPractice() {
  const group = newId("pg");
  const people = [
    { role: "buyer", id: newId("pb"), name: "Practice buyer", desc: "Your practice buyer account. Nothing here is real." },
    { role: "provider", id: newId("pp"), name: "Practice provider", desc: "Your practice provider account. Nothing here is real." },
  ];
  await sql.begin(async (q) => {
    for (const u of people) {
      await q`insert into users (id, display_name, description, is_demo, practice_group) values (${u.id}, ${u.name}, ${u.desc}, true, ${group})`;
      const pk = sha256Hex("sim-pk:" + u.id);
      await q`insert into wallets (id, user_id, network, account_address, public_key, wallet_type)
        values (${newId("wal")}, ${u.id}, 'simulation', ${"practice_account_" + pk.slice(0, 16)}, ${pk}, 'simulation')`;
    }
  });
  return { group, buyer_id: people[0].id, provider_id: people[1].id };
}

/** The accounts a practice user may switch between (their own group). Real accounts have none. */
export async function practicePersonas(userId: string) {
  const u = await getUser(userId);
  if (!u.practice_group) return [];
  return sql`select id, display_name, case when id like 'pb_%' then 'buyer' else 'provider' end as role
    from users where practice_group = ${u.practice_group} order by role`;
}

export async function newSignInChallenge(domain: string, uri: string) {
  const nonce = randomBytes(16).toString("hex");
  const issued = new Date(), expires = new Date(issued.getTime() + 5 * 60_000);
  await sql`insert into auth_nonces (nonce, expires_at) values (${nonce}, ${expires})`;
  await sql`delete from auth_nonces where expires_at < now() - interval '1 hour'`;
  const message = buildSignInMessage({
    domain, uri, network: "esmeralda", nonce,
    statement: "Sign in to Ootle Bazaar. This does not send a transaction or move any funds.",
    issuedAt: issued.toISOString(), expirationTime: expires.toISOString(),
  });
  return { message, nonce, expires_at: expires.toISOString() };
}

/** Verifies a wallet's signed sign-in, then finds or creates the account that owns that wallet. */
export async function signInWithWallet(domain: string, body: { message?: string; walletAddress?: string; publicNonce?: string; signature?: string }) {
  const message = String(body.message ?? "");
  const parsed = parseSignInMessage(message);
  if (!parsed) throw new AppError("INVALID_INPUT", "Not a sign-in message", 422);
  // Consume the nonce first, atomically: one challenge can be used once, and only before it expires.
  const used = await sql`update auth_nonces set used = true where nonce = ${parsed.nonce} and used = false and expires_at > now() returning nonce`;
  if (!used.length) throw new AppError("INVALID_CHALLENGE", "This sign-in request was already used or has expired. Try again.", 401);
  const v = verifySignIn(message, { walletAddress: String(body.walletAddress ?? ""), publicNonce: String(body.publicNonce ?? ""), signature: String(body.signature ?? "") }, { domain, nonce: parsed.nonce });
  if (!v.ok) throw new AppError("INVALID_SIGNATURE", v.reason, 401);
  const [w] = await sql`select user_id from wallets where network = 'esmeralda' and public_key = ${v.ownerKey} and wallet_type = 'linked'`;
  if (w) return { user_id: w.user_id as string, created: false };
  const id = newId("usr");
  const addr = String(body.walletAddress);
  await sql.begin(async (q) => {
    await q`insert into users (id, display_name, description, is_demo) values (${id}, ${"Member " + v.ownerKey.slice(0, 6)}, '', false)`;
    await q`insert into wallets (id, user_id, network, account_address, public_key, wallet_type)
      values (${newId("wal")}, ${id}, 'esmeralda', ${addr}, ${v.ownerKey}, 'linked')`;
  });
  return { user_id: id, created: true };
}

// ------------------------------------------------------------------------------------------------
// Clock
// ------------------------------------------------------------------------------------------------

async function groupOf(userId: string): Promise<string | null> {
  const [u] = await sql`select practice_group from users where id = ${userId}`;
  return u?.practice_group ?? null;
}

/** Practice ledger epoch for a practice group. Real networks read the epoch from the indexer in the browser. */
export async function currentEpoch(network: string, group: string | null): Promise<number> {
  if (network !== "simulation") throw new AppError("EPOCH_UNAVAILABLE", "Live epoch is read from the network indexer by the client", 501);
  if (!group) throw new AppError("NOT_FOUND", "No practice session", 404);
  await sql`insert into practice_clocks (group_id) values (${group}) on conflict do nothing`;
  const [r] = await sql`select epoch from practice_clocks where group_id = ${group}`;
  return Number(r.epoch);
}

export async function advanceSimClock(userId: string, epochs: number) {
  if (!Number.isInteger(epochs) || epochs < 1 || epochs > 1000) throw new AppError("INVALID_INPUT", "epochs must be 1..1000");
  const group = await groupOf(userId);
  if (!group) throw new AppError("FORBIDDEN", "Only practice accounts have a practice clock", 403);
  await currentEpoch("simulation", group);
  const [r] = await sql`update practice_clocks set epoch = epoch + ${epochs} where group_id = ${group} returning epoch`;
  return Number(r.epoch);
}

// ------------------------------------------------------------------------------------------------
// Users / providers
// ------------------------------------------------------------------------------------------------

export async function getUser(id: string) {
  const [u] = await sql`select id, display_name, description, account_status, is_demo, practice_group, created_at from users where id = ${id}`;
  if (!u) throw new AppError("NOT_FOUND", "User not found", 404);
  return u;
}


async function partyRef(userId: string, network: string): Promise<PartyRef> {
  const [w] = await sql`select account_address, account_component, public_key from wallets where user_id = ${userId} and network = ${network} and is_primary`;
  if (!w) throw new AppError("WALLET_REQUIRED", `User ${userId} has no ${network} wallet reference`, 409);
  // On a live network the contract pays into an account component, so that is what the agreement commits to.
  if (network !== "simulation" && !w.account_component) throw new AppError("WALLET_REQUIRED", `User ${userId} must connect a wallet account (component address) for ${network}`, 409);
  return { user_id: userId, account: network === "simulation" ? w.account_address : w.account_component, public_key: w.public_key };
}

/** A provider retires their own listing: it leaves search and cannot be hired. Existing orders keep their agreed version. */
export async function retireService(providerId: string, serviceId: string) {
  const [svc] = await sql`select provider_id, status from services where id = ${serviceId}`;
  if (!svc) throw new AppError("SERVICE_NOT_FOUND", "Service not found", 404);
  if (svc.provider_id !== providerId) throw new AppError("UNAUTHORIZED_OPERATION", "Only the provider can retire this listing", 403);
  await sql`update services set status = 'retired' where id = ${serviceId}`;
  return { service_id: serviceId, status: "retired" };
}

export async function providerProfile(providerId: string) {
  const user = await getUser(providerId);
  const services = await sql`
    select s.id, s.status, s.current_version, v.name, v.short as short_description, v.price_amount::text as price_amount, v.asset_id, v.category
    from services s join lateral (
      select name, specification_json->>'short_description' as short, price_amount, asset_id, category
      from service_spec_versions where service_id = s.id and version = s.current_version) v on true
    where s.provider_id = ${providerId} order by s.created_at`;
  return { provider: user, services, history: await providerHistory(providerId) };
}

/** Factual counters derived from jobs and completion records. Not a quality score. */
export async function providerHistory(providerId: string) {
  const [funded] = await sql`select count(*)::int as n from jobs where provider_id = ${providerId}
      and status not in ('awaiting_funding','funding_pending','cancelled')`;
  const rows = await sql`select outcome, count(*)::int as n from completion_records where provider_id = ${providerId} group by outcome`;
  const by = Object.fromEntries(rows.map((r) => [r.outcome, r.n])) as Record<string, number>;
  const [first] = await sql`
    select count(*)::int as n from completion_records c
    where c.provider_id = ${providerId} and c.outcome = 'approved'`;
  const records = await sql`select id, job_id, outcome, service_id, service_version, completed_epoch, completed_at
      from completion_records where provider_id = ${providerId} order by completed_at desc limit 50`;
  return {
    total_funded_jobs: funded.n,
    buyer_approved_jobs: (by.approved ?? 0) + (by.approved_after_revision ?? 0),
    first_submission_approvals: first.n,
    approved_after_revision: by.approved_after_revision ?? 0,
    timeout_settled_jobs: by.timeout_settled ?? 0,
    refunded_jobs: by.refunded ?? 0,
    cancelled_jobs: by.cancelled ?? 0,
    completed_jobs: (by.approved ?? 0) + (by.approved_after_revision ?? 0) + (by.timeout_settled ?? 0),
    note: "Counts of recorded outcomes. Timeout settlement is not buyer approval. This is not a quality score.",
    records,
  };
}

// ------------------------------------------------------------------------------------------------
// Services
// ------------------------------------------------------------------------------------------------

async function insertVersion(serviceId: string, version: number, spec: ServiceSpec) {
  const doc = hashDocument(spec);
  await sql`insert into service_spec_versions
    (id, service_id, version, name, description, category, specification_json, canonical_json,
     canonicalization_version, hash_algorithm, specification_hash, price_amount, asset_id)
    values (${newId("ssv")}, ${serviceId}, ${version}, ${spec.name}, ${spec.short_description + " " + spec.full_description},
      ${spec.category}, ${sql.json(spec as never)}, ${doc.canonical}, ${doc.canonicalization}, ${doc.algorithm}, ${doc.hash},
      ${spec.pricing.price_amount}, ${spec.pricing.asset_id})`;
  return doc.hash;
}

export async function publishService(providerId: string, rawSpec: unknown) {
  await getUser(providerId);
  const v = validateSpec(rawSpec);
  if (!v.ok) throw new AppError("INVALID_SPEC", "Service specification is invalid", 422, v.errors);
  const id = newId("svc");
  await sql.begin(async (tx) => {
    await tx`insert into services (id, provider_id, current_version) values (${id}, ${providerId}, 1)`;
  });
  const hash = await insertVersion(id, 1, v.spec);
  return { service_id: id, version: 1, specification_hash: hash };
}

export async function publishVersion(providerId: string, serviceId: string, rawSpec: unknown) {
  const [s] = await sql`select provider_id, current_version from services where id = ${serviceId}`;
  if (!s) throw new AppError("NOT_FOUND", "Service not found", 404);
  if (s.provider_id !== providerId) throw new AppError("FORBIDDEN", "Only the provider can publish a new version", 403);
  const v = validateSpec(rawSpec);
  if (!v.ok) throw new AppError("INVALID_SPEC", "Service specification is invalid", 422, v.errors);
  const next = s.current_version + 1;
  const hash = await insertVersion(serviceId, next, v.spec);
  await sql`update services set current_version = ${next}, updated_at = now() where id = ${serviceId}`;
  return { service_id: serviceId, version: next, specification_hash: hash };
}

export async function searchServices(opts: { q?: string; category?: string; provider_id?: string; page?: number; limit?: number; viewer_id?: string | null }) {
  const viewerGroup = opts.viewer_id ? (await sql`select practice_group from users where id = ${opts.viewer_id}`)[0]?.practice_group ?? null : null;
  const limit = Math.min(Math.max(opts.limit ?? 20, 1), 100);
  const offset = (Math.max(opts.page ?? 1, 1) - 1) * limit;
  const q = opts.q?.trim();
  const rows = await sql`
    select s.id as service_id, s.provider_id, u.display_name as provider_name, s.status, s.current_version,
      v.name, v.specification_json->>'short_description' as short_description, v.category,
      v.price_amount::text as price_amount, v.asset_id, v.specification_hash,
      jsonb_array_length(v.specification_json->'acceptance_criteria') as checks,
      (v.specification_json->'revision_policy'->>'maximum_revisions')::int as revisions,
      (v.specification_json->'delivery'->>'delivery_time_value') || ' ' || (v.specification_json->'delivery'->>'delivery_time_unit') as turnaround,
      (select count(*)::int from completion_records c where c.service_id = s.id) as completed
    from services s
    join service_spec_versions v on v.service_id = s.id and v.version = s.current_version
    join users u on u.id = s.provider_id
    where s.status = 'active' and u.practice_group is not distinct from ${viewerGroup}
      ${q ? sql`and v.search @@ websearch_to_tsquery('english', ${q})` : sql``}
      ${opts.category ? sql`and v.category = ${opts.category}` : sql``}
      ${opts.provider_id ? sql`and s.provider_id = ${opts.provider_id}` : sql``}
    order by s.created_at desc limit ${limit} offset ${offset}`;
  return { page: Math.max(opts.page ?? 1, 1), limit, results: rows };
}

export async function getService(serviceId: string, version?: number) {
  const [s] = await sql`select s.*, u.display_name as provider_name from services s join users u on u.id = s.provider_id where s.id = ${serviceId}`;
  if (!s) throw new AppError("NOT_FOUND", "Service not found", 404);
  const ver = version ?? s.current_version;
  const [v] = await sql`select version, specification_json, canonical_json, canonicalization_version, hash_algorithm,
      specification_hash, created_at from service_spec_versions where service_id = ${serviceId} and version = ${ver}`;
  if (!v) throw new AppError("VERSION_UNAVAILABLE", "Specification version unavailable", 404);
  const versions = await sql`select version, specification_hash, created_at from service_spec_versions where service_id = ${serviceId} order by version`;
  return {
    service_id: s.id,
    provider: { id: s.provider_id, display_name: s.provider_name },
    status: s.status,
    current_version: s.current_version,
    version: v.version,
    is_current: v.version === s.current_version,
    specification: v.specification_json as ServiceSpec,
    specification_hash: v.specification_hash,
    canonicalization: v.canonicalization_version,
    hash_algorithm: v.hash_algorithm,
    versions,
  };
}

// ------------------------------------------------------------------------------------------------
// Files (inputs and evidence). Bytes are hashed on arrival; the hash proves integrity only.
// ------------------------------------------------------------------------------------------------

const ALLOWED_TYPES = new Set(["text/csv", "text/plain", "text/markdown", "application/json"]);

export async function storeFile(ownerId: string, fileName: string, mediaType: string, bytes: Uint8Array) {
  if (!ALLOWED_TYPES.has(mediaType)) throw new AppError("UNSUPPORTED_FILE", `File type ${mediaType} not accepted`, 415);
  if (bytes.byteLength === 0 || bytes.byteLength > 5 * 1024 * 1024) throw new AppError("FILE_SIZE", "File must be 1 byte to 5 MB", 413);
  const safeName = fileName.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120) || "file";
  const id = newId("fil");
  const digest = createHash("sha256").update(bytes).digest("hex");
  await sql`insert into stored_files (id, owner_id, file_name, media_type, size_bytes, sha256, content)
    values (${id}, ${ownerId}, ${safeName}, ${mediaType}, ${bytes.byteLength}, ${digest}, ${Buffer.from(bytes)})`;
  return { id, url: `/api/files/${id}`, sha256: digest, media_type: mediaType, size_bytes: bytes.byteLength, file_name: safeName };
}

export async function readFile(fileId: string, viewerId: string | null) {
  const [f] = await sql`select * from stored_files where id = ${fileId}`;
  if (!f) throw new AppError("NOT_FOUND", "File not found", 404);
  if (f.owner_id !== viewerId) {
    const [j] = await sql`
      select 1 from jobs j join job_agreements a on a.job_id = j.id
      where (j.buyer_id = ${viewerId} or j.provider_id = ${viewerId})
        and (a.inputs_json::text like ${"%" + fileId + "%"}
             or exists (select 1 from job_deliveries d join job_evidence e on e.delivery_id = d.id where d.job_id = j.id and e.file_id = ${fileId}))
      limit 1`;
    if (!j) throw new AppError("FORBIDDEN", "Only the job's buyer and provider can read this file", 403);
  }
  return { file_name: f.file_name as string, media_type: f.media_type as string, sha256: f.sha256 as string, content: f.content as Buffer };
}

// ------------------------------------------------------------------------------------------------
// Jobs
// ------------------------------------------------------------------------------------------------

/** Practice accounts only ever use the practice ledger, with accounts in their own group; real accounts only use live networks. */
async function networkRule(buyerId: string, providerId: string, requested?: string): Promise<string> {
  const [b] = await sql`select practice_group from users where id = ${buyerId}`;
  const [p] = await sql`select practice_group from users where id = ${providerId}`;
  if ((b?.practice_group ?? null) !== (p?.practice_group ?? null)) throw new AppError("NOT_FOUND", "Service not found", 404);
  const wanted = b?.practice_group ? "simulation" : "esmeralda";
  if (requested && requested !== wanted) throw new AppError("INVALID_INPUT", b?.practice_group ? "Practice accounts can only use practice mode" : "Real accounts can only place real orders on Esmeralda", 409);
  return wanted;
}

export async function prepareJob(buyerId: string, serviceId: string, version: number, inputs: Record<string, unknown>, requestedNetwork?: string) {
  const svc = await getService(serviceId, version);
  const networkId = await networkRule(buyerId, svc.provider.id, requestedNetwork);
  if (svc.status !== "active") throw new AppError("SERVICE_INACTIVE", "Service is not active", 409);
  if (svc.provider.id === buyerId) throw new AppError("INVALID_INPUT", "You cannot hire your own service", 409);
  const net = getNetwork(networkId);
  const result = prepareAgreement({
    network: net,
    serviceId,
    version,
    spec: svc.specification,
    specHash: svc.specification_hash,
    buyer: await partyRef(buyerId, net.id),
    provider: await partyRef(svc.provider.id, net.id),
    inputs,
  });
  if (!result.ok) {
    if ("validation" in result && result.validation) {
      const v = result.validation;
      throw new AppError("INVALID_INPUTS", "Inputs do not match the service specification", 422, [
        ...v.missing.map((m) => ({ field: m, message: "required" })),
        ...v.invalid.map((i) => ({ field: i.name, message: i.message })),
        ...v.unknown.map((u) => ({ field: u, message: "not part of this service" })),
      ]);
    }
    throw new AppError("INVALID_INPUT", result.error ?? "Cannot prepare agreement", 409);
  }
  return {
    service: { service_id: serviceId, version, specification_hash: svc.specification_hash, name: svc.specification.name },
    network: net.id,
    agreement: result.terms,
    agreement_hash: result.agreement_hash,
    required_next_action: net.kind === "simulation" ? "create_job (simulated funding)" : "create_job, then fund with your wallet",
    funding: { amount: result.terms.price.amount, asset_id: result.terms.price.asset_id, network: net.id },
  };
}

/**
 * Creates the job from a prepared agreement. Idempotent by agreement hash.
 * Simulation: funding is simulated immediately through the contract mirror.
 */
export async function createJob(buyerId: string, prepared: { agreement: unknown; agreement_hash: string }, inputs: Record<string, unknown>, via: "web" | "api" | "agent" = "web") {
  // Recompute: never trust a client-supplied hash or terms.
  const terms = prepared.agreement as { service: { service_id: string; version: number; spec_hash: string }; buyer: PartyRef; provider: PartyRef; network: string; price: { amount: string; asset_id: string }; windows: { delivery_window_epochs: number; review_window_epochs: number; revision_window_epochs: number }; max_revisions: number; inputs_hash: string };
  if (!terms?.service) throw new AppError("INVALID_INPUT", "Prepared agreement required", 400);
  if (terms.buyer.user_id !== buyerId) throw new AppError("FORBIDDEN", "Agreement was prepared for a different buyer", 403);
  const doc = hashDocument(terms);
  if (doc.hash !== prepared.agreement_hash) throw new AppError("AGREEMENT_MISMATCH", "Agreement hash does not match its terms", 409);
  const svc = await getService(terms.service.service_id, terms.service.version);
  if (svc.specification_hash !== terms.service.spec_hash) throw new AppError("SPEC_MISMATCH", "Service specification hash changed", 409);
  if (svc.specification.pricing.price_amount !== terms.price.amount) throw new AppError("PRICE_CHANGED", "Price changed", 409);
  const iv = validateInputs(svc.specification, inputs);
  if (!iv.valid) throw new AppError("INVALID_INPUTS", "Inputs do not match the service specification", 422);
  if (hashInputs(inputs) !== terms.inputs_hash) throw new AppError("INPUTS_MISMATCH", "Inputs differ from the prepared agreement", 409);

  const [existing] = await sql`select id from jobs where agreement_hash = ${doc.hash}`;
  if (existing) return getJob(existing.id, buyerId);

  await networkRule(buyerId, terms.provider.user_id, terms.network);
  const net = getNetwork(terms.network);
  const jobId = newId("job");
  await sql.begin(async (tx) => {
    await tx`insert into jobs (id, network, buyer_id, provider_id, service_id, service_version_id, agreement_hash, amount, asset_id, status, created_via)
      values (${jobId}, ${net.id}, ${buyerId}, ${terms.provider.user_id}, ${terms.service.service_id},
        (select id from service_spec_versions where service_id = ${terms.service.service_id} and version = ${terms.service.version}),
        ${doc.hash}, ${terms.price.amount}, ${terms.price.asset_id}, 'awaiting_funding', ${via})`;
    await tx`insert into job_agreements (id, job_id, agreement_json, canonical_json, inputs_json, canonicalization_version, hash_algorithm,
        agreement_hash, delivery_window_epochs, review_window_epochs, revision_window_epochs, max_revisions)
      values (${newId("agr")}, ${jobId}, ${tx.json(terms as never)}, ${doc.canonical}, ${tx.json(inputs as never)}, ${CANONICALIZATION}, ${HASH_ALGORITHM},
        ${doc.hash}, ${terms.windows.delivery_window_epochs}, ${terms.windows.review_window_epochs}, ${terms.windows.revision_window_epochs}, ${terms.max_revisions})`;
    await tx`insert into job_events (job_id, event_type, actor_id, previous_status, new_status, event_data)
      values (${jobId}, 'job_created', ${buyerId}, null, 'awaiting_funding', ${tx.json({ agreement_hash: doc.hash, via })})`;
  });

  if (net.kind === "simulation") await simulateFunding(jobId, buyerId);
  return getJob(jobId, buyerId);
}

function serializeSim(s: SimAgreement) {
  return { ...s, amount: s.amount.toString(), vault: s.vault.toString() };
}
function deserializeSim(j: Record<string, unknown>): SimAgreement {
  return { ...(j as unknown as SimAgreement), amount: BigInt(j.amount as string), vault: BigInt(j.vault as string) };
}

async function simTxId(jobId: string, kind: string, epoch: number) {
  return "sim:" + sha256Hex(`${jobId}:${kind}:${epoch}:${randomBytes(8).toString("hex")}`);
}

async function simulateFunding(jobId: string, buyerId: string) {
  const [j] = await sql`select j.*, a.delivery_window_epochs, a.review_window_epochs, a.revision_window_epochs, a.agreement_json
    from jobs j join job_agreements a on a.job_id = j.id where j.id = ${jobId}`;
  const epoch = await currentEpoch("simulation", await groupOf(buyerId));
  const terms = j.agreement_json as { buyer: PartyRef; provider: PartyRef };
  const state = simCreate({
    signer: terms.buyer.public_key,
    provider_pk: terms.provider.public_key,
    amount: BigInt(j.amount),
    paid: BigInt(j.amount),
    epoch,
    delivery_window_epochs: j.delivery_window_epochs,
    review_window_epochs: j.review_window_epochs,
    revision_window_epochs: j.revision_window_epochs,
  });
  const tx = await simTxId(jobId, "fund", epoch);
  const component = "sim_component_" + sha256Hex(jobId).slice(0, 24);
  await sql.begin(async (q) => {
    await q`update jobs set status = 'funded', sim_state = ${q.json(serializeSim(state) as never)}, contract_component_address = ${component}, updated_at = now() where id = ${jobId}`;
    await q`update job_agreements set funded_epoch = ${epoch}, delivery_deadline_epoch = ${state.delivery_deadline} where job_id = ${jobId}`;
    await q`insert into chain_transactions (id, job_id, transaction_id, transaction_type, network, status, confirmed_at, receipt_data)
      values (${newId("ctx")}, ${jobId}, ${tx}, 'fund', 'simulation', 'simulated', now(), ${q.json({ epoch, note: "Simulated. No funds moved." })})`;
    await q`insert into job_events (job_id, event_type, actor_id, previous_status, new_status, epoch, transaction_id, event_data)
      values (${jobId}, 'AgreementFunded', ${buyerId}, 'awaiting_funding', 'funded', ${epoch}, ${tx}, ${q.json({ delivery_deadline: state.delivery_deadline })})`;
  });
}

const STATUS_OF: Record<SimAgreement["state"], string> = {
  Funded: "funded",
  Delivered: "delivered",
  RevisionRequested: "revision_requested",
  Released: "released",
  TimeoutSettled: "timeout_settled",
  Refunded: "refunded",
};

const EVENT_OF: Record<SimCall["method"], string> = {
  submit_delivery: "DeliverySubmitted",
  request_revision: "RevisionRequested",
  approve: "AgreementReleased",
  claim_review_timeout: "ReviewTimeoutSettled",
  claim_refund: "AgreementRefunded",
};

/** Executes one contract call (simulation) and the matching application records atomically. */
async function runContractCall(
  jobId: string,
  actorId: string,
  call: SimCall,
  extra?: (q: typeof sql, ctx: { epoch: number; next: SimAgreement; tx: string }) => Promise<void>,
  actorKind = "user",
) {
  const [j] = await sql`select j.*, a.agreement_json from jobs j join job_agreements a on a.job_id = j.id where j.id = ${jobId}`;
  if (!j) throw new AppError("JOB_NOT_FOUND", "Job not found", 404);
  if (j.buyer_id !== actorId && j.provider_id !== actorId) throw new AppError("UNAUTHORIZED_OPERATION", "Not a party to this job", 403);
  if (j.network !== "simulation") throw new AppError("WALLET_REQUIRED", "On a live network this action is a wallet transaction; submit it with your wallet and record the transaction id", 409);
  const terms = j.agreement_json as { buyer: PartyRef; provider: PartyRef };
  const signer = actorId === j.buyer_id ? terms.buyer.public_key : terms.provider.public_key;
  const epoch = await currentEpoch("simulation", await groupOf(j.buyer_id));
  let next: SimAgreement;
  try {
    next = simCall(deserializeSim(j.sim_state), signer, epoch, call);
  } catch (e) {
    if (e instanceof ContractError) throw new AppError("CONTRACT_REJECTED", e.message, 409);
    throw e;
  }
  const tx = await simTxId(jobId, call.method, epoch);
  const newStatus = STATUS_OF[next.state];
  await sql.begin(async (q) => {
    // optimistic concurrency: the row must still hold the state we executed against
    const upd = await q`update jobs set sim_state = ${q.json(serializeSim(next) as never)}, status = ${newStatus}, updated_at = now()
      where id = ${jobId} and status = ${j.status} returning id`;
    if (!upd.length) throw new AppError("CONFLICT", "Job changed concurrently; retry", 409);
    await q`insert into chain_transactions (id, job_id, transaction_id, transaction_type, network, status, confirmed_at, receipt_data)
      values (${newId("ctx")}, ${jobId}, ${tx}, ${call.method}, 'simulation', 'simulated', now(), ${q.json({ epoch, note: "Simulated. No funds moved." })})`;
    await q`insert into job_events (job_id, event_type, actor_id, actor_kind, previous_status, new_status, epoch, transaction_id, event_data)
      values (${jobId}, ${EVENT_OF[call.method]}, ${actorId}, ${actorKind}, ${j.status}, ${newStatus}, ${epoch}, ${tx}, ${q.json(call as never)})`;
    if (extra) await extra(q as unknown as typeof sql, { epoch, next, tx });
    if (["Released", "TimeoutSettled", "Refunded"].includes(next.state)) {
      await writeCompletionRecord(q as unknown as typeof sql, j, next, tx, epoch);
    }
  });
  return getJob(jobId, actorId);
}

const LIVE_ACTIONS: Record<string, { topic: string; from: string[]; to: string; actor: "buyer" | "provider"; epochKey: string }> = {
  fund: { topic: "AgreementFunded", from: ["awaiting_funding"], to: "funded", actor: "buyer", epochKey: "funded_epoch" },
  submit_delivery: { topic: "DeliverySubmitted", from: ["funded", "revision_requested"], to: "delivered", actor: "provider", epochKey: "submitted_epoch" },
  request_revision: { topic: "RevisionRequested", from: ["delivered"], to: "revision_requested", actor: "buyer", epochKey: "requested_epoch" },
  approve: { topic: "AgreementReleased", from: ["delivered"], to: "released", actor: "buyer", epochKey: "settled_epoch" },
  claim_review_timeout: { topic: "ReviewTimeoutSettled", from: ["delivered"], to: "timeout_settled", actor: "provider", epochKey: "settled_epoch" },
  claim_refund: { topic: "AgreementRefunded", from: ["funded", "revision_requested"], to: "refunded", actor: "buyer", epochKey: "settled_epoch" },
};

/** Max fee offered in a wallet request, in base units. A cap, not a price: the wallet shows it and charges the real fee. */
const WALLET_MAX_FEE = "3000000";

/**
 * The instructions a party's wallet should sign for one action on a live-network job. Same permission and state
 * checks as recording; nothing is signed or sent here and no keys are involved.
 */
type LiveBody = { action?: string; description?: string; outputs?: { output_name: string; file_id: string }[]; reason?: string; unmet_criteria?: string[] };

export async function walletRequest(actorId: string, jobId: string, body: LiveBody | string) {
  const req: LiveBody = typeof body === "string" ? { action: body } : body ?? {};
  const action = String(req.action ?? "");
  const a = LIVE_ACTIONS[action];
  if (!a) throw new AppError("INVALID_INPUT", `action must be one of ${Object.keys(LIVE_ACTIONS).join(", ")}`, 422);
  const [j] = await sql`select j.*, a.agreement_json from jobs j join job_agreements a on a.job_id = j.id where j.id = ${jobId}`;
  if (!j) throw new AppError("JOB_NOT_FOUND", "Job not found", 404);
  if (j.buyer_id !== actorId && j.provider_id !== actorId) throw new AppError("UNAUTHORIZED_OPERATION", "Not a party to this job", 403);
  if (j.network === "simulation") throw new AppError("INVALID_INPUT", "Preview jobs run on the preview ledger, not through wallet transactions", 409);
  if ((a.actor === "buyer" ? j.buyer_id : j.provider_id) !== actorId) throw new AppError("UNAUTHORIZED_OPERATION", `Only the ${a.actor} can do this`, 403);
  if (!a.from.includes(j.status)) throw new AppError("INVALID_STATE", `A job that is ${j.status} cannot take this action`, 409);
  const net = getNetwork(j.network);
  const t = j.agreement_json as { buyer: PartyRef; provider: PartyRef; price: { amount: string }; service: { spec_hash: string }; windows: { delivery_window_epochs: number; review_window_epochs: number; revision_window_epochs: number } };
  let instructions: Instruction[];
  let commitment: string | undefined;
  try {
    if (action === "fund") {
      if (!net.templateAddress) throw new AppError("NETWORK_UNAVAILABLE", `The agreement contract is not published on ${net.label} yet`, 503);
      if (!net.paymentAsset.resourceAddress) throw new AppError("NETWORK_UNAVAILABLE", "No payment resource configured for this network", 503);
      instructions = buildFundInstructions({
        templateAddress: net.templateAddress.startsWith("template_") ? net.templateAddress : `template_${net.templateAddress}`,
        buyerAccount: t.buyer.account, providerAccount: t.provider.account, providerPublicKey: t.provider.public_key,
        asset: net.paymentAsset.resourceAddress, amount: t.price.amount,
        serviceSpecHash: t.service.spec_hash, agreementHash: j.agreement_hash,
        deliveryWindowEpochs: t.windows.delivery_window_epochs, reviewWindowEpochs: t.windows.review_window_epochs, revisionWindowEpochs: t.windows.revision_window_epochs,
      });
    } else {
      if (!j.contract_component_address) throw new AppError("INVALID_STATE", "This job has no recorded contract yet", 409);
      if (action === "submit_delivery") {
        const d = await buildDelivery(actorId, jobId, req);
        instructions = buildMethodInstructions(j.contract_component_address, "submit_delivery", d.commitment);
        commitment = d.commitment;
      } else if (action === "request_revision") {
        const r = await buildRevision(actorId, jobId, req);
        instructions = buildMethodInstructions(j.contract_component_address, "request_revision", r.reasonHash);
        commitment = r.reasonHash;
      } else {
        const [{ n }] = await sql`select count(*)::int as n from job_deliveries where job_id = ${jobId}`;
        instructions = buildMethodInstructions(j.contract_component_address, action as LiveMethod, n);
      }
    }
  } catch (e) {
    if (e instanceof AppError) throw e;
    throw new AppError("INVALID_INPUT", (e as Error).message, 422);
  }
  return { network: j.network, action, instructions, max_fee: WALLET_MAX_FEE, expected_event: `JobAgreement.${a.topic}`, ...(commitment ? { commitment } : {}) };
}

/**
 * Live networks: a job changes state only after the indexer confirms the transaction committed and that it
 * emitted the expected JobAgreement event for this exact agreement hash. The client's word is never enough.
 */
export async function recordLiveTransaction(actorId: string, jobId: string, body: LiveBody & { transaction_id?: string; component_address?: string }) {
  const a = LIVE_ACTIONS[String(body?.action)];
  if (!a) throw new AppError("INVALID_INPUT", `action must be one of ${Object.keys(LIVE_ACTIONS).join(", ")}`, 422);
  const txId = String(body?.transaction_id ?? "").toLowerCase();
  const [j] = await sql`select j.*, a.agreement_json from jobs j join job_agreements a on a.job_id = j.id where j.id = ${jobId}`;
  if (!j) throw new AppError("JOB_NOT_FOUND", "Job not found", 404);
  if (j.buyer_id !== actorId && j.provider_id !== actorId) throw new AppError("UNAUTHORIZED_OPERATION", "Not a party to this job", 403);
  if (j.network === "simulation") throw new AppError("INVALID_INPUT", "Preview jobs run on the preview ledger, not through wallet transactions", 409);
  if ((a.actor === "buyer" ? j.buyer_id : j.provider_id) !== actorId) throw new AppError("UNAUTHORIZED_OPERATION", `Only the ${a.actor} records this action`, 403);
  if (!a.from.includes(j.status)) throw new AppError("INVALID_STATE", `A job that is ${j.status} cannot take this action`, 409);
  const net = NETWORKS[j.network as keyof typeof NETWORKS] as { indexerUrl?: string } | undefined;
  const indexerUrl = process.env.ESME_INDEXER_URL || net?.indexerUrl;
  if (!indexerUrl) throw new AppError("NETWORK_UNAVAILABLE", "No indexer is configured for this network (set ESME_INDEXER_URL)", 503);
  if (a.to === "funded" && !/^component_[0-9a-f]{64}$/.test(String(body.component_address ?? ""))) throw new AppError("INVALID_INPUT", "component_address of the new agreement is required to record funding", 422);
  const [dup] = await sql`select job_id from chain_transactions where network = ${j.network} and transaction_id = ${txId}`;
  if (dup) throw new AppError("DUPLICATE_TRANSACTION", "This transaction has already been recorded", 409);
  // For deliveries and revisions the server computes the commitment itself, so the chain must have recorded exactly that.
  let delivery: Awaited<ReturnType<typeof buildDelivery>> | undefined;
  let revision: Awaited<ReturnType<typeof buildRevision>> | undefined;
  const expectFields: Record<string, string> = {};
  if (body.action === "submit_delivery") { delivery = await buildDelivery(actorId, jobId, body); expectFields.delivery_hash = delivery.commitment; expectFields.delivery_number = String(delivery.deliveryNumber); }
  if (body.action === "request_revision") { revision = await buildRevision(actorId, jobId, body); expectFields.reason_hash = revision.reasonHash; }
  let v;
  try {
    v = await verifyTransaction({ indexerUrl, transactionId: txId, expectedTopic: a.topic, agreementHash: j.agreement_hash, expectFields });
  } catch (e) {
    throw new AppError("NETWORK_UNAVAILABLE", `Could not reach the indexer: ${(e as Error).message}`, 503);
  }
  if (!v.verified) throw new AppError("TRANSACTION_NOT_VERIFIED", v.reason ?? "Transaction could not be verified", 409);
  const epoch = Number(v.event!.payload[a.epochKey] ?? 0);
  await sql.begin(async (q) => {
    const upd = await q`update jobs set status = ${a.to}, updated_at = now()
      ${a.to === "funded" ? q`, contract_component_address = ${body.component_address as string}` : q``}
      where id = ${jobId} and status = ${j.status} returning id`;
    if (!upd.length) throw new AppError("CONFLICT", "Job changed concurrently; retry", 409);
    await q`insert into chain_transactions (id, job_id, transaction_id, transaction_type, network, status, confirmed_at, receipt_data)
      values (${newId("ctx")}, ${jobId}, ${txId}, ${body.action as string}, ${j.network}, 'accepted', now(), ${q.json({ event: v.event!.topic, epoch } as never)})`;
    await q`insert into job_events (job_id, event_type, actor_id, previous_status, new_status, epoch, transaction_id, event_data)
      values (${jobId}, ${a.topic}, ${actorId}, ${j.status}, ${a.to}, ${epoch}, ${txId}, ${q.json({ verified: "indexer" } as never)})`;
    if (a.to === "funded") await q`update job_agreements set funded_epoch = ${epoch} where job_id = ${jobId}`;
    if (delivery) await storeDelivery(q as unknown as typeof sql, jobId, actorId, delivery, epoch, Number(v.event!.payload.review_deadline ?? 0));
    if (revision) await q`insert into revision_requests (id, job_id, delivery_number, reason, unmet_criteria, reason_hash, requested_epoch, revision_deadline_epoch)
      values (${newId("rev")}, ${jobId}, ${revision.latest}, ${revision.reason}, ${q.json(revision.unmet)}, ${revision.reasonHash}, ${epoch}, ${Number(v.event!.payload.revision_deadline ?? 0)})`;
    if (["released", "timeout_settled", "refunded"].includes(a.to)) {
      const [{ n }] = await q`select count(*)::int as n from job_events where job_id = ${jobId} and event_type = 'RevisionRequested'`;
      const state = { state: a.to === "released" ? "Released" : a.to === "timeout_settled" ? "TimeoutSettled" : "Refunded", revisions_used: n } as SimAgreement;
      await writeCompletionRecord(q as unknown as typeof sql, j, state, txId, epoch);
    }
  });
  return getJob(jobId, actorId);
}

async function writeCompletionRecord(q: typeof sql, j: Record<string, any>, s: SimAgreement, tx: string, epoch: number) {
  const outcome =
    s.state === "Released" ? (s.revisions_used > 0 ? "approved_after_revision" : "approved") : s.state === "TimeoutSettled" ? "timeout_settled" : "refunded";
  const [d] = await q`select id, evidence_commitment from job_deliveries where job_id = ${j.id} order by delivery_number desc limit 1`;
  const [v] = await q`select version, specification_hash from service_spec_versions where id = ${j.service_version_id}`;
  await q`insert into completion_records (id, job_id, network, buyer_id, provider_id, service_id, service_version, service_spec_hash,
      agreement_hash, delivery_id, evidence_hash, outcome, settlement_transaction_id, contract_component_address, completed_epoch)
    values (${newId("cmp")}, ${j.id}, ${j.network}, ${j.buyer_id}, ${j.provider_id}, ${j.service_id}, ${v.version}, ${v.specification_hash},
      ${j.agreement_hash}, ${outcome === "refunded" ? null : d?.id ?? null}, ${outcome === "refunded" ? null : d?.evidence_commitment ?? null},
      ${outcome}, ${tx}, ${j.contract_component_address}, ${epoch})`;
}

/** Validates a delivery's files and computes its evidence commitment. Used by both the practice ledger and live orders. */
async function buildDelivery(providerId: string, jobId: string, body: { description?: string; outputs?: { output_name: string; file_id: string }[] }) {
  if (!body?.description || body.description.length > 4000) throw new AppError("INVALID_INPUT", "description is required (max 4000 chars)");
  if (!Array.isArray(body.outputs) || !body.outputs.length) throw new AppError("INVALID_INPUT", "At least one output file is required");
  const [j] = await sql`select provider_id, service_version_id from jobs where id = ${jobId}`;
  if (!j) throw new AppError("JOB_NOT_FOUND", "Job not found", 404);
  if (j.provider_id !== providerId) throw new AppError("UNAUTHORIZED_OPERATION", "Only the provider can submit a delivery", 403);
  const [v] = await sql`select specification_json from service_spec_versions where id = ${j.service_version_id}`;
  const outputNames = new Set((v.specification_json as ServiceSpec).outputs.map((o) => o.name));
  const files: { output_name: string; file: Record<string, any> }[] = [];
  for (const o of body.outputs) {
    if (!outputNames.has(o.output_name)) throw new AppError("INVALID_INPUT", `Unknown output ${o.output_name}`);
    const [f] = await sql`select id, sha256, file_name, media_type, size_bytes, owner_id from stored_files where id = ${o.file_id}`;
    if (!f || f.owner_id !== providerId) throw new AppError("EVIDENCE_UNAVAILABLE", `File ${o.file_id} not found`, 404);
    files.push({ output_name: o.output_name, file: f });
  }
  const [{ n }] = await sql`select count(*)::int as n from job_deliveries where job_id = ${jobId}`;
  const deliveryNumber = n + 1;
  const evidence = files.map((f) => ({ output_name: f.output_name, sha256: f.file.sha256, size_bytes: f.file.size_bytes, media_type: f.file.media_type }));
  const commitment = hashDocument({ schema: "ootle-bazaar/delivery-evidence/v1", job_id: jobId, delivery_number: deliveryNumber, evidence }).hash;
  return { files, deliveryNumber, commitment, description: body.description };
}

async function storeDelivery(q: typeof sql, jobId: string, providerId: string, d: Awaited<ReturnType<typeof buildDelivery>>, submittedEpoch: number, reviewDeadline: number) {
  const deliveryId = newId("dlv");
  await q`insert into job_deliveries (id, job_id, provider_id, delivery_number, description, evidence_commitment, submitted_epoch, review_deadline_epoch)
    values (${deliveryId}, ${jobId}, ${providerId}, ${d.deliveryNumber}, ${d.description}, ${d.commitment}, ${submittedEpoch}, ${reviewDeadline})`;
  for (const f of d.files) {
    await q`insert into job_evidence (id, delivery_id, evidence_type, output_name, file_id, storage_reference, content_hash, hash_algorithm, metadata_json)
      values (${newId("evd")}, ${deliveryId}, 'file_sha256', ${f.output_name}, ${f.file.id}, ${"/api/files/" + f.file.id}, ${f.file.sha256}, 'SHA-256',
        ${q.json({ file_name: f.file.file_name, media_type: f.file.media_type, size_bytes: f.file.size_bytes })})`;
  }
}

export async function submitDelivery(
  providerId: string,
  jobId: string,
  body: { description: string; outputs: { output_name: string; file_id: string }[] },
  actorKind = "user",
) {
  const d = await buildDelivery(providerId, jobId, body);
  return runContractCall(jobId, providerId, { method: "submit_delivery", delivery_hash: d.commitment }, async (q, { epoch, next }) => {
    await storeDelivery(q, jobId, providerId, d, epoch, next.review_deadline);
  }, actorKind);
}
/** Validates a revision request against the service's checklist and returns its reason hash. */
async function buildRevision(buyerId: string, jobId: string, body: { reason?: string; unmet_criteria?: string[] }) {
  if (!body?.reason || body.reason.length > 4000) throw new AppError("INVALID_INPUT", "reason is required (max 4000 chars)");
  const [j] = await sql`select j.buyer_id, a.max_revisions, (select count(*)::int from revision_requests r where r.job_id = j.id) as used,
      (select max(delivery_number) from job_deliveries d where d.job_id = j.id) as latest, v.specification_json
    from jobs j join job_agreements a on a.job_id = j.id join service_spec_versions v on v.id = j.service_version_id where j.id = ${jobId}`;
  if (!j) throw new AppError("JOB_NOT_FOUND", "Job not found", 404);
  if (j.buyer_id !== buyerId) throw new AppError("UNAUTHORIZED_OPERATION", "Only the buyer can request a revision", 403);
  if (j.used >= j.max_revisions) throw new AppError("REVISION_LIMIT", "No revisions remaining", 409);
  const ids = new Set((j.specification_json as ServiceSpec).acceptance_criteria.map((c) => c.criterion_id));
  const unmet = (body.unmet_criteria ?? []).filter((c) => ids.has(c));
  if (!unmet.length) throw new AppError("INVALID_INPUT", "Name at least one unmet acceptance criterion");
  return { reason: body.reason, unmet, latest: j.latest as number, reasonHash: hashDocument({ reason: body.reason, unmet_criteria: unmet }).hash };
}

export async function requestRevision(buyerId: string, jobId: string, body: { reason: string; unmet_criteria: string[] }, actorKind = "user") {
  if (!body?.reason || body.reason.length > 4000) throw new AppError("INVALID_INPUT", "reason is required (max 4000 chars)");
  const [j] = await sql`select j.buyer_id, a.max_revisions, (select count(*)::int from revision_requests r where r.job_id = j.id) as used,
      (select max(delivery_number) from job_deliveries d where d.job_id = j.id) as latest, v.specification_json
    from jobs j join job_agreements a on a.job_id = j.id join service_spec_versions v on v.id = j.service_version_id where j.id = ${jobId}`;
  if (!j) throw new AppError("JOB_NOT_FOUND", "Job not found", 404);
  if (j.buyer_id !== buyerId) throw new AppError("UNAUTHORIZED_OPERATION", "Only the buyer can request a revision", 403);
  // Application-level limit (the contract enforces the same limit independently).
  if (j.used >= j.max_revisions) throw new AppError("REVISION_LIMIT", "No revisions remaining", 409);
  const ids = new Set((j.specification_json as ServiceSpec).acceptance_criteria.map((c) => c.criterion_id));
  const unmet = (body.unmet_criteria ?? []).filter((c) => ids.has(c));
  if (!unmet.length) throw new AppError("INVALID_INPUT", "Name at least one unmet acceptance criterion");
  const reasonHash = hashDocument({ reason: body.reason, unmet_criteria: unmet }).hash;
  return runContractCall(jobId, buyerId, { method: "request_revision", reason_hash: reasonHash }, async (q, { epoch, next }) => {
    await q`insert into revision_requests (id, job_id, delivery_number, reason, unmet_criteria, reason_hash, requested_epoch, revision_deadline_epoch)
      values (${newId("rev")}, ${jobId}, ${j.latest}, ${body.reason}, ${q.json(unmet)}, ${reasonHash}, ${epoch}, ${next.revision_deadline})`;
  }, actorKind);
}

export const approveDelivery = (buyerId: string, jobId: string, deliveryNumber: number, actorKind = "user") =>
  runContractCall(jobId, buyerId, { method: "approve", delivery_number: deliveryNumber }, undefined, actorKind);
export const claimReviewTimeout = (providerId: string, jobId: string) => runContractCall(jobId, providerId, { method: "claim_review_timeout" });
export const claimRefund = (buyerId: string, jobId: string) => runContractCall(jobId, buyerId, { method: "claim_refund" });

export async function getJob(jobId: string, viewerId: string | null) {
  const [j] = await sql`select j.*, a.agreement_json, a.inputs_json, a.funded_epoch, a.delivery_deadline_epoch,
      a.delivery_window_epochs, a.review_window_epochs, a.revision_window_epochs, a.max_revisions,
      v.version as service_version, v.specification_hash, v.specification_json, u1.display_name as buyer_name, u2.display_name as provider_name
    from jobs j join job_agreements a on a.job_id = j.id join service_spec_versions v on v.id = j.service_version_id
    join users u1 on u1.id = j.buyer_id join users u2 on u2.id = j.provider_id where j.id = ${jobId}`;
  if (!j) throw new AppError("JOB_NOT_FOUND", "Job not found", 404);
  const isParty = viewerId === j.buyer_id || viewerId === j.provider_id;
  if (!isParty) throw new AppError("UNAUTHORIZED_OPERATION", "Only the buyer and provider can view this job", 403);
  const deliveries = await sql`select d.id, d.delivery_number, d.description, d.evidence_commitment, d.submitted_epoch, d.review_deadline_epoch, d.submitted_at,
      coalesce(json_agg(json_build_object('output_name', e.output_name, 'file_id', e.file_id, 'url', e.storage_reference, 'sha256', e.content_hash, 'metadata', e.metadata_json)) filter (where e.id is not null), '[]') as evidence
    from job_deliveries d left join job_evidence e on e.delivery_id = d.id where d.job_id = ${jobId} group by d.id order by d.delivery_number`;
  const [revision] = await sql`select delivery_number, reason, unmet_criteria, reason_hash, requested_epoch, revision_deadline_epoch, created_at from revision_requests where job_id = ${jobId}`;
  const events = await sql`select event_type, actor_id, actor_kind, previous_status, new_status, epoch, transaction_id, event_data, created_at from job_events where job_id = ${jobId} order by id`;
  const transactions = await sql`select transaction_id, transaction_type, network, status, submitted_at, confirmed_at from chain_transactions where job_id = ${jobId} order by submitted_at`;
  const [completion] = await sql`select id, outcome from completion_records where job_id = ${jobId}`;
  const sim = j.sim_state ? deserializeSim(j.sim_state) : null;
  const epoch = j.network === "simulation" ? await currentEpoch("simulation", await groupOf(j.buyer_id)) : null;
  return {
    job_id: j.id,
    network: j.network,
    network_label: NETWORKS[j.network as keyof typeof NETWORKS]?.label,
    status: j.status,
    derived_status: sim && epoch !== null ? derivedStatus(sim, epoch) : j.status,
    viewer_role: viewerId === j.buyer_id ? "buyer" : "provider",
    buyer: { id: j.buyer_id, display_name: j.buyer_name },
    provider: { id: j.provider_id, display_name: j.provider_name },
    service: { service_id: j.service_id, version: j.service_version, specification_hash: j.specification_hash, name: (j.specification_json as ServiceSpec).name },
    acceptance_criteria: (j.specification_json as ServiceSpec).acceptance_criteria,
    outputs: (j.specification_json as ServiceSpec).outputs.map((o) => ({ name: o.name, description: o.description, format: o.format })),
    amount: String(j.amount),
    asset_id: j.asset_id,
    agreement_hash: j.agreement_hash,
    agreement: j.agreement_json,
    inputs: j.inputs_json,
    contract_component_address: j.contract_component_address,
    current_epoch: epoch,
    contract: sim
      ? {
          state: sim.state,
          funded_epoch: sim.funded_epoch,
          delivery_deadline: sim.delivery_deadline,
          review_deadline: sim.review_deadline || null,
          revision_deadline: sim.revision_deadline || null,
          revisions_used: sim.revisions_used,
          delivery_number: sim.delivery_number,
          vault: sim.vault.toString(),
          paid_to: sim.paid_to,
        }
      : null,
    windows: { delivery: j.delivery_window_epochs, review: j.review_window_epochs, revision: j.revision_window_epochs },
    max_revisions: j.max_revisions,
    deliveries,
    revision: revision ?? null,
    events,
    transactions,
    completion_record_id: completion?.id ?? null,
    simulated: j.network === "simulation",
  };
}

export async function listJobs(viewerId: string, opts: { role?: "buyer" | "provider"; status?: string; limit?: number }) {
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 100);
  return sql`select j.id as job_id, j.status, j.network, j.amount::text as amount, j.asset_id, j.created_at, j.updated_at,
      v.name as service_name, v.version as service_version, j.buyer_id, j.provider_id,
      case when j.buyer_id = ${viewerId} then 'buyer' else 'provider' end as viewer_role
    from jobs j join service_spec_versions v on v.id = j.service_version_id
    where (j.buyer_id = ${viewerId} or j.provider_id = ${viewerId})
      ${opts.role === "buyer" ? sql`and j.buyer_id = ${viewerId}` : opts.role === "provider" ? sql`and j.provider_id = ${viewerId}` : sql``}
      ${opts.status ? sql`and j.status = ${opts.status}` : sql``}
    order by j.updated_at desc limit ${limit}`;
}

// ------------------------------------------------------------------------------------------------
// Completion records and independent verification
// ------------------------------------------------------------------------------------------------

export async function getCompletionRecord(id: string) {
  const [c] = await sql`select c.*, u1.display_name as buyer_name, u2.display_name as provider_name from completion_records c
    join users u1 on u1.id = c.buyer_id join users u2 on u2.id = c.provider_id where c.id = ${id} or c.job_id = ${id}`;
  if (!c) throw new AppError("NOT_FOUND", "Completion record not found", 404);
  return c;
}

type Check = { check: string; result: "pass" | "fail" | "unavailable"; detail: string };

/** Recomputes every hash from stored source data. Public: reveals hashes and outcome, never inputs or files. */
export async function verifyCompletionRecord(id: string) {
  const c = await getCompletionRecord(id);
  const checks: Check[] = [];
  const [v] = await sql`select specification_json, canonical_json from service_spec_versions where service_id = ${c.service_id} and version = ${c.service_version}`;
  const specHash = v ? hashDocument(v.specification_json).hash : null;
  checks.push(
    !v
      ? { check: "service_spec_hash", result: "unavailable", detail: "Specification version not found" }
      : { check: "service_spec_hash", result: specHash === c.service_spec_hash ? "pass" : "fail", detail: `recomputed ${specHash}` },
  );
  const [a] = await sql`select agreement_json from job_agreements where job_id = ${c.job_id}`;
  const agrHash = hashDocument(a.agreement_json).hash;
  checks.push({ check: "agreement_hash", result: agrHash === c.agreement_hash ? "pass" : "fail", detail: `recomputed ${agrHash}` });
  const agreementSpec = (a.agreement_json as { service: { spec_hash: string } }).service.spec_hash;
  checks.push({ check: "agreement_references_spec", result: agreementSpec === c.service_spec_hash ? "pass" : "fail", detail: `agreement commits to spec ${agreementSpec}` });
  if (c.delivery_id) {
    const [d] = await sql`select delivery_number, evidence_commitment from job_deliveries where id = ${c.delivery_id}`;
    const ev = await sql`select e.output_name, f.sha256 as stored_sha, f.size_bytes, f.media_type, encode(sha256(f.content), 'hex') as recomputed
      from job_evidence e join stored_files f on f.id = e.file_id where e.delivery_id = ${c.delivery_id} order by e.created_at`;
    for (const e of ev) {
      checks.push({ check: `file_hash:${e.output_name}`, result: e.recomputed === e.stored_sha ? "pass" : "fail", detail: `SHA-256 of stored bytes ${e.recomputed}` });
    }
    const commitment = hashDocument({
      schema: "ootle-bazaar/delivery-evidence/v1",
      job_id: c.job_id,
      delivery_number: d.delivery_number,
      evidence: ev.map((e) => ({ output_name: e.output_name, sha256: e.recomputed, size_bytes: e.size_bytes, media_type: e.media_type })),
    }).hash;
    checks.push({ check: "evidence_commitment", result: commitment === c.evidence_hash ? "pass" : "fail", detail: `recomputed ${commitment}` });
  } else {
    checks.push({ check: "evidence_commitment", result: "pass", detail: "No delivery for a refunded agreement (expected)" });
  }
  const [t] = await sql`select status, network from chain_transactions where transaction_id = ${c.settlement_transaction_id}`;
  checks.push(
    t?.status === "simulated"
      ? { check: "settlement_transaction", result: "unavailable", detail: "Simulation: no on-chain transaction exists. Outcome comes from the simulated contract." }
      : t?.status === "accepted"
        ? { check: "settlement_transaction", result: "pass", detail: `Accepted on ${t.network}` }
        : { check: "settlement_transaction", result: "unavailable", detail: "Settlement transaction not verified against an indexer" },
  );
  return {
    record: c,
    checks,
    summary: checks.some((x) => x.result === "fail") ? "failed" : checks.some((x) => x.result === "unavailable") ? "partially_verified" : "verified",
    note: "Hashes prove the stored data matches the commitments. They do not prove the work is correct, complete or high quality.",
  };
}

// ------------------------------------------------------------------------------------------------
// Profile, payout wallet and notifications
// ------------------------------------------------------------------------------------------------

export async function getMe(userId: string) {
  const user = await getUser(userId);
  const wallets = await sql`select network, account_address, wallet_type, created_at from wallets where user_id = ${userId} order by network`;
  return { user, wallets };
}

export async function updateProfile(userId: string, body: { display_name?: string; description?: string }) {
  const name = (body.display_name ?? "").trim();
  const desc = (body.description ?? "").trim();
  if (name.length < 2 || name.length > 60) throw new AppError("INVALID_INPUT", "Display name must be 2 to 60 characters", 422);
  if (desc.length > 500) throw new AppError("INVALID_INPUT", "Description must be at most 500 characters", 422);
  await sql`update users set display_name = ${name}, description = ${desc}, updated_at = now() where id = ${userId}`;
  return getMe(userId);
}

/**
 * Links a payout wallet reference (address only, never keys). Not proof of ownership:
 * ownership is proven at checkout, when the wallet itself signs the transaction.
 */
export async function linkWallet(userId: string, body: { network?: string; address?: string; account_component?: string }) {
  const network = body.network === "mainnet" ? "mainnet" : body.network === "esmeralda" ? "esmeralda" : null;
  if (!network) throw new AppError("INVALID_INPUT", "Network must be esmeralda or mainnet", 422);
  if ((await getUser(userId)).practice_group) throw new AppError("FORBIDDEN", "Practice accounts do not use real wallets. Sign in with your wallet to place real orders.", 403);
  const address = (body.address ?? "").trim();
  let key: string;
  try {
    const d = decodeOotleAddress(address);
    if (d.network !== network) throw new Error(`That address belongs to ${d.network}, not ${network}`);
    key = d.accountKey;
  } catch (e) {
    throw new AppError("INVALID_INPUT", `That is not a valid ${network} Ootle address: ${(e as Error).message}`, 422);
  }
  const component = (body.account_component ?? "").trim() || null;
  if (component && !/^component_[0-9a-f]{64}$/.test(component)) throw new AppError("INVALID_INPUT", "account_component must look like component_ followed by 64 hex characters", 422);
  const [taken] = await sql`select user_id from wallets where network = ${network} and public_key = ${key} and user_id <> ${userId}`;
  if (taken) throw new AppError("CONFLICT", "That wallet is already linked to another account", 409);
  await sql`update wallets set is_primary = false where user_id = ${userId} and network = ${network}`;
  await sql`insert into wallets (id, user_id, network, account_address, account_component, public_key, wallet_type, is_primary)
    values (${newId("wal")}, ${userId}, ${network}, ${address}, ${component}, ${key}, 'linked', true)
    on conflict (network, public_key) do update set account_address = excluded.account_address, account_component = excluded.account_component, is_primary = true`;
  return getMe(userId);
}

const NOTE_TEXT: Record<string, (role: string) => string> = {
  AgreementFunded: (r) => (r === "provider" ? "New order: payment is secured. You can start." : "Your payment is secured."),
  DeliverySubmitted: (r) => (r === "buyer" ? "A delivery is ready for your review." : "Delivery submitted."),
  RevisionRequested: (r) => (r === "provider" ? "The buyer requested a revision." : "Revision requested."),
  AgreementReleased: (r) => (r === "provider" ? "Approved. Payment released to you." : "You approved the delivery."),
  ReviewTimeoutSettled: (r) => (r === "buyer" ? "Your review window ended and the provider was paid." : "Review window ended. Payment released to you."),
  AgreementRefunded: (r) => (r === "buyer" ? "You were refunded." : "The order was refunded to the buyer."),
};

export async function notifications(userId: string) {
  const [u] = await sql`select notifications_seen_at from users where id = ${userId}`;
  const rows = await sql`
    select e.id, e.job_id, e.event_type, e.created_at, v.name as service_name,
      case when j.buyer_id = ${userId} then 'buyer' else 'provider' end as role
    from job_events e join jobs j on j.id = e.job_id join service_spec_versions v on v.id = j.service_version_id
    where (j.buyer_id = ${userId} or j.provider_id = ${userId}) and coalesce(e.actor_id, '') <> ${userId} and e.event_type <> 'job_created'
    order by e.id desc limit 30`;
  const items = rows.map((r) => ({
    id: String(r.id), job_id: r.job_id, service_name: r.service_name, created_at: r.created_at,
    text: NOTE_TEXT[r.event_type]?.(r.role) ?? r.event_type,
    unread: new Date(r.created_at) > new Date(u?.notifications_seen_at ?? 0),
  }));
  return { unread: items.filter((i) => i.unread).length, items };
}

export async function markNotificationsSeen(userId: string) {
  await sql`update users set notifications_seen_at = now() where id = ${userId}`;
  return { ok: true };
}

// ------------------------------------------------------------------------------------------------
// Idempotency: a repeated POST with the same Idempotency-Key replays the first response.
// ------------------------------------------------------------------------------------------------

export async function idempotentReplay(actorId: string, key: string, route: string) {
  const [r] = await sql`select route, status, response from idempotency_keys where actor_id = ${actorId} and key = ${key}`;
  if (!r) return null;
  if (r.route !== route) throw new AppError("IDEMPOTENCY_KEY_REUSED", "This Idempotency-Key was used for a different request", 422);
  return { status: r.status as number, response: r.response };
}

export async function idempotentStore(actorId: string, key: string, route: string, status: number, response: unknown) {
  await sql`insert into idempotency_keys (key, actor_id, route, status, response) values (${key}, ${actorId}, ${route}, ${status}, ${sql.json(response as never)})
    on conflict do nothing`;
}
