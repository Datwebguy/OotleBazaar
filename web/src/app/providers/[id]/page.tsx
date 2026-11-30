"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense } from "react";
import { useEffect, useState } from "react";
import { api, money, Section, ErrorBox, ApiError } from "@/components/ui";

function ProviderPage() {
  const { id } = useParams<{ id: string }>();
  const [p, setP] = useState<any>(null);
  const [error, setError] = useState<ApiError | null>(null);
  useEffect(() => { api(`/api/providers/${id}`).then(setP).catch(setError); }, [id]);
  if (error) return <ErrorBox error={error} />;
  if (!p) return <p className="text-muted">Loading…</p>;
  const h = p.history;
  const stats: [string, number][] = [
    ["Funded jobs", h.total_funded_jobs],
    ["Buyer-approved", h.buyer_approved_jobs],
    ["First-submission approvals", h.first_submission_approvals],
    ["Approved after revision", h.approved_after_revision],
    ["Timeout-settled", h.timeout_settled_jobs],
    ["Refunded", h.refunded_jobs],
  ];
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{p.provider.display_name}</h1>
        <p className="text-muted mt-1">{p.provider.description}</p>
      </div>
      <Section title="Recorded outcomes" aside={<span className="text-xs text-muted">derived from completion records</span>}>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {stats.map(([k, n]) => (
            <div key={k} className="rounded-lg border border-line p-3">
              <div className="text-2xl font-bold">{n}</div>
              <div className="text-xs text-muted">{k}</div>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted mt-3">{h.note}</p>
        {h.records.length > 0 && (
          <ul className="mt-3 text-sm space-y-1">
            {h.records.map((r: any) => (
              <li key={r.id}><Link className="underline" href={`/records/${r.id}`}>{r.outcome.replace(/_/g, " ")}</Link> <span className="text-muted">· epoch {r.completed_epoch}</span></li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Services">
        <ul className="space-y-2">
          {p.services.map((s: any) => (
            <li key={s.id} className="flex flex-wrap justify-between gap-2 text-sm">
              <Link className="underline font-medium" href={`/services/${s.id}`}>{s.name}</Link>
              <span>{money(s.price_amount, s.asset_id)} · v{s.current_version}</span>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<p className="text-muted">Loading…</p>}><ProviderPage /></Suspense>;
}
