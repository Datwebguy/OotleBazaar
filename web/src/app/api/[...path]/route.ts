/**
 * REST API. One router, thin handlers: every handler calls src/server/bazaar.ts.
 *
 * Identity (MVP limitation, documented): the web demo uses demo personas selected with a cookie;
 * there is no password or wallet login yet. Agents authenticate with owner-issued bearer keys.
 */
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import * as B from "@/server/bazaar";
import { issueAgentKey, listAgentKeys, revokeAgentKey, resolveAgentKey, requireScope, audit, AgentPrincipal } from "@/server/agents";
import { handleMcp } from "@/server/mcp";
import { validateInputs } from "@/lib/spec";
import { OPENAPI } from "@/server/openapi";
import { rateLimit } from "@/server/rateLimit";
import { readSession, signSession, SESSION_COOKIE } from "@/server/session";


type Ctx = { req: NextRequest; params: string[]; body: any; actor: string | null; agent: AgentPrincipal | null };

const json = (data: unknown, status = 200) =>
  new NextResponse(JSON.stringify(data, (_k, v) => (typeof v === "bigint" ? v.toString() : v)), { status, headers: { "content-type": "application/json" } });

function needUser(c: Ctx): string {
  const id = c.agent?.ownerId ?? c.actor;
  if (!id) throw new B.AppError("UNAUTHENTICATED", "Sign in first (POST /api/session) or use an agent key", 401);
  return id;
}
/** Browser-only actions (publishing, delivery, timeout/refund claims, key management) are not exposed to agent keys. */
function needHuman(c: Ctx): string {
  if (c.agent) throw new B.AppError("INSUFFICIENT_PERMISSIONS", "This operation is not available to agent keys", 403);
  return needUser(c);
}
function scope(c: Ctx, s: Parameters<typeof requireScope>[1]) {
  if (c.agent) requireScope(c.agent, s);
}

