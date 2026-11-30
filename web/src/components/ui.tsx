"use client";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from "react";
import { formatAmount } from "@/lib/spec";
import { NETWORKS } from "@/lib/network";
import { connectWallet, WalletInfo } from "@/lib/wallet";
import { ShoppingBag, Package, LogIn, ChevronDown, Wallet, Check } from "lucide-react";
import { DropdownMenu, DropdownMenuGroup, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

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
      <div className="border-b border-border bg-gradient-to-r from-cyan-500/10 via-teal-400/10 to-sky-500/10 text-[12.5px]">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-1.5 text-center text-muted-foreground">
          <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-primary" /></span>
          <span><span className="font-medium text-foreground">Preview.</span> Payments run on a preview ledger until the agreement contract is published on Tari Ootle. No real funds move.</span>
          <Link href="/about#status" className="hidden sm:inline text-primary hover:underline">Status</Link>
        </div>
      </div>
      <header className="sticky top-0 z-40 border-b border-border glass">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-8 px-4">
          <Link href="/" className="flex shrink-0 items-center gap-2.5 font-semibold tracking-tight">
            <Logo /> <span className="text-[17px]">Ootle Bazaar</span>
          </Link>
          <nav className="hidden items-center gap-1 text-sm md:flex">
            {[["/explore", "Explore"], ["/publish", "Sell a service"], ["/agents", "For AI agents"], ["/about", "How it works"]].map(([h, l]) => (
              <Link key={h} href={h} className="rounded-md px-3 py-1.5 text-muted-foreground transition hover:bg-white/[0.04] hover:text-foreground">{l}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {session?.actor && <Link href="/jobs" className="btn hidden !py-1.5 sm:inline-flex"><Package className="h-4 w-4" /> Orders</Link>}
            <AccountMenu />
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-border px-2 py-1.5 text-sm md:hidden">
          {[["/explore", "Explore"], ["/jobs", "Orders"], ["/publish", "Sell"], ["/agents", "Agents"], ["/about", "How it works"]].map(([h, l]) => (
            <Link key={h} href={h} className="whitespace-nowrap rounded-md px-3 py-1 text-muted-foreground hover:text-foreground">{l}</Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10">{children}</main>
      <footer className="border-t border-border">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 text-sm sm:grid-cols-4">
          <div className="sm:col-span-2">
            <div className="flex items-center gap-2.5 font-semibold"><Logo /> Ootle Bazaar</div>
            <p className="mt-3 max-w-sm text-muted-foreground">Services as specifications. Payments held by an agreement contract on Tari Ootle. For people and AI agents.</p>
          </div>
          <div className="flex flex-col gap-2 text-muted-foreground">
            <span className="text-foreground font-medium">Marketplace</span>
            <Link href="/explore" className="hover:text-foreground">Explore services</Link>
            <Link href="/publish" className="hover:text-foreground">Sell a service</Link>
            <Link href="/jobs" className="hover:text-foreground">Your orders</Link>
          </div>
          <div className="flex flex-col gap-2 text-muted-foreground">
            <span className="text-foreground font-medium">Developers</span>
            <Link href="/agents" className="hover:text-foreground">Agent access (MCP)</Link>
            <a href="/api/openapi.json" className="hover:text-foreground">REST API</a>
            <Link href="/about" className="hover:text-foreground">How it works</Link>
          </div>
        </div>
        <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">Open source under MIT. Fingerprints confirm files are unchanged; they do not judge the quality of work.</div>
      </footer>
    </SessionCtx.Provider>
  );
}

function Logo() {
  return (
    <span className="relative grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-cyan-400 via-teal-400 to-sky-500 shadow-[0_0_20px_-4px_rgba(34,211,238,0.8)]">
      <ShoppingBag className="h-4 w-4 text-[#031520]" strokeWidth={2.5} />
    </span>
  );
}

function AccountMenu() {
  const { session, setActor, wallet, setWallet } = useSession();
  const [walletError, setWalletError] = useState<string | null>(null);
  const actor = session?.actor;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger data-testid="account-menu" className={`btn !py-1.5 ${actor ? "" : "btn-primary"}`}>
        {actor ? <><Avatar name={actor.display_name} /> <span className="hidden sm:inline">{actor.display_name}</span><ChevronDown className="h-4 w-4 opacity-60" /></> : <><LogIn className="h-4 w-4" /> Sign in</>}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-2 glass">
        <DropdownMenuGroup>
        <DropdownMenuLabel className="text-xs uppercase tracking-wider text-muted-foreground">Wallet</DropdownMenuLabel>
        {wallet ? (
          <div className="mx-1 mb-2 rounded-lg border border-border p-3 text-sm">
            <div className="flex items-center justify-between"><span className="flex items-center gap-2 font-medium"><Wallet className="h-4 w-4 text-primary" /> Sapient connected</span><span className="text-xs text-muted-foreground">{wallet.network}</span></div>
            <code className="mono mt-1 block break-all text-xs text-muted-foreground">{wallet.address}</code>
            <button className="mt-1 text-xs text-primary hover:underline" onClick={() => setWallet(null)}>Disconnect</button>
          </div>
        ) : (
          <div className="px-1 pb-2">
            <button className="btn w-full" onClick={async () => { setWalletError(null); try { setWallet(await connectWallet()); } catch (err) { setWalletError((err as Error).message); } }}>
              <Wallet className="h-4 w-4" /> Connect Sapient wallet
            </button>
            {walletError && <p className="mt-1.5 text-xs text-red-400">{walletError}</p>}
          </div>
        )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
        <DropdownMenuLabel className="text-xs uppercase tracking-wider text-muted-foreground">Try it with a sample account</DropdownMenuLabel>
        {session?.users.filter((u) => SAMPLE_ROLES[u.id]).map((u) => (
          <DropdownMenuItem key={u.id} onClick={() => setActor(u.id)} className={`flex cursor-pointer items-center gap-2.5 py-2 ${actor?.id === u.id ? "bg-white/[0.05]" : ""}`}>
            <Avatar name={u.display_name} /> <span className="flex-1">{u.display_name}</span>
            <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">{SAMPLE_ROLES[u.id]}</span>
            {actor?.id === u.id && <Check className="h-4 w-4 text-primary" />}
          </DropdownMenuItem>
        ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Avatar({ name, size = 24 }: { name: string; size?: number }) {
  const initials = name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return (
    <span className="inline-flex items-center justify-center rounded-full text-[11px] font-bold shrink-0 text-white"
      style={{ width: size, height: size, background: `linear-gradient(135deg, hsl(${(hue % 60) + 170} 70% 45%), hsl(${(hue % 60) + 200} 65% 35%))`, fontSize: size > 30 ? 15 : 11 }}>{initials}</span>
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
    <div className="flex items-baseline justify-between gap-3 py-2 border-b border-border last:border-0">
      <span className={`text-sm ${active ? "" : "text-muted-foreground"}`}>{label}</span>
      <span className="text-right">
        <span className={`text-sm font-semibold ${passed && active ? "text-red-400" : ""}`}>{passed ? `ended ${humanSpan(secs)} ago` : `${humanSpan(secs)} left`}</span>
        <span className="block text-xs text-muted-foreground" title={`Enforced at on-chain epoch ${epoch}`}>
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
  if (!value) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex items-center gap-1 max-w-full">
      {label && <span className="text-muted-foreground text-xs mr-1">{label}</span>}
      <code className="mono text-xs break-all" title={value}>{value.length > 24 ? `${value.slice(0, 10)}…${value.slice(-6)}` : value}</code>
      <button type="button" className="text-xs text-muted-foreground underline"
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
  funded: "border-sky-400/30 bg-sky-400/10 text-sky-300",
  delivered: "border-cyan-400/30 bg-cyan-400/10 text-cyan-300",
  revision_requested: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  released: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  timeout_settled: "border-teal-400/30 bg-teal-400/10 text-teal-300",
  refunded: "border-slate-400/30 bg-slate-400/10 text-slate-300",
};
export function Status({ value, role }: { value: string; role?: string }) {
  let label = STATUS_LABEL[value] ?? value;
  if (value === "delivered" && role === "provider") label = "Delivered · awaiting buyer";
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[value] ?? "border-border text-muted-foreground"}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{label}</span>;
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
    <div className="rounded-lg border border-red-400/40 bg-red-500/5 p-3 text-sm text-red-400" role="alert">
      {error.message}
      {Array.isArray(error.details) && error.details.length > 0 && (
        <ul className="list-disc ml-5 mt-1">{error.details.map((d, i) => <li key={i}>{typeof d === "string" ? d : (d as any).field ? `${(d as any).field.replace(/_/g, " ")}: ${(d as any).message}` : JSON.stringify(d)}</li>)}</ul>
      )}
    </div>
  );
}

export function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="card p-6">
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
    <details className="card p-6 group">
      <summary className="cursor-pointer font-semibold list-none flex justify-between items-center">
        {title} <span className="text-muted-foreground text-sm group-open:rotate-180 transition-transform">⌄</span>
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
          <button key={u.id} className="btn" onClick={() => setActor(u.id)}><Avatar name={u.display_name} /> {u.display_name} <span className="text-muted-foreground text-xs">{SAMPLE_ROLES[u.id]}</span></button>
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
