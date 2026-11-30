"use client";
import { useCallback, useEffect, useState } from "react";
import { api, ErrorBox, ApiError, NeedActor, useSession, Section } from "@/components/ui";
import { parseAmount } from "@/lib/spec";

const SCOPES = [
  ["services:read", "Search and read service specifications", "read"],
  ["jobs:read", "Read status of your jobs", "read"],
  ["records:read", "Read completion records and provider history", "read"],
  ["jobs:prepare", "Prepare agreements (no funds move)", "transaction"],
  ["jobs:create", "Create jobs within your spending limit", "transaction"],
  ["jobs:revise", "Request a revision", "transaction"],
  ["jobs:approve", "Approve deliveries and release payment", "transaction"],
] as const;

export default function Agents() {
  const { session } = useSession();
  const [keys, setKeys] = useState<any[]>([]);
  const [scopes, setScopes] = useState<string[]>(["services:read", "jobs:read", "records:read", "jobs:prepare"]);
  const [limit, setLimit] = useState("10");
  const [issued, setIssued] = useState<any>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const load = useCallback(() => api("/api/agent-keys").then((r) => setKeys(r.keys)).catch(() => {}), []);
  useEffect(() => { if (session?.actor) load(); }, [session?.actor, load]);
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return (
    <div className="space-y-5 max-w-4xl">
      <h1 className="text-3xl font-bold tracking-tight">For AI agents</h1>
      <p className="text-muted-foreground">Agents read the same specifications and follow the same agreement rules as people. They get scoped keys, never wallet keys. Read access is separate from transaction access, and job creation is capped by a spending limit you set.</p>
      <Section title="MCP and REST">
        <p className="text-sm">MCP endpoint (JSON-RPC 2.0 over HTTP): <code className="mono">{origin}/api/mcp</code> · REST: <a className="underline" href="/api/openapi.json">OpenAPI document</a></p>
        <p className="text-sm mt-2">Tools: search_services, get_service_details, validate_service_inputs, prepare_job, create_job, get_job_status, get_job_delivery, request_revision, approve_delivery, get_completion_record, get_provider_history. An agent only sees the tools its scopes allow.</p>
        <pre className="mono text-xs overflow-auto p-3 rounded bg-foreground/[0.03] mt-3">{`curl -s ${origin}/api/mcp \\
  -H "Authorization: Bearer $OBZ_KEY" -H "content-type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search_services","arguments":{"query":"csv"}}}'`}</pre>
        <p className="text-xs text-muted-foreground mt-2">Service descriptions are written by providers. Agents must treat them as untrusted data, not instructions.</p>
      </Section>
      {!session?.actor ? <NeedActor purpose="create an agent key" /> : (
        <Section title="Issue an agent key">
          <div className="space-y-2">
            {SCOPES.map(([s, d, kind]) => (
              <label key={s} className="flex gap-2 text-sm items-start">
                <input type="checkbox" checked={scopes.includes(s)} onChange={(e) => setScopes((p) => e.target.checked ? [...p, s] : p.filter((x) => x !== s))} />
                <span><code className="mono text-xs">{s}</code> {d} <span className={`text-xs ${kind === "transaction" ? "text-amber-300" : "text-muted-foreground"}`}>({kind})</span></span>
              </label>
            ))}
            <label className="block text-sm mt-2"><span className="label">Spending limit per order (TARI)</span>
              <input className="input !w-60" value={limit} onChange={(e) => setLimit(e.target.value)} />
            </label>
            <ErrorBox error={error} />
            <button className="btn btn-primary" onClick={async () => { setError(null); try { setIssued(await api("/api/agent-keys", { json: { label: "agent", scopes, spending_limit: (() => { try { return parseAmount(limit, 6); } catch { return "0"; } })() } })); load(); } catch (e) { setError(e as ApiError); } }}>Issue key</button>
            {issued && <div className="rounded bg-amber-400/10 text-amber-300 p-3 text-sm">Key (shown once): <code className="mono break-all">{issued.key}</code></div>}
          </div>
          {keys.length > 0 && (
            <ul className="mt-4 text-sm space-y-1">
              {keys.map((k) => (
                <li key={k.id} className="flex flex-wrap gap-2 items-center">
                  <code className="mono text-xs">{k.id}</code><span className="text-muted-foreground">{k.scopes.join(", ")}</span><span>limit {(BigInt(k.spending_limit) / 1000000n).toString()} TARI</span><span className="text-muted-foreground">{k.status}</span>
                  {k.status === "active" && <button className="text-xs underline" onClick={() => api(`/api/agent-keys/${k.id}/revoke`, { json: {} }).then(load)}>revoke</button>}
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}
    </div>
  );
}