type Handler = (c: Ctx) => Promise<unknown>;
const routes: [string, string, Handler][] = [
  ["GET", "openapi.json", async () => OPENAPI],
  ["GET", "session", async (c) => {
    const actor = c.actor ? await B.getUser(c.actor).catch(() => null) : null;
    return { actor, practice: !!actor?.practice_group, personas: actor ? await B.practicePersonas(actor.id) : [] };
  }],
  ["GET", "services", async (c) => {
    scope(c, "services:read");
    const p = c.req.nextUrl.searchParams;
    return B.searchServices({ viewer_id: c.agent?.ownerId ?? c.actor, q: p.get("q") ?? undefined, category: p.get("category") ?? undefined, provider_id: p.get("provider_id") ?? undefined, page: Number(p.get("page") ?? 1), limit: Number(p.get("limit") ?? 20) });
  }],
  ["POST", "services", async (c) => B.publishService(needHuman(c), c.body?.specification)],
  ["GET", "services/:id", async (c) => { scope(c, "services:read"); return B.getService(c.params[1]); }],
  ["GET", "services/:id/versions/:v", async (c) => { scope(c, "services:read"); return B.getService(c.params[1], Number(c.params[3])); }],
  ["POST", "services/:id/retire", async (c) => B.retireService(needHuman(c), c.params[1])],
  ["POST", "services/:id/versions", async (c) => B.publishVersion(needHuman(c), c.params[1], c.body?.specification)],
  ["POST", "services/:id/validate-inputs", async (c) => {
    scope(c, "services:read");
    const s = await B.getService(c.params[1], c.body?.version);
    return validateInputs(s.specification, c.body?.inputs ?? {});
  }],
  ["GET", "providers/:id", async (c) => B.providerProfile(c.params[1])],
  ["GET", "providers/:id/history", async (c) => { scope(c, "records:read"); return B.providerHistory(c.params[1]); }],
  ["POST", "jobs/prepare", async (c) => { scope(c, "jobs:prepare"); return B.prepareJob(needUser(c), c.body?.service_id, Number(c.body?.version), c.body?.inputs ?? {}, c.body?.network ?? "simulation"); }],
  ["POST", "jobs", async (c) => {
    scope(c, "jobs:create");
    if (c.agent) {
      const amount = BigInt(c.body?.prepared?.agreement?.price?.amount ?? "0");
      if (amount > c.agent.spendingLimit) throw new B.AppError("INSUFFICIENT_PERMISSIONS", "Price exceeds the owner's agent spending limit", 403);
    }
    return B.createJob(needUser(c), c.body?.prepared, c.body?.inputs ?? {}, c.agent ? "agent" : "api");
  }],
  ["POST", "jobs/:id/transactions", async (c) => {
    const action = String(c.body?.action ?? "");
    if (action === "submit_delivery" || action === "claim_review_timeout") needHuman(c);
    scope(c, action === "request_revision" ? "jobs:revise" : "jobs:approve");
    return B.recordLiveTransaction(needUser(c), c.params[1], c.body ?? {});
  }],
  ["POST", "jobs/:id/wallet-request", async (c) => {
    const action = String(c.body?.action ?? "");
    // Delivering is a browser-only action, like on the practice ledger; agents may only approve or revise within their scopes.
    if (action === "submit_delivery" || action === "claim_review_timeout") needHuman(c);
    scope(c, action === "request_revision" ? "jobs:revise" : "jobs:approve");
    return B.walletRequest(needUser(c), c.params[1], c.body ?? {});
  }],
  ["GET", "jobs", async (c) => {
    scope(c, "jobs:read");
    const p = c.req.nextUrl.searchParams;
    return { results: await B.listJobs(needUser(c), { role: (p.get("role") as "buyer" | "provider") ?? undefined, status: p.get("status") ?? undefined }) };
  }],
  ["GET", "jobs/:id", async (c) => { scope(c, "jobs:read"); return B.getJob(c.params[1], needUser(c)); }],
  ["GET", "jobs/:id/deliveries", async (c) => { scope(c, "jobs:read"); return { deliveries: (await B.getJob(c.params[1], needUser(c))).deliveries }; }],
  ["POST", "jobs/:id/deliveries", async (c) => B.submitDelivery(needHuman(c), c.params[1], c.body)],
  ["POST", "jobs/:id/revisions", async (c) => { scope(c, "jobs:revise"); return B.requestRevision(needUser(c), c.params[1], c.body, c.agent ? "agent" : "user"); }],
  ["POST", "jobs/:id/approve", async (c) => { scope(c, "jobs:approve"); return B.approveDelivery(needUser(c), c.params[1], Number(c.body?.delivery_number), c.agent ? "agent" : "user"); }],
  ["POST", "jobs/:id/claim-timeout", async (c) => B.claimReviewTimeout(needHuman(c), c.params[1])],
  ["POST", "jobs/:id/refund", async (c) => B.claimRefund(needHuman(c), c.params[1])],
  ["GET", "completions/:id", async (c) => { scope(c, "records:read"); return B.getCompletionRecord(c.params[1]); }],
  ["GET", "completions/:id/verify", async (c) => { scope(c, "records:read"); return B.verifyCompletionRecord(c.params[1]); }],
  ["GET", "sim/clock", async (c) => ({ network: "simulation", epoch: await B.currentEpoch("simulation", (await B.getUser(needUser(c))).practice_group), note: "Practice epochs (1 epoch = 1 practice hour). Not real time." })],
  ["POST", "sim/clock", async (c) => ({ epoch: await B.advanceSimClock(needHuman(c), Number(c.body?.epochs)) })],
  ["GET", "me", async (c) => B.getMe(needHuman(c))],
  ["POST", "me/profile", async (c) => B.updateProfile(needHuman(c), c.body ?? {})],
  ["POST", "me/wallet", async (c) => B.linkWallet(needHuman(c), c.body ?? {})],
  ["GET", "notifications", async (c) => B.notifications(needUser(c))],
  ["POST", "notifications/seen", async (c) => B.markNotificationsSeen(needUser(c))],
  ["GET", "agent-keys", async (c) => ({ keys: await listAgentKeys(needHuman(c)) })],
  ["POST", "agent-keys", async (c) => issueAgentKey(needHuman(c), c.body?.label, c.body?.scopes ?? [], String(c.body?.spending_limit ?? "0"), Number(c.body?.days ?? 7))],
  ["POST", "agent-keys/:id/revoke", async (c) => revokeAgentKey(needHuman(c), c.params[1])],
];

