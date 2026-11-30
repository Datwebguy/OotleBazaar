"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ChevronDown, Search } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { api, ErrorBox, ApiError, CATEGORY_LABEL, EmptyMarketplace, money, useActorReload } from "@/components/ui";
import { ServiceListRow, ServiceRow, TokenBadge } from "@/components/ServiceCard";
import { ServiceArt } from "@/components/art";
import { Stagger, StaggerItem, motion } from "@/components/fx";

export default function Page() {
  return <Suspense><Explore /></Suspense>;
}

function Explore() {
  const params = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState(params.get("q") ?? "");
  const category = params.get("category") ?? "";
  const sort = params.get("sort") ?? "default";
  const [rows, setRows] = useState<ServiceRow[] | null>(null);
  const [all, setAll] = useState<ServiceRow[]>([]);
  const [error, setError] = useState<ApiError | null>(null);
  const [allLoaded, setAllLoaded] = useState(false);
  const [tick, setTick] = useState(0);
  useActorReload(useCallback(() => setTick((t) => t + 1), []));
  useEffect(() => { api<{ results: ServiceRow[] }>(`/api/services`).then((r) => { setAll(r.results); setAllLoaded(true); }).catch(() => setAllLoaded(true)); }, [tick]);
  useEffect(() => {
    const p = new URLSearchParams();
    if (params.get("q")) p.set("q", params.get("q")!);
    if (category) p.set("category", category);
    api<{ results: ServiceRow[] }>(`/api/services?${p}`).then((r) => { setRows(r.results); setError(null); }).catch(setError);
  }, [params, category, tick]);
  const sorted = useMemo(() => {
    if (!rows) return null;
    const r = [...rows];
    if (sort === "price_asc") r.sort((a, b) => Number(BigInt(a.price_amount) - BigInt(b.price_amount)));
    if (sort === "price_desc") r.sort((a, b) => Number(BigInt(b.price_amount) - BigInt(a.price_amount)));
    return r;
  }, [rows, sort]);
  const go = (next: Record<string, string>) => {
    const p = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) v ? p.set(k, v) : p.delete(k);
    router.push(`/explore?${p}`);
  };
  return (
    <div>
      {(!allLoaded || all.length > 0) && <Featured items={all.slice(0, 4)} />}
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Dropdown label={category ? CATEGORY_LABEL[category] : "All"} options={[["", "All"], ...Object.entries(CATEGORY_LABEL)]} onPick={(v) => go({ category: v })} />
        <form className="flex min-w-[220px] flex-1 items-center gap-2 rounded-md border border-foreground/10 bg-foreground/[0.04] px-3" onSubmit={(e) => { e.preventDefault(); go({ q }); }}>
          <Search className="h-4 w-4 text-muted-foreground" />
          <input className="w-full bg-transparent py-2.5 text-[13px] outline-none placeholder:text-muted-foreground" placeholder="Search services" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        </form>
        <Dropdown label={{ default: "Default", price_asc: "Price: low to high", price_desc: "Price: high to low" }[sort] ?? "Default"} options={[["default", "Default"], ["price_asc", "Price: low to high"], ["price_desc", "Price: high to low"]]} onPick={(v) => go({ sort: v === "default" ? "" : v })} />
      </div>
      <ErrorBox error={error} />
      {sorted?.length === 0 && (q || category ? <p className="mt-10 text-center text-muted-foreground">No services match your search.</p> : <div className="mt-10"><EmptyMarketplace /></div>)}
      <Stagger key={`${category}-${params.get("q")}-${sort}-${sorted?.length ?? 0}`} className="mt-6 space-y-3">
        {sorted?.map((s) => <StaggerItem key={s.service_id}><ServiceListRow s={s} /></StaggerItem>)}
      </Stagger>
    </div>
  );
}

function Dropdown({ label, options, onPick }: { label: string; options: [string, string][]; onPick: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button className="btn" onClick={() => setOpen((o) => !o)} onBlur={() => setTimeout(() => setOpen(false), 150)}>{label} <ChevronDown className="h-3.5 w-3.5" /></button>
      <AnimatePresence>
        {open && (
          <motion.ul initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
            className="absolute z-30 mt-2 min-w-[220px] overflow-hidden rounded-md border border-foreground/10 bg-card p-1 shadow-2xl">
            {options.map(([v, l]) => (
              <li key={v}><button className="w-full rounded px-3 py-2 text-left text-[13px] hover:bg-foreground/[0.06]" onMouseDown={() => { onPick(v); setOpen(false); }}>{l}</button></li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

function Featured({ items }: { items: ServiceRow[] }) {
  const [i, setI] = useState(0);
  useEffect(() => { if (items.length < 2) return; const t = setInterval(() => setI((x) => (x + 1) % items.length), 5000); return () => clearInterval(t); }, [items.length]);
  if (!items.length) return <div className="h-[340px] animate-pulse rounded-lg border border-foreground/10 bg-card" />;
  const s = items[i % items.length];
  return (
    <section className="relative -mx-5 -mt-12 overflow-hidden border-b border-foreground/10">
      <AnimatePresence mode="wait">
        <motion.div key={s.service_id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }} className="absolute inset-0">
          <ServiceArt id={s.service_id} category={s.category} className="h-full w-full" iconSize={0} />
        </motion.div>
      </AnimatePresence>
      <div className="absolute inset-0 bg-gradient-to-r from-background via-background/80 to-background/10" />
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-background to-transparent" />
      <div className="relative mx-auto flex min-h-[300px] max-w-[1320px] items-center px-5 py-10 sm:min-h-[380px] sm:px-20 sm:py-14">
        <AnimatePresence mode="wait">
          <motion.div key={s.service_id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.45 }} className="max-w-2xl">
            <p className="eyebrow">Featured · {CATEGORY_LABEL[s.category]}</p>
            <h1 className="mt-3 text-3xl leading-[1.05] sm:mt-4 sm:text-6xl">{s.name}</h1>
            <p className="mt-4 text-[14.5px] text-foreground/80">{s.short_description}</p>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-[14px]">
              <span className="flex items-center gap-1.5"><TokenBadge />{money(s.price_amount, "TARI")}</span>
              <span className="text-foreground/25">|</span><span>{s.checks} acceptance checks</span>
              <span className="text-foreground/25">|</span><span>{s.provider_name}</span>
            </div>
            <Link href={`/services/${s.service_id}`} className="btn btn-primary mt-8 !px-5 !py-2.5">Hire now</Link>
          </motion.div>
        </AnimatePresence>
      </div>
      {items.length > 1 && (
        <>
          <button aria-label="Previous" onClick={() => setI((x) => (x - 1 + items.length) % items.length)} className="absolute left-4 top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-foreground/10 backdrop-blur hover:bg-foreground/20 sm:grid"><ChevronLeft className="h-5 w-5" /></button>
          <button aria-label="Next" onClick={() => setI((x) => (x + 1) % items.length)} className="absolute right-4 top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-foreground/10 backdrop-blur hover:bg-foreground/20 sm:grid"><ChevronRight className="h-5 w-5" /></button>
          <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-1.5">
            {items.map((_, j) => <button key={j} aria-label={`Slide ${j + 1}`} onClick={() => setI(j)} className={`h-1.5 transition-all ${j === i % items.length ? "w-8 bg-foreground" : "w-3 bg-foreground/40"}`} />)}
          </div>
        </>
      )}
    </section>
  );
}
