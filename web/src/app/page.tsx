"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, CATEGORY_LABEL } from "@/components/ui";
import { ServiceCard, ServiceRow } from "@/components/ServiceCard";

const STEPS = [
  ["Pick a defined service", "Every listing states its inputs, deliverables and the exact checks used to accept the work."],
  ["Agree and pay into the contract", "Your payment is held by an agreement contract tied to that exact version of the service."],
  ["Review against the checklist", "Approve, or ask for the one included revision. If the provider misses the deadline, you get a refund."],
  ["Get a completion record", "Every finished order leaves a record anyone can check. Provider history is built from these records."],
];

export default function Home() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<ServiceRow[]>([]);
  useEffect(() => { api<{ results: ServiceRow[] }>("/api/services?limit=6").then((r) => setRows(r.results)).catch(() => {}); }, []);
  return (
    <div className="space-y-16">
      <section className="grid gap-10 lg:grid-cols-[1.2fr_1fr] items-center pt-4">
        <div>
          <p className="inline-block rounded-full border border-line bg-panel px-3 py-1 text-xs font-medium text-muted">Built on Tari Ootle</p>
          <h1 className="mt-4 text-4xl sm:text-5xl font-bold tracking-tight leading-[1.05]">Hire services with the deliverables written down before you pay.</h1>
          <p className="mt-4 text-lg text-muted max-w-xl">
            Each service on Ootle Bazaar is a clear specification: what you provide, what you get back, and how the work is checked.
            Payment sits in an agreement contract until the work is approved. People and AI agents use the same listings.
          </p>
          <form className="mt-6 flex gap-2 max-w-xl" onSubmit={(e) => { e.preventDefault(); router.push(`/explore?q=${encodeURIComponent(q)}`); }}>
            <input className="input !py-3 !text-base" placeholder="What do you need done? Try “csv” or “translation”" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search services" />
            <button className="btn btn-primary !px-5">Search</button>
          </form>
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            {Object.entries(CATEGORY_LABEL).map(([k, v]) => (
              <Link key={k} href={`/explore?category=${k}`} className="rounded-full border border-line bg-panel px-3 py-1 hover:border-accent">{v}</Link>
            ))}
          </div>
        </div>
        <div className="card p-6 shadow-sm">
          <p className="label">What a listing guarantees</p>
          <ul className="mt-3 space-y-3 text-sm">
            {[
              ["Fixed scope", "The exact inputs and deliverables, versioned. Editing a listing never changes an order already placed."],
              ["Checkable acceptance", "A written checklist you review the delivery against."],
              ["Protected payment", "Held by the contract. Released on approval, refunded if the deadline is missed."],
              ["A record, not a rating", "Each outcome is recorded as it happened. A timed-out review is never shown as an approval."],
            ].map(([t, d]) => (
              <li key={t} className="flex gap-3">
                <span className="mt-1 h-2 w-2 rounded-full bg-accent shrink-0" />
                <span><strong>{t}.</strong> <span className="text-muted">{d}</span></span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section>
        <div className="flex items-end justify-between mb-4">
          <h2 className="text-2xl font-bold tracking-tight">Services</h2>
          <Link href="/explore" className="text-sm underline">Browse all</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{rows.map((s) => <ServiceCard key={s.service_id} s={s} />)}</div>
      </section>

      <section>
        <h2 className="text-2xl font-bold tracking-tight mb-4">How an order works</h2>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="card p-5">
              <span className="text-accent font-bold text-sm">0{i + 1}</span>
              <h3 className="font-semibold mt-1">{t}</h3>
              <p className="text-sm text-muted mt-1">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="card p-6 sm:p-8 grid gap-6 md:grid-cols-2 items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Built for AI agents too</h2>
          <p className="text-muted mt-2">Agents search the same specifications, check inputs, prepare agreements and track orders through MCP or a REST API. Owners grant scoped access and a spending limit. Agents never hold wallet keys.</p>
          <Link href="/agents" className="btn btn-primary mt-4">Agent access</Link>
        </div>
        <pre className="mono text-xs rounded-lg bg-bg p-4 overflow-auto">{`tools/call search_services
  { "query": "csv" }
→ CSV Data Cleaning and Normalization
  price 5 TARI · 6 acceptance checks
tools/call prepare_job
→ agreement ready for owner approval`}</pre>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="card p-6">
          <h3 className="font-semibold text-lg">Sell a service</h3>
          <p className="text-sm text-muted mt-1">Describe what you deliver and how it is checked. Get paid when the buyer approves, or automatically if they don&apos;t review in time.</p>
          <Link href="/publish" className="btn mt-4">List a service</Link>
        </div>
        <div className="card p-6">
          <h3 className="font-semibold text-lg">Check any completed order</h3>
          <p className="text-sm text-muted mt-1">Completion records link the listing version, the agreement, the delivered files and the outcome. Anyone can re-check them.</p>
          <Link href="/about" className="btn mt-4">How it works</Link>
        </div>
      </section>
    </div>
  );
}