function match(method: string, path: string[]) {
  for (const [m, pattern, h] of routes) {
    if (m !== method) continue;
    const parts = pattern.split("/");
    if (parts.length !== path.length) continue;
    if (parts.every((p, i) => p.startsWith(":") || p === path[i])) return h;
  }
  return null;
}

async function handle(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path;
  try {
    // Rate limits: per client address, stricter for writes and uploads.
    const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
    const isWrite = req.method !== "GET";
    const rl = rateLimit(`${ip}:${path[0] === "files" && isWrite ? "upload" : isWrite ? "write" : "read"}`, path[0] === "files" && isWrite ? 30 : isWrite ? 120 : 600, 60_000);
    if (!rl.ok) {
      const r = json({ error: { code: "RATE_LIMITED", message: "Too many requests. Please wait a moment and try again.", details: [] } }, 429);
      r.headers.set("retry-after", String(rl.retryAfter));
      return r;
    }
    await B.init();
    // Sessions. Cookies are signed; a user id alone proves nothing.
    const setSession = (res: NextResponse, userId: string, ttlMs: number) =>
      res.cookies.set(SESSION_COOKIE, signSession(userId, ttlMs), { httpOnly: true, sameSite: "lax", path: "/", maxAge: Math.floor(ttlMs / 1000), secure: process.env.NODE_ENV === "production" });
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
    if (path[0] === "session" && req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      const current = readSession((await cookies()).get(SESSION_COOKIE)?.value);
      if (body.practice === true) {
        const p = await B.startPractice();
        const res = json({ ok: true, actor: p.buyer_id });
        setSession(res, p.buyer_id, 24 * 3600_000);
        return res;
      }
      if (body.persona === "buyer" || body.persona === "provider") {
        if (!current) throw new B.AppError("UNAUTHENTICATED", "Start practice mode first", 401);
        const mine = (await B.practicePersonas(current)) as { id: string; role: string }[];
        const target = mine.find((x) => x.role === body.persona);
        if (!target) throw new B.AppError("FORBIDDEN", "Only practice accounts can switch roles", 403);
        const res = json({ ok: true, actor: target.id });
        setSession(res, target.id, 24 * 3600_000);
        return res;
      }
      throw new B.AppError("INVALID_INPUT", "Start practice mode with {practice:true}, or sign in with a wallet", 422);
    }
    if (path[0] === "auth" && path[1] === "challenge" && req.method === "POST") {
      return json(await B.newSignInChallenge(host, `${req.headers.get("x-forwarded-proto") ?? "http"}://${host}`));
    }
    if (path[0] === "auth" && path[1] === "verify" && req.method === "POST") {
      const r = await B.signInWithWallet(host, await req.json().catch(() => ({})));
      const res = json({ ok: true, actor: r.user_id, created: r.created });
      setSession(res, r.user_id, 7 * 24 * 3600_000);
      return res;
    }
    if (path[0] === "auth" && path[1] === "logout" && req.method === "POST") {
      const res = json({ ok: true });
      res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0, secure: process.env.NODE_ENV === "production" });
      return res;
    }
    const auth = req.headers.get("authorization");
    let agent: AgentPrincipal | null = null;
    if (auth?.startsWith("Bearer ")) {
      agent = await resolveAgentKey(auth.slice(7));
      if (!agent) throw new B.AppError("UNAUTHENTICATED", "Invalid, revoked or expired agent key", 401);
    }
    // MCP endpoint
    if (path[0] === "mcp") {
      if (!agent) throw new B.AppError("UNAUTHENTICATED", "MCP requires an agent key (Authorization: Bearer obz_...)", 401);
      if (req.method !== "POST") return json({ error: { code: "METHOD_NOT_ALLOWED", message: "POST JSON-RPC 2.0 messages" } }, 405);
      const out = await handleMcp(agent, await req.json());
      return out ? json(out) : new NextResponse(null, { status: 202 });
    }
    // Files
    if (path[0] === "files") {
      const actor = agent ? null : readSession((await cookies()).get(SESSION_COOKIE)?.value);
      if (req.method === "POST" && path.length === 1) {
        if (!actor) throw new B.AppError("UNAUTHENTICATED", "Sign in first", 401);
        const form = await req.formData();
        const file = form.get("file");
        if (!(file instanceof File)) throw new B.AppError("INVALID_INPUT", "multipart field 'file' required");
        const type = file.type || (file.name.endsWith(".csv") ? "text/csv" : file.name.endsWith(".md") ? "text/markdown" : "text/plain");
        return json(await B.storeFile(actor, file.name, type, new Uint8Array(await file.arrayBuffer())), 201);
      }
      if (req.method === "GET" && path.length === 2) {
        const viewer = agent?.ownerId ?? actor;
        const f = await B.readFile(path[1], viewer);
        return new NextResponse(new Uint8Array(f.content), {
          headers: {
            "content-type": f.media_type + "; charset=utf-8",
            "content-disposition": `attachment; filename="${f.file_name}"`,
            "x-content-sha256": f.sha256,
            "x-content-type-options": "nosniff",
          },
        });
      }
    }
    const h = match(req.method, path);
    if (!h) throw new B.AppError("NOT_FOUND", `No route ${req.method} /api/${path.join("/")}`, 404);
    const body = req.method === "POST" ? await req.json().catch(() => { throw new B.AppError("INVALID_INPUT", "Body must be JSON"); }) : undefined;
    const actor = agent ? null : readSession((await cookies()).get(SESSION_COOKIE)?.value);
    // Idempotency for job actions: a retried request with the same key replays the first result.
    const idemKey = req.headers.get("idempotency-key");
    const principal = agent?.ownerId ?? actor;
    const route = `${req.method} /api/${path.join("/")}`;
    if (idemKey && principal && req.method === "POST" && path[0] === "jobs") {
      if (!/^[A-Za-z0-9_-]{8,100}$/.test(idemKey)) throw new B.AppError("INVALID_INPUT", "Idempotency-Key must be 8-100 characters of letters, digits, - or _");
      const prior = await B.idempotentReplay(principal, idemKey, route);
      if (prior) return json(prior.response, prior.status);
      const result = await h({ req, params: path, body, actor, agent });
      await B.idempotentStore(principal, idemKey, route, 200, JSON.parse(JSON.stringify(result, (_k, v) => (typeof v === "bigint" ? v.toString() : v))));
      if (agent) await audit(agent, route, "rest", "ok", path[1]);
      return json(result);
    }
    const result = await h({ req, params: path, body, actor, agent });
    if (agent) await audit(agent, `${req.method} /api/${path.join("/")}`, "rest", "ok", path[0] === "jobs" ? path[1] : undefined);
    return json(result, req.method === "POST" ? 200 : 200);
  } catch (e) {
    if (e instanceof B.AppError) return json({ error: { code: e.code, message: e.message, details: e.details } }, e.status);
    console.error(e);
    return json({ error: { code: "INTERNAL", message: "Internal error", details: [] } }, 500);
  }
}

export { handle as GET, handle as POST };
