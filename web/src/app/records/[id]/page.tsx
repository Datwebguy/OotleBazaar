"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, Hash, Section, Details, ErrorBox, ApiError, Avatar } from "@/components/ui";

const OUTCOME: Record<string, { title: string; body: string; tone: string }> = {
  approved: { title: "Approved on first delivery", body: "The buyer approved the delivery and the agreement released payment to the provider.", tone: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" },
  approved_after_revision: { title: "Approved after a revision", body: "The buyer requested the included revision, then approved the revised delivery. Payment was released.", tone: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" },
  timeout_settled: { title: "Paid after the review window ended", body: "The buyer did not review before the deadline, so the provider claimed payment. This is not a buyer approval.", tone: "bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200" },
  refunded: { title: "Refunded", body: "The provider did not deliver in time, and the agreement returned the full payment to the buyer.", tone: "bg-stone-200 text-stone-900 dark:bg-stone-800 dark:text-stone-200" },
  cancelled: { title: "Cancelled", body: "The agreement was cancelled.", tone: "bg-stone-200 text-stone-900" },
};
const CHECK_LABEL: Record<string, string> = {
  service_spec_hash: "Listing version matches its fingerprint",
  agreement_hash: "Agreement matches its fingerprint",
  agreement_references_spec: "Agreement points to that exact listing version",
  evidence_commitment: "Delivered files match the delivery fingerprint",
  settlement_transaction: "Settlement confirmed on Tari Ootle",
};

export default function Page() {
  return <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}><RecordPage /></Suspense>;
}

function RecordPage() {
  const { id } = useParams<{ id: string }>();
  const [v, setV] = useState<any>(null);
  const [error, setError] = useState<ApiError | null>(null);
  useEffect(() => { api(`/api/completions/${id}/verify`).then(setV).catch(setError); }, [id]);
  if (error) return <ErrorBox error={error} />;
  if (!v) return <p className="text-muted-foreground">Checking record…</p>;
  const r = v.record;
  const o = OUTCOME[r.outcome];
  const passed = v.checks.filter((c: any) => c.result === "pass").length;
  return (
    <div className="space-y-5 max-w-3xl">
      <p className="text-sm text-muted-foreground">Completion record</p>
      <div className="card p-6">
        <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${o.tone}`}>{o.title}</span>
        <p className="mt-3 text-[15px]">{o.body}</p>
        <div className="mt-4 grid sm:grid-cols-3 gap-3 text-sm">
          <div className="rounded-lg bg-foreground/[0.03] p-3"><div className="text-xs text-muted-foreground">Provider</div><Link href={`/providers/${r.provider_id}`} className="font-medium flex items-center gap-1.5 mt-1 hover:underline"><Avatar name={r.provider_name} size={20} />{r.provider_name}</Link></div>
          <div className="rounded-lg bg-foreground/[0.03] p-3"><div className="text-xs text-muted-foreground">Service</div><Link href={`/services/${r.service_id}?version=${r.service_version}`} className="font-medium mt-1 block hover:underline">Listing version {r.service_version}</Link></div>
          <div className="rounded-lg bg-foreground/[0.03] p-3"><div className="text-xs text-muted-foreground">Completed</div><div className="font-medium mt-1">{new Date(r.completed_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</div></div>
        </div>
      </div>
      <Section title="Independent check" aside={<span className="text-sm text-muted-foreground">{passed} of {v.checks.length} confirmed</span>}>
        <ul className="space-y-2.5">
          {v.checks.map((c: any) => (
            <li key={c.check} className="flex gap-3 text-sm">
              <span className={`mt-0.5 h-5 w-5 rounded-full grid place-items-center text-[11px] font-bold shrink-0 ${c.result === "pass" ? "bg-emerald-600 text-white" : c.result === "fail" ? "bg-red-600 text-white" : "bg-amber-400 text-black"}`}>{c.result === "pass" ? "✓" : c.result === "fail" ? "✕" : "…"}</span>
              <span>{CHECK_LABEL[c.check] ?? (c.check.startsWith("file_hash:") ? `File “${c.check.slice(10).replace(/_/g, " ")}” is unchanged since delivery` : c.check)}
                {c.result !== "pass" && <span className="block text-xs text-muted-foreground">{c.detail}</span>}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground mt-4">These checks confirm the records and files have not changed. They do not judge whether the work was good.</p>
      </Section>
      <Details title="Fingerprints and references">
        <dl className="text-xs space-y-2">
          <div><dt className="text-muted-foreground">Listing fingerprint</dt><dd><Hash value={r.service_spec_hash} /></dd></div>
          <div><dt className="text-muted-foreground">Agreement fingerprint</dt><dd><Hash value={r.agreement_hash} /></dd></div>
          <div><dt className="text-muted-foreground">Delivery fingerprint</dt><dd><Hash value={r.evidence_hash} /></dd></div>
          <div><dt className="text-muted-foreground">Settlement reference</dt><dd><Hash value={r.settlement_transaction_id} /></dd></div>
          <div><dt className="text-muted-foreground">Agreement contract</dt><dd><Hash value={r.contract_component_address} /></dd></div>
        </dl>
        <p className="text-xs text-muted-foreground mt-3">Check it yourself: fetch the listing at <code className="mono">/api/services/{r.service_id}/versions/{r.service_version}</code>, canonicalize the JSON (RFC 8785) and compute SHA-256. Do the same for the agreement. The buyer and provider can download the files and hash them.</p>
      </Details>
    </div>
  );
}
