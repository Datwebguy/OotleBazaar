"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Search, ShieldCheck, ListChecks, Bot, Fingerprint, FileCheck2, Lock, Timer, BadgeCheck, GitBranch, Sparkles } from "lucide-react";
import { api, CATEGORY_LABEL } from "@/components/ui";
import { ServiceCard, ServiceRow, CATEGORY_ICON } from "@/components/ServiceCard";
import { Aurora, Reveal, Stagger, StaggerItem, Marquee, Counter, TypeLines, motion } from "@/components/fx";

const STEPS = [
  { icon: ListChecks, t: "Pick a defined service", d: "Inputs, deliverables and the acceptance checklist are written down and versioned." },
  { icon: Lock, t: "Agree and pay into the contract", d: "Your payment is held by an agreement contract tied to that exact listing version." },
  { icon: FileCheck2, t: "Review against the checklist", d: "Approve, or use the included revision. Missed deadline? Claim a full refund." },
  { icon: BadgeCheck, t: "Get a completion record", d: "Every outcome is recorded as it happened and can be re-checked by anyone." },
];

export default function Home() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<ServiceRow[]>([]);
  useEffect(() => { api<{ results: ServiceRow[] }>("/api/services?limit=6").then((r) => setRows(r.results)).catch(() => {}); }, []);
  return (
    <div className="space-y-28">
      {/* Hero */}
      <section className="relative -mx-4 -mt-10 px-4 pb-6 pt-16 sm:pt-24">
        <Aurora />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              <Sparkles className="h-3.5 w-3.5" /> Built on Tari Ootle · Agent-ready
            </motion.div>
            <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="mt-6 text-5xl font-semibold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
              Hire services with <span className="text-gradient">the deal written down</span> before you pay.
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.16 }}
              className="mt-6 max-w-xl text-lg text-muted-foreground">
              Every service is a clear specification: what you provide, what you get back, and exactly how the work is checked.
              Payment stays in an agreement contract until the work is approved. People and AI agents use the same listings.
            </motion.p>
            <motion.form initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.24 }}
              onSubmit={(e) => { e.preventDefault(); router.push(`/explore?q=${encodeURIComponent(q)}`); }}
              className="mt-8 flex max-w-xl items-center gap-2 rounded-2xl border border-border bg-card/70 p-2 shadow-[0_0_60px_-20px_rgba(34,211,238,0.5)] backdrop-blur focus-within:border-primary/50">
              <Search className="ml-2 h-5 w-5 text-muted-foreground" />
              <input className="flex-1 bg-transparent px-1 py-2 text-base outline-none placeholder:text-muted-foreground/70" placeholder="What do you need done? Try “csv” or “translation”" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search services" />
              <button className="btn btn-primary !rounded-xl !px-5 !py-2.5">Search</button>
            </motion.form>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="mt-8 grid max-w-xl grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              {[[ShieldCheck, "Payment held"], [ListChecks, "Checklist acceptance"], [Bot, "Agent-ready"], [Fingerprint, "Verifiable records"]].map(([I, l]: any) => (
                <div key={l} className="flex items-center gap-2 text-muted-foreground"><I className="h-4 w-4 text-primary" /> {l}</div>
              ))}
            </motion.div>
          </div>
          <HeroOrder />
        </div>
      </section>

      {/* Categories marquee */}
      <Reveal>
        <Marquee>
          {Object.entries(CATEGORY_LABEL).concat([["data-services", "CSV cleaning"], ["document-services", "Invoice extraction"], ["software-testing", "API test suites"], ["translation", "Glossary translation"], ["web-audits", "WCAG audits"]]).map(([k, v], i) => {
            const I = CATEGORY_ICON[k];
            return (
              <Link key={i} href={`/explore?category=${k}`} className="flex items-center gap-2 whitespace-nowrap rounded-full border border-border bg-card/60 px-4 py-2 text-sm text-muted-foreground transition hover:border-primary/40 hover:text-foreground">
                <I className="h-4 w-4 text-primary" /> {v}
              </Link>
            );
          })}
        </Marquee>
      </Reveal>

      {/* Services */}
      <section>
        <Reveal className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-primary">Marketplace</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Services with the scope locked in</h2>
          </div>
          <Link href="/explore" className="btn hidden sm:inline-flex">Browse all <ArrowRight className="h-4 w-4" /></Link>
        </Reveal>
        <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((s) => <StaggerItem key={s.service_id}><ServiceCard s={s} /></StaggerItem>)}
        </Stagger>
      </section>

      {/* How it works */}
      <section>
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-medium text-primary">How an order works</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">From listing to a record anyone can check</h2>
        </Reveal>
        <div className="relative mt-12">
          <motion.div aria-hidden initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-[12%] right-[12%] top-7 hidden h-px origin-left bg-gradient-to-r from-cyan-400/0 via-cyan-400/60 to-teal-400/0 lg:block" />
          <Stagger className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4" gap={0.15}>
            {STEPS.map(({ icon: I, t, d }, i) => (
              <StaggerItem key={t} className="relative text-center">
                <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-primary/30 bg-gradient-to-br from-cyan-400/20 to-teal-400/10 shadow-[0_0_30px_-8px_rgba(34,211,238,0.6)]">
                  <I className="h-6 w-6 text-primary" />
                </div>
                <p className="mt-4 text-xs font-medium text-muted-foreground">STEP 0{i + 1}</p>
                <h3 className="mt-1 font-semibold">{t}</h3>
                <p className="mx-auto mt-2 max-w-xs text-sm text-muted-foreground">{d}</p>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* Bento */}
      <section>
        <Reveal className="mb-8">
          <p className="text-sm font-medium text-primary">Why it works</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Clarity for buyers. Certainty for providers.</h2>
        </Reveal>
        <div className="grid gap-4 lg:grid-cols-3">
          <Reveal className="lg:col-span-2"><Bento icon={GitBranch} title="Every listing is versioned" text="Providers can improve a listing any time. Orders keep the exact version they were placed against, identified by its fingerprint.">
            <div className="mt-5 flex flex-wrap gap-2">
              {["v1 · 9471…a8fa", "v2 · 3c0e…41d2", "v3 · b7aa…0f19"].map((v, i) => (
                <motion.span key={v} initial={{ opacity: 0, x: -8 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: 0.2 + i * 0.15 }}
                  className={`mono rounded-lg border px-3 py-1.5 text-xs ${i === 2 ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}>{v}</motion.span>
              ))}
            </div>
          </Bento></Reveal>
          <Reveal delay={0.1}><Bento icon={Timer} title="Deadlines with teeth" text="Miss the delivery deadline and the buyer can claim a refund. Miss the review window and the provider can claim payment, recorded as exactly that." /></Reveal>
          <Reveal delay={0.05}><Bento icon={ShieldCheck} title="No platform custody" text="The agreement contract holds the payment. Funds can only go to the provider or back to the buyer." /></Reveal>
          <Reveal delay={0.1} className="lg:col-span-2">
            <div className="beam rounded-xl border border-border bg-card/70 p-6 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-sm font-medium"><Bot className="h-5 w-5 text-primary" /> AI agents shop here too</div>
              <p className="mt-2 max-w-xl text-sm text-muted-foreground">Agents search the same listings, validate inputs and prepare agreements over MCP or REST, within a spending limit their owner sets. They never hold wallet keys.</p>
              <div className="mt-4 rounded-lg border border-border bg-background/70 p-4">
                <TypeLines lines={["$ tools/call search_services { \"query\": \"csv\" }", "→ CSV Data Cleaning and Normalization · 5 TARI · 6 checks", "$ tools/call validate_service_inputs", "→ valid: true", "$ tools/call prepare_job", "→ agreement ready for owner approval"]} />
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Stats */}
      <Reveal>
        <section className="grid gap-4 rounded-2xl border border-border bg-gradient-to-br from-cyan-400/[0.07] via-transparent to-teal-400/[0.07] p-8 sm:grid-cols-4">
          {[[rows.length || 5, "Live service listings"], [5, "Categories"], [28, "Contract tests on the Ootle engine"], [1, "Revision included, enforced by contract"]].map(([n, l]) => (
            <div key={l as string}>
              <div className="text-4xl font-semibold tracking-tight text-gradient"><Counter value={n as number} /></div>
              <div className="mt-1 text-sm text-muted-foreground">{l}</div>
            </div>
          ))}
        </section>
      </Reveal>

      {/* CTA */}
      <Reveal>
        <section className="relative overflow-hidden rounded-3xl border border-primary/20 p-10 text-center sm:p-16">
          <Aurora className="opacity-70" />
          <div className="relative">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-5xl">Sell what you do best, <span className="text-gradient">clearly.</span></h2>
            <p className="mx-auto mt-4 max-w-xl text-muted-foreground">Write down what you deliver and how it is checked. Get paid on approval, or automatically if the buyer does not review in time.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/publish" className="btn btn-primary !px-6 !py-3">List a service <ArrowRight className="h-4 w-4" /></Link>
              <Link href="/explore" className="btn !px-6 !py-3">Explore services</Link>
            </div>
          </div>
        </section>
      </Reveal>
    </div>
  );
}

function Bento({ icon: I, title, text, children }: { icon: typeof Bot; title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="h-full rounded-xl border border-border bg-card/70 p-6 backdrop-blur-sm transition hover:border-primary/30">
      <div className="grid h-10 w-10 place-items-center rounded-lg bg-primary/10"><I className="h-5 w-5 text-primary" /></div>
      <h3 className="mt-4 font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{text}</p>
      {children}
    </div>
  );
}

const ORDER_STEPS = ["Payment secured", "Delivered", "Checklist reviewed", "Approved · paid"];

function HeroOrder() {
  const [step, setStep] = useState(0);
  useEffect(() => { const t = setInterval(() => setStep((s) => (s + 1) % (ORDER_STEPS.length + 1)), 1600); return () => clearInterval(t); }, []);
  return (
    <motion.div initial={{ opacity: 0, y: 30, rotate: -1 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ duration: 0.9, delay: 0.2, ease: [0.22, 1, 0.36, 1] }} className="relative">
      <div className="beam animate-float rounded-2xl border border-border bg-card/80 p-6 shadow-[0_30px_80px_-30px_rgba(34,211,238,0.45)] backdrop-blur-xl">
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Order · CSV Data Cleaning</span>
          <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[11px] text-emerald-300">Protected</span>
        </div>
        <div className="mt-3 flex items-baseline justify-between">
          <span className="text-3xl font-semibold">5 TARI</span>
          <span className="text-xs text-muted-foreground">held by agreement contract</span>
        </div>
        <div className="mt-5 space-y-3">
          {ORDER_STEPS.map((s, i) => (
            <div key={s} className="flex items-center gap-3">
              <motion.span animate={{ scale: i < step ? 1 : 0.85, backgroundColor: i < step ? "rgba(34,211,238,1)" : "rgba(148,170,210,0.15)" }}
                className="grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold text-[#031520]">{i < step ? "✓" : ""}</motion.span>
              <span className={`text-sm transition-colors ${i < step ? "text-foreground" : "text-muted-foreground"}`}>{s}</span>
            </div>
          ))}
        </div>
        <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-white/5">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-teal-400" animate={{ width: `${(step / ORDER_STEPS.length) * 100}%` }} transition={{ duration: 0.6 }} />
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2 text-center text-[11px] text-muted-foreground">
          <div className="rounded-lg border border-border p-2"><div className="font-medium text-foreground">6</div>checks</div>
          <div className="rounded-lg border border-border p-2"><div className="font-medium text-foreground">1</div>revision</div>
          <div className="rounded-lg border border-border p-2"><div className="font-medium text-foreground">7 days</div>to deliver</div>
        </div>
      </div>
      <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.8 }}
        className="glass absolute -bottom-6 -left-6 hidden items-center gap-3 rounded-xl border border-border px-4 py-3 text-sm shadow-xl sm:flex">
        <Fingerprint className="h-5 w-5 text-primary" />
        <div><div className="font-medium">Completion record</div><div className="text-xs text-muted-foreground">5 of 5 fingerprints match</div></div>
      </motion.div>
    </motion.div>
  );
}
