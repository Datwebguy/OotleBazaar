"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense } from "react";
import { useEffect, useState } from "react";
import { api, Hash, Section, ErrorBox, ApiError } from "@/components/ui";

const OUTCOME_TEXT: Record<string, string> = {
  approved: "Buyer approved the first delivery; the contract released payment to the provider.",
  approved_after_revision: "Buyer approved a delivery after a permitted revision; the contract released payment.",
  timeout_settled: "The buyer did not act before the review deadline; the provider claimed settlement. This is not a buyer approval.",
  refunded: "No delivery by the deadline; the contract returned the funds to the buyer.",
  cancelled: "The agreement was cancelled under a valid path.",
};

function RecordPage() {
  const { id } = useParams<{ id: string }>();
  const [v, setV] = useState<any>(null);
  const [error, setError] = useState<ApiError | null>(null);
  useEffect(() => { api(`/api/completions/${id}/verify`).then(setV).catch(setError); }, [id]);
  if (error) return <ErrorBox error={error} />;
  if (!v) return <p className="text-muted">Verifying…</p>;
  const r = v.record;
  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <p className="text-sm text-muted">Completion record <code className="mono">{r.id}</code></p>
        <h1 className="text-2xl font-bold mt-1">Outcome: {r.outcome.replace(/_/g, " ")}</h1>
        <p className="mt-2">{OUTCOME_TEXT[r.outcome]}</p>
        <p className="text-sm text-muted mt-1">{r.buyer_name} hired <Link className="underline" href={`/providers/${r.provider_id}`}>{r.provider_name}</Link> · service <Link className="underline" href={`/services/${r.service_id}?version=${r.service_version}`}>v{r.service_version}</Link> · settled at epoch {r.completed_epoch} on {r.network}</p>
      </div>
      <Section title="Independent re-verification" aside={<span className={`text-sm font-semibold ${v.summary === "failed" ? "text-bad" : v.summary === "verified" ? "text-ok" : "text-warn-ink"}`}>{v.summary.replace(/_/g, " ")}</span>}>
        <ul className="space-y-2 text-sm">
          {v.checks.map((c: any) => (
            <li key={c.check} className="flex gap-3 items-start">
              <span className={`mono text-xs font-bold w-24 shrink-0 ${c.result === "pass" ? "text-ok" : c.result === "fail" ? "text-bad" : "text-warn-ink"}`}>{c.result.toUpperCase()}</span>
              <span><code className="mono text-xs">{c.check}</code><div className="text-xs text-muted break-all">{c.detail}</div></span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted mt-3">{v.note}</p>
      </Section>
      <Section title="What this record references">
        <dl className="text-sm space-y-1.5">
          <div className="flex justify-between gap-2"><dt className="text-muted">Service spec hash</dt><dd><Hash value={r.service_spec_hash} /></dd></div>
          <div className="flex justify-between gap-2"><dt className="text-muted">Agreement hash</dt><dd><Hash value={r.agreement_hash} /></dd></div>
          <div className="flex justify-between gap-2"><dt className="text-muted">Evidence commitment</dt><dd><Hash value={r.evidence_hash} /></dd></div>
          <div className="flex justify-between gap-2"><dt className="text-muted">Settlement transaction</dt><dd><Hash value={r.settlement_transaction_id} /></dd></div>
          <div className="flex justify-between gap-2"><dt className="text-muted">Contract component</dt><dd><Hash value={r.contract_component_address} /></dd></div>
        </dl>
        <p className="text-xs text-muted mt-3">To verify yourself: fetch the spec version from <code className="mono">/api/services/{r.service_id}/versions/{r.service_version}</code>, canonicalize it with RFC 8785 and compute SHA-256. Repeat for the agreement. Parties can download the delivered files and hash them.</p>
      </Section>
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<p className="text-muted">Loading…</p>}><RecordPage /></Suspense>;
}
