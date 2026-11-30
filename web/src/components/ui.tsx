"use client";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { formatAmount } from "@/lib/spec";
import { NETWORKS } from "@/lib/network";
import { connectWallet, WalletInfo } from "@/lib/wallet";

export type ApiError = { code: string; message: string; details?: unknown[] };

export async function api<T = any>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(path, {
    ...init,
    method: init?.method ?? (init?.json !== undefined ? "POST" : "GET"),
    headers: init?.json !== undefined ? { "content-type": "application/json" } : init?.headers,
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({ error: { code: "BAD_RESPONSE", message: `Request failed (${res.status})` } }));
  if (!res.ok) throw data.error as ApiError;
  return data as T;
}

export async function upload(file: File) {
  const fd = new FormData();
  fd.append("file", file);
  return api<{ id: string; url: string; sha256: string; media_type: string; size_bytes: number; file_name: string }>("/api/files", { method: "POST", body: fd });
}

// ------------------------------------------------------------------------------------------------
// Session
// ------------------------------------------------------------------------------------------------

type User = { id: string; display_name: string };
type Session = { actor: User | null; users: User[] };
const SessionCtx = createContext<{ session: Session | null; setActor: (id: string) => Promise<void>; wallet: WalletInfo | null; setWallet: (w: WalletInfo | null) => void }>({
  session: null,
  setActor: async () => {},
  wallet: null,
  setWallet: () => {},
});
export const useSession = () => useContext(SessionCtx);

export const SAMPLE_ROLES: Record<string, string> = { usr_bola: "Buyer", usr_chidi: "Buyer", usr_ada: "Provider" };

