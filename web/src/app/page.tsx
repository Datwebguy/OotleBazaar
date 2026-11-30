"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, money, Hash, ErrorBox, ApiError } from "@/components/ui";

type Row = { service_id: string; provider_id: string; provider_name: string; name: string; short_description: string; category: string; price_amount: string; asset_id: string; current_version: number; specification_hash: string; status: string };

export default function Catalogue() {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const search = (query = q, cat = category) => {
    const p = new URLSearchParams();
    if (query) p.set("q", query);
    if (cat) p.set("category", cat);
    api<{ results: Row[] }>(`/api/services?${p}`).then((r) => { setRows(r.results); setError(null); }).catch(setError);
  };
  useEffect(() => { search("", ""); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-6">
      <div className="space-y-2 max-w-3xl">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Hire against a specification, not a listing.</h1>
        <p className="text-muted">
          Every service here is a versioned, machine-readable specification: required inputs, expected outputs, acceptance
          criteria and evidence. A job commits to one exact version by hash, the agreement contract holds the payment, and
          every outcome produces a completion record anyone can re-verify. People and agents read the same data.
        </p>
      </div>
      <form className="flex flex-col sm:flex-row gap-2" onSubmit={(e) => { e.preventDefault(); search(); }}>
        <input className="input" placeholder="Search services (e.g. csv)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        <select className="input sm:!w-56" value={category} onChange={(e) => { setCategory(e.target.value); search(q, e.target.value); }} aria-label="Category">
          <option value="">All categories</option>
          <option value="data-services">data-services</option>
          <option value="document-services">document-services</option>
          <option value="research">research</option>
        </select>
        <button className="btn btn-primary">Search</button>
      </form>
      <ErrorBox error={error} />
      {rows && rows.length === 0 && <p className="text-muted">No services match. Search results reflect published specifications only, not quality.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {rows?.map((s) => (
          <Link key={s.service_id} href={`/services/${s.service_id}`} className="card p-5 hover:border-accent transition-colors block">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-semibold text-lg leading-snug">{s.name}</h2>
              <span className="font-semibold whitespace-nowrap">{money(s.price_amount, s.asset_id)}</span>
            </div>
            <p className="text-sm text-muted mt-1">{s.short_description}</p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
              <span>{s.category}</span>
              <span>by {s.provider_name}</span>
              <span>version {s.current_version}</span>
              <Hash value={s.specification_hash} label="spec" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
