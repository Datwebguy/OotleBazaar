"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, Section, ErrorBox, ApiError, Avatar } from "@/components/ui";
import { ServiceCard } from "@/components/ServiceCard";

const OUTCOME_LABEL: Record<string, string> = { approved: "Approved", approved_after_revision: "Approved after revision", timeout_settled: "Paid after review window ended", refunded: "Refunded" };

export default function Page() {
  return <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}><ProviderPage /></Suspense>;
}

function ProviderPage() {
  const { id } = useParams<{ id: string }>();
  const [p, setP] = useState<any>(null);
  const [error, setError] = useState<ApiError | null>(null);
  useEffect(() => { api(`/api/providers/${id}`).then(setP).catch(setError); }, [id]);
  if (error) return <ErrorBox error={error} />;
  if (!p) return <p className="text-muted-foreground">Loading…</p>;
  const h = p.history;
  const stats: [string, number][] = [
    ["Paid orders", h.total_funded_jobs],
    ["Approved by buyer", h.buyer_approved_jobs],
    ["Approved first time", h.first_submission_approvals],
    ["Approved after revision", h.approved_after_revision],
    ["Paid after review window", h.timeout_settled_jobs],
    ["Refunded", h.refunded_jobs],
  ];
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Avatar name={p.provider.display_name} size={64} />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{p.provider.display_name}</h1>
          <p className="text-muted-foreground">{p.provider.description}</p>
        </div>
      </div>
      <Section title="Order history" aside={<span className="text-xs text-muted-foreground">counted from completion records</span>}>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {stats.map(([k, n]) => (
            <div key={k} className="rounded-lg bg-foreground/[0.03] p-4"><div className="text-2xl font-bold">{n}</div><div className="text-xs text-muted-foreground">{k}</div></div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-3">Each number counts recorded outcomes. Orders paid because a review window ended are counted separately from approvals. This is a record, not a rating.</p>
        {h.records.length > 0 && (
          <ul className="mt-4 divide-y divide-border text-sm">
            {h.records.map((r: any) => (
              <li key={r.id} className="py-2 flex justify-between gap-2"><Link className="underline" href={`/records/${r.id}`}>{OUTCOME_LABEL[r.outcome] ?? r.outcome}</Link><span className="text-muted-foreground">{new Date(r.completed_at).toLocaleDateString()}</span></li>
            ))}
          </ul>
        )}
      </Section>
      <div>
        <h2 className="text-xl font-bold mb-3">Services</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {p.services.map((s: any) => <ServiceCard key={s.id} s={{ service_id: s.id, provider_id: p.provider.id, provider_name: p.provider.display_name, name: s.name, short_description: s.short_description, category: s.category, price_amount: s.price_amount, asset_id: s.asset_id, current_version: s.current_version }} />)}
        </div>
      </div>
    </div>
  );
}
