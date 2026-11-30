"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, ErrorBox, ApiError, CATEGORY_LABEL } from "@/components/ui";
import { ServiceCard, ServiceRow } from "@/components/ServiceCard";

export default function Page() {
  return <Suspense><Explore /></Suspense>;
}

function Explore() {
  const params = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState(params.get("q") ?? "");
  const category = params.get("category") ?? "";
  const [rows, setRows] = useState<ServiceRow[] | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  useEffect(() => {
    const p = new URLSearchParams();
    if (params.get("q")) p.set("q", params.get("q")!);
    if (category) p.set("category", category);
    api<{ results: ServiceRow[] }>(`/api/services?${p}`).then((r) => { setRows(r.results); setError(null); }).catch(setError);
  }, [params, category]);
  const go = (next: Record<string, string>) => {
    const p = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) v ? p.set(k, v) : p.delete(k);
    router.push(`/explore?${p}`);
  };
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Explore services</h1>
      <form className="flex gap-2 max-w-2xl" onSubmit={(e) => { e.preventDefault(); go({ q }); }}>
        <input className="input !py-2.5" placeholder="Search services" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        <button className="btn btn-primary">Search</button>
      </form>
      <div className="flex flex-wrap gap-2 text-sm">
        <button onClick={() => go({ category: "" })} className={`rounded-full border px-3 py-1 ${!category ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>All</button>
        {Object.entries(CATEGORY_LABEL).map(([k, v]) => (
          <button key={k} onClick={() => go({ category: k })} className={`rounded-full border px-3 py-1 ${category === k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>{v}</button>
        ))}
      </div>
      <ErrorBox error={error} />
      {rows?.length === 0 && <p className="text-muted-foreground">No services match your search.</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{rows?.map((s) => <ServiceCard key={s.service_id} s={s} />)}</div>
    </div>
  );
}
