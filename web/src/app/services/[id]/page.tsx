"use client";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, upload, money, Hash, Section, ErrorBox, ApiError, NeedActor, useSession } from "@/components/ui";
import type { ServiceSpec } from "@/lib/spec";
import { NETWORKS, approxDuration } from "@/lib/network";

type Svc = {
  service_id: string; provider: { id: string; display_name: string }; status: string; current_version: number; version: number; is_current: boolean;
  specification: ServiceSpec; specification_hash: string; canonicalization: string; hash_algorithm: string;
  versions: { version: number; specification_hash: string; created_at: string }[];
};

export default function Page() {
  return <Suspense><ServicePage /></Suspense>;
}

function ServicePage() {
  const { id } = useParams<{ id: string }>();
  const version = useSearchParams().get("version");
  const [svc, setSvc] = useState<Svc | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  useEffect(() => {
    api<Svc>(version ? `/api/services/${id}/versions/${version}` : `/api/services/${id}`).then(setSvc).catch(setError);
  }, [id, version]);
  if (error) return <ErrorBox error={error} />;
  if (!svc) return <p className="text-muted">Loading…</p>;
  const s = svc.specification;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="space-y-5 min-w-0">
        <div>
          <p className="text-sm text-muted">{s.category} · <Link className="underline" href={`/providers/${svc.provider.id}`}>{svc.provider.display_name}</Link></p>
          <h1 className="text-2xl font-bold tracking-tight mt-1">{s.name}</h1>
          <p className="text-muted mt-2">{s.full_description}</p>
          {!svc.is_current && <p className="mt-2 text-sm text-warn-ink bg-warn-bg rounded p-2">You are viewing version {svc.version}. The current version is {svc.current_version}.</p>}
        </div>
        <Section title="Required inputs">
          <FieldTable rows={s.inputs.map((f) => ({ name: f.name, type: f.type, required: f.required, description: f.description, extra: f.validation?.allowed?.join(" | ") ?? f.validation?.media_types?.join(", ") }))} />
        </Section>
        <Section title="Expected outputs">
          <FieldTable rows={s.outputs.map((f) => ({ name: f.name, type: f.type, description: f.description, extra: f.format }))} />
        </Section>
        <Section title="Acceptance criteria">
          <ol className="space-y-2 text-sm">
            {s.acceptance_criteria.map((c) => (
              <li key={c.criterion_id} className="flex gap-3">
                <code className="mono text-xs text-muted shrink-0 pt-0.5">{c.criterion_id}</code>
                <span>{c.description} <span className="text-muted">Checked by: {c.validation_method}.</span>{c.required ? "" : " (optional)"}</span>
              </li>
            ))}
          </ol>
        </Section>
        <Section title="Delivery, revisions and evidence">
          <ul className="text-sm space-y-1">
            <li>Provider&apos;s stated turnaround: {s.delivery.delivery_time_value} {s.delivery.delivery_time_unit}. Method: {s.delivery.delivery_method}</li>
            <li>Evidence: {s.delivery.evidence_types.join(", ")}</li>
            <li>Revisions: {s.revision_policy.revisions_allowed ? `${s.revision_policy.maximum_revisions} allowed. ${s.revision_policy.revision_conditions}` : "none"}</li>
            <li>Payment: {s.pricing.payment_terms}</li>
          </ul>
        </Section>
        <Section title="Versions and integrity">
          <p className="text-sm text-muted mb-2">Published versions never change. Jobs reference one version by its {svc.hash_algorithm} hash over the {svc.canonicalization} canonical JSON.</p>
          <ul className="text-sm space-y-1">
            {svc.versions.map((v) => (
              <li key={v.version} className="flex flex-wrap gap-2 items-center">
                <Link className="underline" href={`/services/${svc.service_id}?version=${v.version}`}>v{v.version}</Link>
                <Hash value={v.specification_hash} />
                {v.version === svc.current_version && <span className="text-xs text-muted">current</span>}
              </li>
            ))}
          </ul>
          <details className="mt-3">
            <summary className="text-sm cursor-pointer text-muted">Machine-readable specification (what agents read)</summary>
            <pre className="mono text-xs overflow-auto max-h-80 mt-2 p-3 rounded bg-bg">{JSON.stringify(s, null, 2)}</pre>
          </details>
        </Section>
      </div>
      <aside className="space-y-4">
        <div className="card p-5 lg:sticky lg:top-4">
          <div className="text-2xl font-bold">{money(s.pricing.price_amount, s.pricing.asset_id)}</div>
          <p className="text-xs text-muted mb-4">Fixed price · held by the agreement contract until settlement</p>
          {svc.is_current ? <HireForm svc={svc} /> : <p className="text-sm text-muted">Only the current version can be hired.</p>}
        </div>
      </aside>
    </div>
  );
}

