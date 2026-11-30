/**
 * Agent access. Owners issue keys with explicit scopes. Only a SHA-256 of the key is stored.
 * Agents never receive wallet keys. Read scopes are separate from transaction scopes, and
 * job creation is bounded by an owner-set spending limit (integer base units).
 */
import { randomBytes } from "node:crypto";
import { sql } from "./db";
import { sha256Hex } from "@/lib/canonical";
import { AppError } from "./bazaar";

export const READ_SCOPES = ["services:read", "jobs:read", "records:read"] as const;
export const TX_SCOPES = ["jobs:prepare", "jobs:create", "jobs:revise", "jobs:approve"] as const;
export const ALL_SCOPES = [...READ_SCOPES, ...TX_SCOPES] as const;
export type Scope = (typeof ALL_SCOPES)[number];

export async function issueAgentKey(ownerId: string, label: string, scopes: string[], spendingLimit: string, days = 7) {
  const bad = scopes.filter((s) => !(ALL_SCOPES as readonly string[]).includes(s));
  if (bad.length) throw new AppError("INVALID_INPUT", `Unknown scopes: ${bad.join(", ")}`);
  if (!/^(0|[1-9][0-9]{0,30})$/.test(spendingLimit)) throw new AppError("INVALID_INPUT", "spending_limit must be integer base units");
  if (!label || label.length > 80) throw new AppError("INVALID_INPUT", "label required (max 80 chars)");
  const key = "obz_" + randomBytes(24).toString("base64url");
  const id = "agk_" + randomBytes(9).toString("base64url");
  await sql`insert into agent_keys (id, owner_user_id, label, key_hash, scopes, spending_limit, expires_at)
    values (${id}, ${ownerId}, ${label}, ${sha256Hex(key)}, ${scopes}, ${spendingLimit}, now() + ${days + " days"}::interval)`;
  return { id, key, scopes, spending_limit: spendingLimit, note: "Shown once. Store it securely. It grants no wallet access." };
}

export async function listAgentKeys(ownerId: string) {
  return sql`select id, label, scopes, spending_limit::text, status, created_at, expires_at from agent_keys where owner_user_id = ${ownerId} order by created_at desc`;
}

export async function revokeAgentKey(ownerId: string, id: string) {
  const r = await sql`update agent_keys set status = 'revoked' where id = ${id} and owner_user_id = ${ownerId} returning id`;
  if (!r.length) throw new AppError("NOT_FOUND", "Key not found", 404);
  return { id, status: "revoked" };
}

export interface AgentPrincipal {
  keyId: string;
  ownerId: string;
  scopes: string[];
  spendingLimit: bigint;
}

export async function resolveAgentKey(key: string): Promise<AgentPrincipal | null> {
  const [k] = await sql`select id, owner_user_id, scopes, spending_limit::text as limit from agent_keys
    where key_hash = ${sha256Hex(key)} and status = 'active' and expires_at > now()`;
  if (!k) return null;
  return { keyId: k.id, ownerId: k.owner_user_id, scopes: k.scopes, spendingLimit: BigInt(k.limit) };
}

export function requireScope(p: AgentPrincipal, scope: Scope) {
  if (!p.scopes.includes(scope)) throw new AppError("INSUFFICIENT_PERMISSIONS", `Agent key lacks scope ${scope}`, 403);
}

export async function audit(p: AgentPrincipal, operation: string, permission: string, result: string, jobId?: string) {
  await sql`insert into agent_audit (agent_key_id, owner_user_id, operation, permission_used, job_id, result)
    values (${p.keyId}, ${p.ownerId}, ${operation}, ${permission}, ${jobId ?? null}, ${result.slice(0, 200)})`;
}
