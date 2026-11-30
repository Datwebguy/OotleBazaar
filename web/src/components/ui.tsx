"use client";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from "react";
import { formatAmount } from "@/lib/spec";
import { NETWORKS } from "@/lib/network";
import { connectWallet, WalletInfo } from "@/lib/wallet";
import { Search, ChevronDown, Wallet, Check, Sun, Moon, Bell, Settings } from "lucide-react";
import { DropdownMenu, DropdownMenuGroup, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export type ApiError = { code: string; message: string; details?: unknown[] };

export async function api<T = any>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(path, {
    ...init,
    method: init?.method ?? (init?.json !== undefined ? "POST" : "GET"),
    headers: { ...(init?.json !== undefined ? { "content-type": "application/json" } : {}), ...((init?.headers as Record<string, string>) ?? {}) },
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
type Persona = { id: string; display_name: string; role: "buyer" | "provider" };
type Session = { actor: User | null; practice: boolean; personas: Persona[] };
type Ctx = {
  session: Session | null;
  wallet: WalletInfo | null;
  setWallet: (w: WalletInfo | null) => void;
  startPractice: () => Promise<void>;
  switchPersona: (role: "buyer" | "provider") => Promise<void>;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
};
const SessionCtx = createContext<Ctx>({
  session: null, wallet: null, setWallet: () => {},
  startPractice: async () => {}, switchPersona: async () => {}, signIn: async () => {}, signOut: async () => {},
});
export const useSession = () => useContext(SessionCtx);

/** Signs in by proving control of the wallet's address. Nothing is sent to the network and no funds move. */
async function signInWithSapient() {
  const w = (globalThis as unknown as { tari?: { request: (a: { method: string; params?: unknown }) => Promise<any> } }).tari;
  if (!w) throw new Error("No Tari wallet found. Install the Sapient extension (sapient.tari.mw) and reload, or try practice mode.");
  try {
    const network = String(await w.request({ method: "tari_getNetwork" }));
    if (!/esmeralda/i.test(network)) throw new Error("Switch your wallet to the Esmeralda testnet, then try again.");
    const caps = await w.request({ method: "tari_getCapabilities" }).catch(() => null);
    if (caps && caps.walletOwnershipProof === false) throw new Error("This wallet cannot prove ownership of its address, so it cannot be used to sign in.");
    const [account] = await w.request({ method: "tari_requestAccounts" });
    const ch = await api<{ message: string }>("/api/auth/challenge", { json: {} });
    const proof = await w.request({ method: "tari_signWalletOwnershipChallenge", params: { challenge: ch.message } });
    await api("/api/auth/verify", { json: { message: ch.message, walletAddress: proof.walletAddress, publicNonce: proof.publicNonce, signature: proof.signature } });
    // Remember the wallet's account so it can take part in real orders. Not needed to be signed in.
    if (/^component_[0-9a-f]{64}$/.test(account)) await api("/api/me/wallet", { json: { network: "esmeralda", address: proof.walletAddress, account_component: account } }).catch(() => {});
  } catch (e: any) {
    if (e?.code === 4001) throw new Error("Sign-in was cancelled in the wallet.");
    throw e;
  }
}

export function Shell({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const load = useCallback(() => api<Session>("/api/session").then(setSession).catch(() => setSession({ actor: null, practice: false, personas: [] })), []);
  useEffect(() => { load(); }, [load]);
  const changed = async () => { await load(); window.dispatchEvent(new Event("bazaar:actor")); };
  const startPractice = async () => { await api("/api/session", { json: { practice: true } }); await changed(); };
  const switchPersona = async (role: "buyer" | "provider") => { await api("/api/session", { json: { persona: role } }); await changed(); };
  const signIn = async () => { await signInWithSapient(); await changed(); };
  const signOut = async () => { await api("/api/auth/logout", { json: {} }); setWallet(null); await changed(); };
  return (
    <SessionCtx.Provider value={{ session, wallet, setWallet, startPractice, switchPersona, signIn, signOut }}>
      <header className="sticky top-0 z-40 border-b border-foreground/10 bg-background/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-4 px-4 sm:gap-10 sm:px-5">
          <Link href="/" className="flex shrink-0 items-center gap-3">
            <Logo /> <span className="font-display text-[16px] tracking-tight sm:text-[17px]">Ootle Bazaar</span>
          </Link>
          <nav className="hidden items-center gap-7 text-[13.5px] md:flex">
            {[["/explore", "Services"], ["/jobs", "Orders"], ["/publish", "Sell"], ["/agents", "Agents"], ["/about", "How it works"]].map(([h, l]) => (
              <Link key={h} href={h} className="text-foreground/80 transition hover:text-foreground">{l}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1 sm:gap-3">
            {session?.actor && <Notifications />}
            <ThemeToggle />
            <Link href="/explore" aria-label="Search services" className="hidden sm:grid h-9 w-9 place-items-center rounded-md text-foreground/80 hover:bg-foreground/[0.06] hover:text-foreground"><Search className="h-[18px] w-[18px]" /></Link>
            <AccountMenu />
          </div>
        </div>
        <nav className="flex gap-5 overflow-x-auto border-t border-foreground/10 px-5 py-2 text-[13px] md:hidden">
          {[["/explore", "Services"], ["/jobs", "Orders"], ["/publish", "Sell"], ["/agents", "Agents"], ["/about", "How it works"]].map(([h, l]) => (
            <Link key={h} href={h} className="whitespace-nowrap text-foreground/75">{l}</Link>
          ))}
        </nav>
      </header>
      <StatusTicker />
      <PracticeBar />
      <main className="mx-auto w-full max-w-[1320px] flex-1 px-5 py-12">{children}</main>
      <footer className="border-t border-border">
        <div className="mx-auto grid max-w-[1320px] gap-8 px-5 py-14 text-[13px] sm:grid-cols-4">
          <div className="sm:col-span-2">
            <div className="flex items-center gap-3 font-display text-lg"><Logo /> Ootle Bazaar</div>
            <p className="mt-3 max-w-sm text-muted-foreground">Hire services with the deal written down. Payment protected until the work is approved. For people and AI agents.</p>
          </div>
          <div className="flex flex-col gap-2 text-muted-foreground">
            <span className="text-foreground font-medium">Marketplace</span>
            <Link href="/explore" className="hover:text-foreground">Explore services</Link>
            <Link href="/publish" className="hover:text-foreground">Sell a service</Link>
            <Link href="/jobs" className="hover:text-foreground">Your orders</Link>
          </div>
          <div className="flex flex-col gap-2 text-muted-foreground">
            <span className="text-foreground font-medium">Learn</span>
            <Link href="/about" className="hover:text-foreground">How it works</Link>
            <Link href="/agents" className="hover:text-foreground">For AI agents</Link>
            <Link href="/about#status" className="hover:text-foreground">Status</Link>
          </div>
        </div>
        <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">© 2026 Ootle Bazaar · Open source</div>
      </footer>
    </SessionCtx.Provider>
  );
}

function Logo() {
  // pixel-block mark
  const on = [1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 0, 1];
  return (
    <span className="grid grid-cols-4 gap-[2px]" aria-hidden>
      {on.map((v, i) => <span key={i} className={`h-[6px] w-[6px] ${v ? (i === 5 || i === 10 ? "bg-primary" : "bg-foreground") : "bg-transparent"}`} />)}
    </span>
  );
}

const LIVE_CONTRACT = !!process.env.NEXT_PUBLIC_ESME_TEMPLATE_ADDRESS;
const TICKER: [string, string, string][] = [
  ["PAYMENT CONTRACT", "tested on the Ootle engine", "READY"],
  ["MARKETPLACE", "open to providers", "LIVE"],
  ["REAL ORDERS", "Esmeralda testnet", LIVE_CONTRACT ? "LIVE" : "SOON"],
  ["PRACTICE MODE", "no wallet, no funds", "ONLINE"],
  ["AI AGENTS", "can browse and order", "ONLINE"],
  ["WALLET", "Sapient sign-in", "READY"],
];

function Notifications() {
  const [data, setData] = useState<{ unread: number; items: { id: string; job_id: string; text: string; service_name: string; created_at: string; unread: boolean }[] } | null>(null);
  const load = useCallback(() => api("/api/notifications").then(setData).catch(() => {}), []);
  useEffect(() => { load(); const t = setInterval(load, 20000); window.addEventListener("bazaar:actor", load); return () => { clearInterval(t); window.removeEventListener("bazaar:actor", load); }; }, [load]);
  return (
    <DropdownMenu onOpenChange={(open) => { if (open && data?.unread) api("/api/notifications/seen", { json: {} }).then(load).catch(() => {}); }}>
      <DropdownMenuTrigger aria-label="Notifications" className="relative grid h-9 w-9 place-items-center rounded-md text-foreground/80 hover:bg-foreground/[0.06] hover:text-foreground">
        <Bell className="h-[18px] w-[18px]" />
        {!!data?.unread && <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">{data.unread}</span>}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-96 p-2 glass">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="text-xs uppercase tracking-wider text-muted-foreground">Notifications</DropdownMenuLabel>
          {!data?.items.length && <p className="px-2 py-6 text-center text-[13px] text-muted-foreground">Nothing yet. Updates on your orders appear here.</p>}
          {data?.items.slice(0, 8).map((n) => (
            <DropdownMenuItem key={n.id} onClick={() => { window.location.href = `/jobs/${n.job_id}`; }} className="flex cursor-pointer items-start gap-3 py-2.5">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.unread ? "bg-primary" : "bg-foreground/20"}`} />
              <span className="min-w-0"><span className="block text-[13px]">{n.text}</span><span className="block truncate text-[11.5px] text-muted-foreground">{n.service_name} · {new Date(n.created_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span></span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ThemeToggle() {
  const [light, setLight] = useState(false);
  useEffect(() => { setLight(document.documentElement.classList.contains("light")); }, []);
  const toggle = () => {
    const next = !light;
    setLight(next);
    const el = document.documentElement;
    el.classList.toggle("light", next);
    el.classList.toggle("dark", !next);
    try { localStorage.setItem("ob-theme", next ? "light" : "dark"); } catch { /* storage unavailable */ }
  };
  return (
    <button onClick={toggle} aria-label={light ? "Switch to dark mode" : "Switch to light mode"} className="grid h-9 w-9 place-items-center rounded-md text-foreground/80 hover:bg-foreground/[0.06] hover:text-foreground">
      {light ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
    </button>
  );
}

function StatusTicker() {
  const row = TICKER.map(([k, v, st]) => (
    <span key={k} className="flex shrink-0 items-center gap-3 px-6 text-[11.5px] uppercase tracking-[0.1em]">
      <span className="text-muted-foreground">{k}</span>
      <span className="text-foreground/85 normal-case tracking-normal">{v}</span>
      <span className={st === "SOON" ? "text-amber-300" : "text-primary"}>{st}</span>
    </span>
  ));
  return (
    <Link href="/about#status" className="block overflow-hidden border-b border-foreground/10 bg-foreground/[0.02] py-2.5 [mask-image:linear-gradient(90deg,transparent,black_6%,black_94%,transparent)]">
      <div className="flex w-max animate-marquee">{row}{row}</div>
    </Link>
  );
}

function PracticeBar() {
  const { session, switchPersona, signOut } = useSession();
  if (!session?.practice || !session.actor) return null;
  return (
    <div className="border-b border-amber-400/30 bg-amber-400/10">
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-4 gap-y-2 px-5 py-2 text-[12.5px]">
        <span className="font-semibold text-amber-300">Practice mode</span>
        <span className="text-foreground/80">Nothing here is real. No wallet, no funds, and only you can see this data.</span>
        <span className="ml-auto flex items-center gap-2">
          <span className="text-muted-foreground">Acting as</span>
          {session.personas.map((p) => (
            <button key={p.id} onClick={() => switchPersona(p.role)} className={`rounded-full border px-3 py-1 ${session.actor?.id === p.id ? "border-amber-300 bg-amber-300/20 text-foreground" : "border-border text-muted-foreground hover:text-foreground"}`}>
              {p.role === "buyer" ? "Buyer" : "Provider"}
            </button>
          ))}
          <button onClick={signOut} className="ml-1 text-muted-foreground underline hover:text-foreground">Leave practice</button>
        </span>
      </div>
    </div>
  );
}

function SignInChoices({ onDone }: { onDone?: () => void }) {
  const { signIn, startPractice } = useSession();
  const [busy, setBusy] = useState<"wallet" | "practice" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = (k: "wallet" | "practice", fn: () => Promise<void>) => async () => {
    setBusy(k); setError(null);
    try { await fn(); onDone?.(); } catch (e) { setError((e as Error).message); } finally { setBusy(null); }
  };
  return (
    <div className="space-y-3">
      <div>
        <button className="btn btn-primary w-full" disabled={busy !== null} onClick={run("wallet", signIn)}>
          <Wallet className="h-4 w-4" /> {busy === "wallet" ? "Check your wallet…" : "Sign in with Sapient wallet"}
        </button>
        <p className="mt-1.5 text-xs text-muted-foreground">Your wallet proves the address is yours. No transaction is sent and no funds move.</p>
      </div>
      <div>
        <button className="btn w-full" disabled={busy !== null} onClick={run("practice", startPractice)}>{busy === "practice" ? "Starting…" : "Try practice mode"}</button>
        <p className="mt-1.5 text-xs text-muted-foreground">No wallet or sign-up. You get a private buyer and provider to try the full flow. Nothing is real.</p>
      </div>
      {error && <p className="text-xs text-red-400" role="alert">{error}</p>}
    </div>
  );
}

function AccountMenu() {
  const { session, signOut, wallet, setWallet } = useSession();
  const [open, setOpen] = useState(false);
  const actor = session?.actor;
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger data-testid="account-menu" className={`btn !px-2.5 sm:!px-4 ${actor ? "!normal-case !tracking-normal" : "btn-primary"}`}>
        {actor ? <><Avatar name={actor.display_name} /> <span className="hidden sm:inline">{actor.display_name}</span><ChevronDown className="h-4 w-4 opacity-60" /></> : <>Sign in</>}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-3 glass">
        {!actor ? (
          <SignInChoices onDone={() => setOpen(false)} />
        ) : (
          <>
            {session?.practice ? (
              <p className="px-1 pb-2 text-xs text-muted-foreground">You are in practice mode. Nothing is real.</p>
            ) : wallet ? (
              <div className="mb-2 rounded-lg border border-border p-3 text-sm">
                <span className="flex items-center gap-2 font-medium"><Wallet className="h-4 w-4 text-primary" /> Wallet connected</span>
                <code className="mono mt-1 block break-all text-xs text-muted-foreground">{wallet.address}</code>
                <button className="mt-1 text-xs text-primary hover:underline" onClick={() => setWallet(null)}>Disconnect</button>
              </div>
            ) : null}
            {!session?.practice && (
              <DropdownMenuItem onClick={() => { window.location.href = "/settings"; }} className="flex cursor-pointer items-center gap-2 py-2"><Settings className="h-4 w-4" /> Profile and payout wallet</DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => signOut()} className="flex cursor-pointer items-center gap-2 py-2">{session?.practice ? "Leave practice mode" : "Sign out"}</DropdownMenuItem>
          </>
        )}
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
  const { session } = useSession();
  if (session?.actor) return null;
  return (
    <div className="card max-w-md space-y-3 p-5 text-sm">
      <p className="font-medium">Sign in to {purpose}.</p>
      <SignInChoices />
    </div>
  );
}

/** Shown when nobody has published anything yet (or, in practice mode, you have not published your first practice listing). */
export function EmptyMarketplace() {
  const { session, startPractice } = useSession();
  const [busy, setBusy] = useState(false);
  return (
    <div className="card mx-auto max-w-xl space-y-4 p-8 text-center">
      <h2 className="text-2xl">{session?.practice ? "Your practice marketplace is empty" : "No services have been published yet"}</h2>
      <p className="text-sm text-muted-foreground">
        {session?.practice
          ? "Switch to the practice provider, publish a listing, then switch back to the buyer to hire it. Everything stays private to you."
          : "Listings come from real providers. Be the first to publish one, or try the whole flow in practice mode with no wallet or sign-up."}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/publish" className="btn btn-primary">Publish a service</Link>
        {!session?.practice && (
          <button className="btn" disabled={busy} onClick={async () => { setBusy(true); try { await startPractice(); window.location.href = "/publish"; } finally { setBusy(false); } }}>Try practice mode</button>
        )}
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