function FieldTable({ rows }: { rows: { name: string; type: string; required?: boolean; description: string; extra?: string }[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className="border-b border-line last:border-0 align-top">
              <td className="py-2 pr-3"><code className="mono text-xs">{r.name}</code>{r.required === false && <div className="text-xs text-muted">optional</div>}</td>
              <td className="py-2 pr-3 text-xs text-muted whitespace-nowrap">{r.type}</td>
              <td className="py-2">{r.description}{r.extra && <div className="text-xs text-muted mt-0.5">{r.extra}</div>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type Prepared = { agreement: any; agreement_hash: string; network: string };

function HireForm({ svc }: { svc: Svc }) {
  const { session } = useSession();
  const router = useRouter();
  const [inputs, setInputs] = useState<Record<string, unknown>>({});
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  if (!session?.actor) return <NeedActor />;
  if (session.actor.id === svc.provider.id) return <p className="text-sm text-muted">This is your service. Switch to a buyer identity to hire it.</p>;

  const set = (k: string, v: unknown) => { setInputs((p) => ({ ...p, [k]: v })); setPrepared(null); };
  const prepare = async () => {
    setBusy(true); setError(null);
    try { setPrepared(await api<Prepared>("/api/jobs/prepare", { json: { service_id: svc.service_id, version: svc.version, inputs, network: "simulation" } })); }
    catch (e) { setError(e as ApiError); } finally { setBusy(false); }
  };
  const confirm = async () => {
    setBusy(true); setError(null);
    try { const j = await api<{ job_id: string }>("/api/jobs", { json: { prepared, inputs } }); router.push(`/jobs/${j.job_id}`); }
    catch (e) { setError(e as ApiError); setBusy(false); }
  };

  if (prepared) {
    const a = prepared.agreement;
    const net = NETWORKS[prepared.network as keyof typeof NETWORKS];
    return (
      <div className="space-y-3 text-sm">
        <h3 className="font-semibold">Review the agreement</h3>
        <dl className="space-y-1.5">
          <Row k="Service" v={<>{svc.specification.name} <span className="text-muted">v{a.service.version}</span></>} />
          <Row k="Spec hash" v={<Hash value={a.service.spec_hash} />} />
          <Row k="Price" v={money(a.price.amount, a.price.asset_id)} />
          <Row k="Network" v={net.label} />
          <Row k="Delivery window" v={`${a.windows.delivery_window_epochs} epochs (${approxDuration(a.windows.delivery_window_epochs, net)}) from funding`} />
          <Row k="Review window" v={`${a.windows.review_window_epochs} epochs (${approxDuration(a.windows.review_window_epochs, net)}) after each delivery`} />
          <Row k="Revision window" v={`${a.windows.revision_window_epochs} epochs (${approxDuration(a.windows.revision_window_epochs, net)}) to redeliver`} />
          <Row k="Revisions" v={`${a.max_revisions} allowed`} />
          <Row k="Inputs hash" v={<Hash value={a.inputs_hash} />} />
          <Row k="Agreement hash" v={<Hash value={prepared.agreement_hash} />} />
        </dl>
        <div className="text-xs text-muted space-y-1">
          <p><strong>If you do not review in time:</strong> {a.timeout_outcome}</p>
          <p><strong>Refunds:</strong> {a.refund_conditions.join(" ")}</p>
          <p>Deadlines are enforced in epochs. Day/hour figures are {net.epochEstimateVerified ? "exact for this network" : "estimates"}: {net.epochEstimateSource}</p>
        </div>
        <ErrorBox error={error} />
        <div className="flex gap-2">
          <button className="btn btn-primary" disabled={busy} onClick={confirm}>Confirm and fund (simulated)</button>
          <button className="btn" disabled={busy} onClick={() => setPrepared(null)}>Edit inputs</button>
        </div>
      </div>
    );
  }

  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); prepare(); }}>
      {svc.specification.inputs.map((f) => (
        <div key={f.name}>
          <label className="label" htmlFor={f.name}>{f.name.replace(/_/g, " ")}{f.required ? " *" : ""}</label>
          <InputField f={f} value={inputs[f.name]} onChange={(v) => set(f.name, v)} onError={setError} />
          <p className="text-xs text-muted mt-1">{f.description}</p>
        </div>
      ))}
      <ErrorBox error={error} />
      <button className="btn btn-primary w-full justify-center" disabled={busy}>Prepare agreement</button>
    </form>
  );
}

function InputField({ f, value, onChange, onError }: { f: ServiceSpec["inputs"][number]; value: unknown; onChange: (v: unknown) => void; onError: (e: ApiError) => void }) {
  if (f.type === "enum")
    return (
      <select id={f.name} className="input" value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)}>
        <option value="" disabled>Choose…</option>
        {f.validation?.allowed?.map((o) => <option key={o} value={o}>{o.replace(/_/g, " ")}</option>)}
      </select>
    );
  if (f.type === "file_reference") {
    const v = value as { file_name: string; sha256: string } | undefined;
    return (
      <div>
        <input id={f.name} type="file" accept={f.validation?.media_types?.join(",") ?? ".csv,.txt,.md,.json"} className="text-sm"
          onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; try { onChange(await upload(file)); } catch (err) { onError(err as ApiError); } }} />
        {v && <p className="text-xs mt-1">Uploaded {v.file_name} · <Hash value={v.sha256} label="sha256" /></p>}
      </div>
    );
  }
  if (f.type === "boolean") return <input id={f.name} type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />;
  if (f.type === "integer" || f.type === "number") return <input id={f.name} type="number" step={1} className="input" value={(value as number) ?? ""} onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))} />;
  return <textarea id={f.name} className="input mono" rows={3} placeholder={typeof f.example === "string" ? f.example : ""} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />;
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="flex justify-between gap-3"><dt className="text-muted shrink-0">{k}</dt><dd className="text-right min-w-0">{v}</dd></div>;
}
