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

const TICKER: [string, string, string][] = [
  ["PAYMENT PROTECTION", "agreement contract tested", "READY"],
  ["MARKETPLACE", "services open", "LIVE"],
  ["CHECKOUT", "preview mode, no real funds", "ONLINE"],
  ["AI AGENTS", "can browse and order", "ONLINE"],
  ["TARI OOTLE", "going live", "SOON"],
  ["WALLET", "Sapient", "READY"],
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

function AccountMenu() {
  const { session, setActor, wallet, setWallet } = useSession();
  const [walletError, setWalletError] = useState<string | null>(null);
  const actor = session?.actor;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger data-testid="account-menu" className={`btn !px-2.5 sm:!px-4 ${actor ? "!normal-case !tracking-normal" : "btn-primary"}`}>
        {actor ? <><Avatar name={actor.display_name} /> <span className="hidden sm:inline">{actor.display_name}</span><ChevronDown className="h-4 w-4 opacity-60" /></> : <>Sign in</>}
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
        {actor && (
          <DropdownMenuItem onClick={() => { window.location.href = "/settings"; }} className="flex cursor-pointer items-center gap-2 py-2"><Settings className="h-4 w-4" /> Profile and payout wallet</DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
        <DropdownMenuLabel className="text-xs uppercase tracking-wider text-muted-foreground">Try it with a sample account</DropdownMenuLabel>
        {session?.users.filter((u) => SAMPLE_ROLES[u.id]).map((u) => (
          <DropdownMenuItem key={u.id} onClick={() => setActor(u.id)} className={`flex cursor-pointer items-center gap-2.5 py-2 ${actor?.id === u.id ? "bg-foreground/[0.05]" : ""}`}>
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
