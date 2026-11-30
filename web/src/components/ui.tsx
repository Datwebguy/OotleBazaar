"use client";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from "react";
import { formatAmount } from "@/lib/spec";
import { NETWORKS, approxDuration } from "@/lib/network";

export type ApiError = { code: string; message: string; details?: unknown[] };

export async function api<T = any>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(path, {
    ...init,
    method: init?.method ?? (init?.json !== undefined ? "POST" : "GET"),
    headers: init?.json !== undefined ? { "content-type": "application/json" } : init?.headers,
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({ error: { code: "BAD_RESPONSE", message: `HTTP ${res.status}` } }));
  if (!res.ok) throw data.error as ApiError;
  return data as T;
}

export async function upload(file: File) {
  const fd = new FormData();
  fd.append("file", file);
  return api<{ id: string; url: string; sha256: string; media_type: string; size_bytes: number; file_name: string }>("/api/files", { method: "POST", body: fd });
}

type Session = { actor: { id: string; display_name: string } | null; users: { id: string; display_name: string }[] };
const SessionCtx = createContext<{ session: Session | null; setActor: (id: string) => Promise<void>; reload: () => void }>({
  session: null,
  setActor: async () => {},
  reload: () => {},
});
export const useSession = () => useContext(SessionCtx);

export function Shell({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [tick, setTick] = useState(0);
  const load = useCallback(() => api<Session>("/api/session").then(setSession).catch(() => setSession({ actor: null, users: [] })), []);
  useEffect(() => { load(); }, [load, tick]);
  const setActor = async (id: string) => {
    await api("/api/session", { json: { user_id: id } });
    await load();
    window.dispatchEvent(new Event("bazaar:actor"));
  };
  return (
    <SessionCtx.Provider value={{ session, setActor, reload: () => setTick((t) => t + 1) }}>
      <div className="border-b border-line bg-warn-bg text-warn-ink text-sm">
        <div className="mx-auto max-w-6xl px-4 py-2">
          <strong>Simulation network.</strong> No funds move. Contract rules run in a simulator that mirrors the tested Ootle template;
          transaction ids start with <span className="mono">sim:</span>. Not deployed to Esmeralda or mainnet.
        </div>
      </div>
      <header className="border-b border-line bg-panel">
        <div className="mx-auto max-w-6xl px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link href="/" className="font-bold text-lg tracking-tight">Ootle Bazaar</Link>
          <nav className="flex flex-wrap gap-4 text-sm text-muted">
            <Link href="/" className="hover:text-ink">Services</Link>
            <Link href="/jobs" className="hover:text-ink">My jobs</Link>
            <Link href="/publish" className="hover:text-ink">Publish</Link>
            <Link href="/agents" className="hover:text-ink">Agents</Link>
            <Link href="/about" className="hover:text-ink">How it works</Link>
          </nav>
          <div className="ml-auto flex items-center gap-2 text-sm">
            <span className="text-muted">Acting as</span>
            <select
              className="input !w-auto !py-1"
              value={session?.actor?.id ?? ""}
              onChange={(e) => setActor(e.target.value)}
              aria-label="Demo identity"
            >
              <option value="" disabled>Choose demo identity</option>
              {session?.users.map((u) => <option key={u.id} value={u.id}>{u.display_name}</option>)}
            </select>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 flex-1">{children}</main>
      <footer className="border-t border-line text-xs text-muted">
        <div className="mx-auto max-w-6xl px-4 py-4 flex flex-wrap gap-4">
          <span>MIT licensed.</span>
          <a className="underline" href="/api/openapi.json">OpenAPI</a>
          <span>Hashes prove data matches a commitment. They do not prove work quality.</span>
        </div>
      </footer>
    </SessionCtx.Provider>
  );
}

export function useActorReload(fn: () => void) {
  useEffect(() => {
    window.addEventListener("bazaar:actor", fn);
    return () => window.removeEventListener("bazaar:actor", fn);
  }, [fn]);
}

export const money = (units: string, asset = "TARI", network = "simulation") => {
  const n = NETWORKS[network as keyof typeof NETWORKS] ?? NETWORKS.simulation;
  return formatAmount(units, n.paymentAsset.decimals, network === "simulation" ? `s${asset}` : asset);
};

export function EpochDeadline({ epoch, current, network = "simulation", label }: { epoch: number | null | undefined; current?: number | null; network?: string; label: string }) {
  if (!epoch) return null;
  const n = NETWORKS[network as keyof typeof NETWORKS] ?? NETWORKS.simulation;
  const left = current != null ? epoch - current : null;
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 py-1.5 border-b border-line last:border-0">
      <span className="text-muted text-sm">{label}</span>
      <span className="text-sm text-right">
        <span className="mono font-semibold">epoch {epoch}</span>
        {left !== null && (
          <span className={`ml-2 ${left < 0 ? "text-bad" : "text-muted"}`}>
            {left >= 0 ? `${left} epochs left (${approxDuration(Math.max(left, 1), n)})` : `passed ${-left} epochs ago`}
          </span>
        )}
      </span>
    </div>
  );
}

export function Hash({ value, label }: { value?: string | null; label?: string }) {
  const [copied, setCopied] = useState(false);
  if (!value) return <span className="text-muted">none</span>;
  return (
    <span className="inline-flex items-center gap-1 max-w-full">
      {label && <span className="text-muted text-xs mr-1">{label}</span>}
      <code className="mono text-xs break-all" title={value}>{value.length > 24 ? `${value.slice(0, 12)}…${value.slice(-8)}` : value}</code>
      <button
        type="button"
        className="text-xs text-muted underline"
        onClick={() => { navigator.clipboard?.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1200); }}
      >{copied ? "copied" : "copy"}</button>
    </span>
  );
}

const STATUS_STYLE: Record<string, string> = {
  funded: "bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-200",
  delivered: "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200",
  revision_requested: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  released: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  timeout_settled: "bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200",
  refunded: "bg-stone-200 text-stone-900 dark:bg-stone-800 dark:text-stone-200",
};
export function Status({ value }: { value: string }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[value] ?? "bg-stone-100 text-stone-800 dark:bg-stone-800 dark:text-stone-200"}`}>{value.replace(/_/g, " ")}</span>;
}

export function ErrorBox({ error }: { error: ApiError | null }) {
  if (!error) return null;
  return (
    <div className="card border-bad/40 p-3 text-sm text-bad" role="alert">
      <strong>{error.code}</strong>: {error.message}
      {Array.isArray(error.details) && error.details.length > 0 && (
        <ul className="list-disc ml-5 mt-1">{error.details.map((d, i) => <li key={i}>{typeof d === "string" ? d : JSON.stringify(d)}</li>)}</ul>
      )}
    </div>
  );
}

export function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="card p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-2 mb-3">
        <h2 className="font-semibold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function NeedActor() {
  const { session, setActor } = useSession();
  if (session?.actor) return null;
  return (
    <div className="card p-4 text-sm">
      Choose a demo identity to continue:{" "}
      {session?.users.map((u) => (
        <button key={u.id} className="btn ml-2 mt-2" onClick={() => setActor(u.id)}>{u.display_name}</button>
      ))}
    </div>
  );
}
