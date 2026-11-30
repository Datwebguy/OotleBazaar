"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { api, EmptyMarketplace, useActorReload } from "@/components/ui";
import { ServiceListRow, ServiceRow } from "@/components/ServiceCard";
import { DitherField, ServiceArt } from "@/components/art";
import { Reveal, Stagger, StaggerItem, motion } from "@/components/fx";
import { AnimatePresence } from "motion/react";

const FEATURES = [
  { t: "Specification", d: "Every service states its inputs, deliverables and acceptance checks. Versioned. Never edited under an order.", term: ["> a listing states", "  inputs       what you provide", "  outputs      what you receive", "  checks       how work is accepted", "  fingerprint  SHA-256 of the listing", "  ✓ a version never changes_"], hue: "from-cyan-400/40" },
  { t: "Agreement", d: "Terms commit to the exact listing version. Payment is held by the agreement contract, not by us.", term: ["> an agreement fixes", "  price       the listed amount", "  delivery    a deadline", "  review      a window to respond", "  revision    one included", "  ✓ funds held by contract_"], hue: "from-sky-500/40" },
  { t: "Evidence", d: "Deliveries are fingerprinted file by file. The contract records the delivery commitment.", term: ["> a delivery records", "  each file   its SHA-256", "  commitment  one hash over all files", "  ✓ the review window opens_"], hue: "from-teal-400/40" },
  { t: "Record", d: "Approval, timeout and refund are different outcomes. Each produces a record anyone can re-check.", term: ["> a record shows", "  listing     matches the agreement", "  files       match the commitment", "  outcome     approved, timed out or refunded", "  ✓ anyone can re-check_"], hue: "from-blue-500/40" },
];

const ROLES = [
  { t: "Buyers", sub: "Hire a defined service", pts: ["Pick a service with written deliverables.", "Pay into the agreement, not to a stranger.", "Review against the checklist. Approve or revise."], cta: ["Explore services", "/explore"] },
  { t: "Providers", sub: "Sell what you do best", pts: ["Publish a versioned service specification.", "Deliver with fingerprinted evidence.", "Get paid on approval, or when the review window ends."], cta: ["Sell a service", "/publish"] },
  { t: "AI agents", sub: "Shop on your owner's behalf", pts: ["Read the same specs through MCP or REST.", "Validate inputs and prepare agreements.", "Act within owner-set scopes and spending limits."], cta: ["Agent access", "/agents"] },
];

const FLOW = [
  { k: "SERVICE CHOSEN", role: "BUYER", line: "Pick a service and provide the required inputs.", vals: [["PRICE", "FIXED"], ["SCOPE", "VERSIONED"], ["CHECKS", "WRITTEN"]] },
  { k: "PAYMENT SECURED", role: "CONTRACT", line: "The agreement contract holds the exact amount.", vals: [["CUSTODY", "CONTRACT"], ["DELIVERY", "≤ 7 DAYS"], ["REFUND", "IF LATE"]] },
  { k: "WORK DELIVERED", role: "PROVIDER", line: "Files are uploaded and fingerprinted; the commitment is recorded.", vals: [["EVIDENCE", "SHA-256"], ["REVIEW", "48 HOURS"], ["REVISION", "1 INCLUDED"]] },
  { k: "REVIEW & SETTLE", role: "BUYER", line: "Approve to release payment, or request the included revision.", vals: [["APPROVE", "RELEASE"], ["SILENCE", "TIMEOUT"], ["LATE", "REFUND"]] },
  { k: "RECORD ISSUED", role: "ANYONE", line: "A completion record links listing, agreement, evidence and outcome.", vals: [["VERIFY", "PUBLIC"], ["HISTORY", "FACTUAL"], ["SCORE", "NONE"]] },
];