export function Shell({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const load = useCallback(() => api<Session>("/api/session").then(setSession).catch(() => setSession({ actor: null, users: [] })), []);
  useEffect(() => { load(); }, [load]);
  const setActor = async (id: string) => {
    await api("/api/session", { json: { user_id: id } });
    await load();
    window.dispatchEvent(new Event("bazaar:actor"));
  };
  return (
    <SessionCtx.Provider value={{ session, setActor, wallet, setWallet }}>
      <div className="bg-ink text-bg text-[13px]">
        <div className="mx-auto max-w-6xl px-4 py-1.5 flex flex-wrap gap-x-2">
          <span className="font-semibold">Preview</span>
          <span className="opacity-80">Payments run on a preview ledger while the agreement contract awaits publication on Tari Ootle. No real funds move.</span>
          <Link href="/about#status" className="underline opacity-80 hover:opacity-100">Status</Link>
        </div>
      </div>
      <header className="bg-panel/90 backdrop-blur border-b border-line sticky top-0 z-20">
        <div className="mx-auto max-w-6xl px-4 h-16 flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2 font-bold text-lg tracking-tight shrink-0">
            <Logo /> <span>Ootle Bazaar</span>
          </Link>
          <nav className="hidden md:flex gap-5 text-sm text-muted">
            <Link href="/explore" className="hover:text-ink">Explore</Link>
            <Link href="/publish" className="hover:text-ink">Sell a service</Link>
            <Link href="/agents" className="hover:text-ink">For AI agents</Link>
            <Link href="/about" className="hover:text-ink">How it works</Link>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {session?.actor && <Link href="/jobs" className="btn !py-1.5 hidden sm:inline-flex">My orders</Link>}
            <AccountMenu />
          </div>
        </div>
        <nav className="md:hidden border-t border-line px-4 py-2 flex gap-4 text-sm text-muted overflow-x-auto">
          <Link href="/explore">Explore</Link>
          <Link href="/jobs">My orders</Link>
          <Link href="/publish">Sell</Link>
          <Link href="/agents">Agents</Link>
          <Link href="/about">How it works</Link>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-8 flex-1">{children}</main>
      <footer className="border-t border-line text-sm text-muted">
        <div className="mx-auto max-w-6xl px-4 py-8 grid gap-6 sm:grid-cols-3">
          <div>
            <div className="flex items-center gap-2 font-semibold text-ink"><Logo /> Ootle Bazaar</div>
            <p className="mt-2 text-xs">Services as specifications. Payments held by an agreement contract on Tari Ootle. Open source, MIT.</p>
          </div>
          <div className="flex flex-col gap-1 text-xs">
            <Link href="/explore">Explore services</Link>
            <Link href="/publish">Sell a service</Link>
            <Link href="/agents">Agent access (MCP and REST)</Link>
          </div>
          <div className="flex flex-col gap-1 text-xs">
            <Link href="/about">How it works</Link>
            <a href="/api/openapi.json">API reference</a>
            <span>Fingerprints confirm files are unchanged. They do not judge the quality of work.</span>
          </div>
        </div>
      </footer>
    </SessionCtx.Provider>
  );
}

function Logo() {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--accent)" />
      <path d="M8 12h16l-1.6 11a2 2 0 0 1-2 1.7h-8.8a2 2 0 0 1-2-1.7z" fill="none" stroke="var(--accent-ink)" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M12 12a4 4 0 0 1 8 0" fill="none" stroke="var(--accent-ink)" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function AccountMenu() {
  const { session, setActor, wallet, setWallet } = useSession();
  const [open, setOpen] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  const actor = session?.actor;
  return (
    <div className="relative" ref={ref}>
      <button className={`btn ${actor ? "" : "btn-primary"} !py-1.5`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {actor ? <><Avatar name={actor.display_name} /> <span className="hidden sm:inline">{actor.display_name}</span></> : "Sign in"}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 card p-3 shadow-lg z-30 text-sm">
          <p className="label">Wallet</p>
          {wallet ? (
            <div className="rounded-lg border border-line p-2.5 mb-3">
              <div className="flex justify-between"><span className="font-medium">Sapient connected</span><span className="text-muted">{wallet.network}</span></div>
              <code className="mono text-xs break-all text-muted">{wallet.address}</code>
              <button className="text-xs underline mt-1" onClick={() => setWallet(null)}>Disconnect</button>
            </div>
          ) : (
            <>
              <button className="btn w-full justify-center mb-1" onClick={async () => {
                setWalletError(null);
                try { setWallet(await connectWallet()); } catch (e) { setWalletError((e as Error).message); }
              }}>Connect Sapient wallet</button>
              {walletError && <p className="text-xs text-bad mb-2">{walletError}</p>}
              <p className="text-xs text-muted mb-3">On-chain checkout opens once the agreement contract is published.</p>
            </>
          )}
          <p className="label">Try the marketplace with a sample account</p>
          <div className="space-y-1">
            {session?.users.filter((u) => SAMPLE_ROLES[u.id]).map((u) => (
              <button key={u.id} className={`w-full flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-bg text-left ${actor?.id === u.id ? "bg-bg" : ""}`}
                onClick={async () => { await setActor(u.id); setOpen(false); }}>
                <Avatar name={u.display_name} />
                <span className="flex-1">{u.display_name}</span>
                <span className="text-xs text-muted">{SAMPLE_ROLES[u.id]}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function Avatar({ name, size = 24 }: { name: string; size?: number }) {
  const initials = name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return (
    <span className="inline-flex items-center justify-center rounded-full text-[11px] font-bold shrink-0 text-white"
      style={{ width: size, height: size, background: `hsl(${hue} 38% 42%)`, fontSize: size > 30 ? 15 : 11 }}>{initials}</span>
  );
}

export function useActorReload(fn: () => void) {
  useEffect(() => {
    window.addEventListener("bazaar:actor", fn);
    return () => window.removeEventListener("bazaar:actor", fn);
  }, [fn]);
}

export const money = (units: string, asset = "TARI") => formatAmount(units, 6, asset);

// ------------------------------------------------------------------------------------------------
// Time: humans see countdowns and dates; the exact on-chain epoch is in the details.
// ------------------------------------------------------------------------------------------------

export function epochToDate(epoch: number, currentEpoch: number, network = "simulation") {
  const n = NETWORKS[network as keyof typeof NETWORKS] ?? NETWORKS.simulation;
  return new Date(Date.now() + (epoch - currentEpoch) * n.epochSecondsEstimate * 1000);
}

export function fieldLabel(name: string) {
  const ACR: Record<string, string> = { csv: "CSV", json: "JSON", url: "URL", urls: "URLs", api: "API", id: "ID", openapi: "OpenAPI" };
  const words = name.split("_").map((w) => ACR[w] ?? w);
  return words.map((w, i) => (i === 0 && w === w.toLowerCase() ? w[0].toUpperCase() + w.slice(1) : w)).join(" ");
}

export function humanSpan(seconds: number) {
  const s = Math.abs(seconds);
  if (s >= 3600 && s % 3600 === 0) {
    const hours = s / 3600;
    if (hours <= 48) return `${hours} hour${hours === 1 ? "" : "s"}`;
    if (hours % 24 === 0) return `${hours / 24} days`;
  }
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}m`;
}

export function Deadline({ label, epoch, current, network = "simulation", active = true }: { label: string; epoch: number | null | undefined; current: number | null; network?: string; active?: boolean }) {
  if (!epoch || current == null) return null;
  const n = NETWORKS[network as keyof typeof NETWORKS] ?? NETWORKS.simulation;
  const secs = (epoch - current) * n.epochSecondsEstimate;
  const date = epochToDate(epoch, current, network);
  const passed = epoch < current;
  return (
    <div className="flex items-baseline justify-between gap-3 py-2 border-b border-line last:border-0">
      <span className={`text-sm ${active ? "" : "text-muted"}`}>{label}</span>
      <span className="text-right">
        <span className={`text-sm font-semibold ${passed && active ? "text-bad" : ""}`}>{passed ? `ended ${humanSpan(secs)} ago` : `${humanSpan(secs)} left`}</span>
        <span className="block text-xs text-muted" title={`Enforced at on-chain epoch ${epoch}`}>
          {date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}{n.epochEstimateVerified ? "" : " (est.)"}
        </span>
      </span>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------
// Small building blocks
// ------------------------------------------------------------------------------------------------

export function Hash({ value, label }: { value?: string | null; label?: string }) {
  const [copied, setCopied] = useState(false);
  if (!value) return <span className="text-muted">—</span>;
  return (
    <span className="inline-flex items-center gap-1 max-w-full">
      {label && <span className="text-muted text-xs mr-1">{label}</span>}
      <code className="mono text-xs break-all" title={value}>{value.length > 24 ? `${value.slice(0, 10)}…${value.slice(-6)}` : value}</code>
      <button type="button" className="text-xs text-muted underline"
        onClick={() => { navigator.clipboard?.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1200); }}>{copied ? "copied" : "copy"}</button>
    </span>
  );
}

export const STATUS_LABEL: Record<string, string> = {
  awaiting_funding: "Awaiting payment",
  funded: "In progress",
  delivered: "Awaiting your review",
  revision_requested: "Revision requested",
  released: "Completed",
  timeout_settled: "Completed · review window ended",
  refunded: "Refunded",
  cancelled: "Cancelled",
};
const STATUS_STYLE: Record<string, string> = {
  funded: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
  delivered: "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200",
  revision_requested: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  released: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  timeout_settled: "bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200",
  refunded: "bg-stone-200 text-stone-900 dark:bg-stone-800 dark:text-stone-200",
};
export function Status({ value, role }: { value: string; role?: string }) {
  let label = STATUS_LABEL[value] ?? value;
  if (value === "delivered" && role === "provider") label = "Delivered · awaiting buyer";
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[value] ?? "bg-stone-100 text-stone-800 dark:bg-stone-800 dark:text-stone-200"}`}>{label}</span>;
}

export const EVENT_LABEL: Record<string, string> = {
  job_created: "Agreement created",
  AgreementFunded: "Payment secured in the agreement",
  DeliverySubmitted: "Delivery submitted",
  RevisionRequested: "Revision requested",
  AgreementReleased: "Approved · payment released to provider",
  ReviewTimeoutSettled: "Review window ended · provider paid",
  AgreementRefunded: "Refunded to buyer",
};

export function ErrorBox({ error }: { error: ApiError | null }) {
  if (!error) return null;
  return (
    <div className="rounded-lg border border-bad/40 bg-bad/5 p-3 text-sm text-bad" role="alert">
      {error.message}
      {Array.isArray(error.details) && error.details.length > 0 && (
        <ul className="list-disc ml-5 mt-1">{error.details.map((d, i) => <li key={i}>{typeof d === "string" ? d : (d as any).field ? `${(d as any).field.replace(/_/g, " ")}: ${(d as any).message}` : JSON.stringify(d)}</li>)}</ul>
      )}
    </div>
  );
}

export function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="card p-5">
      <div className="flex items-baseline justify-between gap-2 mb-3">
        <h2 className="font-semibold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function Details({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="card p-5 group">
      <summary className="cursor-pointer font-semibold list-none flex justify-between items-center">
        {title} <span className="text-muted text-sm group-open:rotate-180 transition-transform">⌄</span>
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}

export function NeedActor({ purpose = "continue" }: { purpose?: string }) {
  const { session, setActor } = useSession();
  if (session?.actor) return null;
  return (
    <div className="card p-5 text-sm space-y-3">
      <p className="font-medium">Sign in to {purpose}.</p>
      <div className="flex flex-wrap gap-2">
        {session?.users.filter((u) => SAMPLE_ROLES[u.id]).map((u) => (
          <button key={u.id} className="btn" onClick={() => setActor(u.id)}><Avatar name={u.display_name} /> {u.display_name} <span className="text-muted text-xs">{SAMPLE_ROLES[u.id]}</span></button>
        ))}
      </div>
    </div>
  );
}

export const CATEGORY_LABEL: Record<string, string> = {
  "data-services": "Data services",
  "document-services": "Documents",
  "software-testing": "Software testing",
  translation: "Translation",
  "web-audits": "Web audits",
};