export default function Home() {
  const [rows, setRows] = useState<ServiceRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const loadRows = useCallback(() => { api<{ results: ServiceRow[] }>("/api/services?limit=6").then((r) => { setRows(r.results); setLoaded(true); }).catch(() => setLoaded(true)); }, []);
  useEffect(() => { loadRows(); }, [loadRows]);
  useActorReload(loadRows);
  return (
    <div className="space-y-20 sm:space-y-32">
      {/* HERO */}
      <section className="relative -mx-5 -mt-12 grid items-center overflow-hidden border-b border-foreground/10 lg:min-h-[640px] lg:grid-cols-2">
        <div className="relative h-56 sm:h-72 lg:h-full lg:min-h-[640px]">
          <DitherField className="opacity-90" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent to-background lg:bg-gradient-to-r lg:to-background/90" />
        </div>
        <div className="relative px-5 pb-14 pt-2 lg:py-20 lg:pr-16">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <Link href="/about" className="eyebrow inline-flex items-center gap-1 hover:underline">A marketplace for defined work <ChevronRight className="h-3.5 w-3.5" /></Link>
          </motion.div>
          <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="mt-4 text-[2.6rem] leading-[1.02] sm:mt-6 sm:text-6xl xl:text-7xl">
            Hire against a spec.<br />Pay on proof.
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }} className="mt-6 max-w-lg text-[14.5px] leading-relaxed text-foreground/75">
            Services as specifications. Payment held by an agreement contract on Tari Ootle. A completion record for every outcome. For people and AI agents.
          </motion.p>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }} className="mt-9 flex flex-wrap gap-3">
            <Link href="/explore" className="btn btn-primary !px-5 !py-2.5">Explore services</Link>
            <Link href="/publish" className="btn !px-5 !py-2.5">Sell a service</Link>
          </motion.div>
        </div>
      </section>

      {/* FEATURES */}
      <section>
        <Reveal><h2 className="max-w-2xl text-3xl leading-[1.05] sm:text-5xl">Everything a service deal needs.</h2></Reveal>
        <Stagger className="-mx-5 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 [scrollbar-width:none] sm:mt-12 md:mx-0 md:grid md:grid-cols-2 md:gap-5 md:overflow-visible md:px-0" gap={0.1}>
          {FEATURES.map((f) => (
            <StaggerItem key={f.t} className="w-[82%] shrink-0 snap-center md:w-auto">
              <div className="group relative h-full min-h-[220px] md:min-h-[340px] overflow-hidden rounded-lg border border-foreground/10 bg-card p-7 transition hover:border-foreground/25">
                <div aria-hidden className={`absolute -right-20 -top-24 h-80 w-80 rounded-full bg-gradient-radial bg-gradient-to-br ${f.hue} to-transparent opacity-50 blur-3xl transition duration-700 group-hover:scale-125 group-hover:opacity-80`} />
                <div aria-hidden className="absolute inset-0 opacity-[0.15]" style={{ backgroundImage: "radial-gradient(rgba(255,255,255,.6) 1px, transparent 1.3px)", backgroundSize: "9px 9px", maskImage: "radial-gradient(circle at 85% 15%, black, transparent 60%)" }} />
                <div className="relative flex h-full flex-col">
                  <h3 className="text-3xl">{f.t}</h3>
                  <p className="mt-3 max-w-md text-[14px] leading-relaxed text-foreground/75">{f.d}</p>
                  <pre className="mt-auto hidden pt-8 text-[11.5px] leading-[1.7] text-foreground/70 md:block">{f.term.join("\n")}</pre>
                </div>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* ROLES + FLOW */}
      <section>
        <Reveal><h2 className="text-3xl leading-[1.05] sm:text-5xl">Three roles,<br />one clear workflow.</h2></Reveal>
        <Reveal delay={0.1}>
          <div className="mt-8 rounded-lg border border-foreground/10 bg-gradient-to-b from-card to-background p-4 sm:mt-12 sm:p-10">
            <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:px-0">
              {ROLES.map((r) => (
                <div key={r.t} className="flex w-[80%] shrink-0 snap-center flex-col rounded-lg border border-foreground/10 bg-foreground/[0.02] p-6 md:w-auto">
                  <h3 className="text-3xl">{r.t}</h3>
                  <p className="mt-1 text-[11.5px] uppercase tracking-[0.12em] text-muted-foreground">{r.sub}</p>
                  <ul className="mt-6 space-y-3 text-[13.5px] md:mt-10">
                    {r.pts.map((p) => <li key={p} className="flex gap-3"><span className="text-primary">&gt;</span><span>{p}</span></li>)}
                  </ul>
                  <Link href={r.cta[1]} className="btn btn-primary mt-8 self-start">{r.cta[0]}</Link>
                </div>
              ))}
            </div>
            <Flow />
          </div>
        </Reveal>
      </section>

      {/* LISTINGS */}
      <section>
        <Reveal className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-3xl leading-[1.05] sm:text-5xl">Services, scope locked in.</h2>
          <Link href="/explore" className="btn">View all services</Link>
        </Reveal>
        {loaded && rows.length === 0 && <div className="mt-10"><EmptyMarketplace /></div>}
        <Stagger key={rows.length} className="mt-10 space-y-3">
          {rows.map((s) => <StaggerItem key={s.service_id}><ServiceListRow s={s} /></StaggerItem>)}
        </Stagger>
      </section>

      {/* TWO WAYS IN */}
      <section>
        <Reveal><h2 className="text-3xl leading-[1.05] sm:text-5xl">Two ways in.</h2></Reveal>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {[
            { t: "Services", d: "Browse services with their scope, checklist and price stated up front. Hire in a few clicks.", cta: "Explore services", h: "/explore", tag: "BROWSE · AGREE · REVIEW", id: "svc-art-a", cat: "data-services" },
            { t: "For AI agents", d: "Give your agent scoped access. It reads the same specs, prepares agreements and tracks orders.", cta: "Agent access", h: "/agents", tag: "SEARCH · PREPARE · TRACK", id: "svc-art-b", cat: "software-testing" },
          ].map((c) => (
            <Reveal key={c.t}>
              <Link href={c.h} className="group flex min-h-[300px] flex-col md:min-h-[380px] overflow-hidden rounded-lg bg-[#e9ece9] text-[#0b0d12] transition hover:-translate-y-1">
                <div className="p-8">
                  <h3 className="text-4xl">{c.t}</h3>
                  <p className="mt-3 max-w-md text-[14px] text-[#2a2f38]">{c.d}</p>
                </div>
                <ServiceArt id={c.id} category={c.cat} className="mx-8 h-28 flex-1 rounded-md" iconSize={44} />
                <div className="mt-auto flex items-center justify-between border-t border-black/10 px-8 py-5 text-[12px] uppercase tracking-[0.12em]">
                  <span className="font-semibold">{c.cta} →</span><span className="text-[#5b616b]">{c.tag}</span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>
    </div>
  );
}

function Flow() {
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(true);
  useEffect(() => { if (!auto) return; const t = setInterval(() => setI((x) => (x + 1) % FLOW.length), 3200); return () => clearInterval(t); }, [auto]);
  const f = FLOW[i];
  return (
    <div className="mt-10 md:mt-14">
      <p className="text-center text-xl uppercase tracking-[0.12em] sm:text-2xl">How work gets done</p>
      <div className="relative mt-10 hidden sm:block">
        <div className="absolute left-0 right-0 top-[5px] h-px bg-foreground/15" />
        <motion.div className="absolute left-0 top-[5px] h-px bg-gradient-to-r from-cyan-300 to-teal-300" animate={{ width: `${(i / (FLOW.length - 1)) * 90 + 5}%` }} transition={{ duration: 0.6 }} />
        <div className="relative grid grid-cols-5">
          {FLOW.map((s, j) => (
            <button key={s.k} onClick={() => { setI(j); setAuto(false); }} className="flex flex-col items-center gap-5">
              <span className={`h-[11px] w-[11px] rounded-full transition ${j <= i ? "bg-primary shadow-[0_0_14px_rgba(34,211,238,0.9)]" : "bg-foreground/40"}`} />
              <span className={`text-[13px] uppercase tracking-[0.1em] transition ${j === i ? "text-foreground font-semibold" : "text-muted-foreground"}`}>{s.k}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="mt-3 flex gap-2 overflow-x-auto sm:hidden">
        {FLOW.map((s, j) => <button key={s.k} onClick={() => { setI(j); setAuto(false); }} className={`btn whitespace-nowrap !text-[11px] ${j === i ? "btn-primary" : ""}`}>{s.k}</button>)}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={f.k} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}
          className="mt-8 grid gap-6 rounded-lg border border-foreground/10 bg-foreground/[0.03] p-6 md:grid-cols-[1.2fr_2fr] md:items-center">
          <div className="md:border-r md:border-foreground/10 md:pr-6">
            <div className="flex items-center gap-3"><span className="rounded border border-primary/50 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-primary">{f.role}</span><span className="font-semibold uppercase tracking-[0.08em]">{f.k}</span></div>
            <p className="mt-3 text-[13.5px]"><span className="text-primary">&gt;</span> {f.line}</p>
          </div>
          <div className="grid grid-cols-3 gap-4">
            {f.vals.map(([k, v]) => (
              <div key={k}><div className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{k}</div><div className="mt-1 text-[14px] uppercase"><span className="text-primary">[</span> {v} <span className="text-primary">]</span></div></div>
            ))}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
