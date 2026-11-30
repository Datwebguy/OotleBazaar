"use client";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { fieldLabel, api, upload, money, Hash, Section, Details, ErrorBox, ApiError, NeedActor, useSession, Avatar, CATEGORY_LABEL, humanSpan } from "@/components/ui";
import type { ServiceSpec } from "@/lib/spec";
import { NETWORKS } from "@/lib/network";

type Svc = {
  service_id: string; provider: { id: string; display_name: string }; status: string; current_version: number; version: number; is_current: boolean;
  specification: ServiceSpec; specification_hash: string; canonicalization: string; hash_algorithm: string;
  versions: { version: number; specification_hash: string; created_at: string }[];
};

export default function Page() {
  return <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}><ServicePage /></Suspense>;
}

const typeLabel = (t: string, extra?: string) =>
  ({ file_reference: extra?.includes("csv") ? "CSV file" : "File", string: "Text", enum: "Choice", url: "Link", integer: "Number", number: "Number", boolean: "Yes / no", object: "Structured data" } as Record<string, string>)[t] ?? t;

function ServicePage() {
  const { id } = useParams<{ id: string }>();
  const version = useSearchParams().get("version");
  const [svc, setSvc] = useState<Svc | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  useEffect(() => {
    api<Svc>(version ? `/api/services/${id}/versions/${version}` : `/api/services/${id}`).then(setSvc).catch(setError);
  }, [id, version]);
  if (error) return <ErrorBox error={error} />;
  if (!svc) return <p className="text-muted-foreground">Loading…</p>;
  const s = svc.specification;
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-5 min-w-0">
        <nav className="text-sm text-muted-foreground"><Link href="/explore" className="hover:underline">Explore</Link> / <Link href={`/explore?category=${s.category}`} className="hover:underline">{CATEGORY_LABEL[s.category] ?? s.category}</Link></nav>
        <h1 className="text-3xl font-bold tracking-tight">{s.name}</h1>
        <Link href={`/providers/${svc.provider.id}`} className="inline-flex items-center gap-2 text-sm hover:underline">
          <Avatar name={svc.provider.display_name} size={32} /> <span className="font-medium">{svc.provider.display_name}</span>
        </Link>
        {!svc.is_current && <p className="text-sm rounded-lg bg-amber-400/10 text-amber-300 p-3">You are viewing an earlier version ({svc.version}). <Link className="underline" href={`/services/${svc.service_id}`}>See the current listing</Link>.</p>}
        <p className="text-[15px] leading-relaxed">{s.full_description}</p>

        <Section title="What you provide">
          <ul className="divide-y divide-border">
            {s.inputs.map((f) => (
              <li key={f.name} className="py-2.5 flex gap-4">
                <span className="w-28 shrink-0 text-xs font-medium text-muted-foreground pt-0.5">{typeLabel(f.type, f.validation?.media_types?.join())}{f.required ? "" : " · optional"}</span>
                <span className="text-sm"><span className="font-medium">{fieldLabel(f.name)}</span>: {f.description}
                  {f.validation?.allowed && <span className="block text-xs text-muted-foreground mt-0.5">Options: {f.validation.allowed.map((a) => a.replace(/_/g, " ")).join(" · ")}</span>}
                </span>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="What you receive">
          <ul className="divide-y divide-border">
            {s.outputs.map((f) => (
              <li key={f.name} className="py-2.5 text-sm"><span className="font-medium">{fieldLabel(f.name)}</span>: {f.description} <span className="block text-xs text-muted-foreground mt-0.5">{f.format}</span></li>
            ))}
          </ul>
        </Section>

        <Section title="How the work is accepted">
          <p className="text-sm text-muted-foreground mb-3">You review the delivery against this checklist. It is part of the agreement and cannot change after you order.</p>
          <ul className="space-y-2.5">
            {s.acceptance_criteria.map((c) => (
              <li key={c.criterion_id} className="flex gap-3 text-sm">
                <span className="mt-0.5 h-5 w-5 rounded-full border-2 border-primary shrink-0 grid place-items-center text-primary text-[11px] font-bold">✓</span>
                <span>{c.description}<span className="block text-xs text-muted-foreground">How to check: {c.validation_method}</span></span>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Delivery, revisions and payment">
          <div className="grid sm:grid-cols-3 gap-3 text-sm">
            <Fact k="Typical turnaround" v={`${s.delivery.delivery_time_value} ${s.delivery.delivery_time_unit}`} />
            <Fact k="Revisions included" v={s.revision_policy.revisions_allowed ? String(s.revision_policy.maximum_revisions) : "None"} />
            <Fact k="Payment" v="Held until approval" />
          </div>
          <p className="text-sm text-muted-foreground mt-3">{s.delivery.delivery_method} {s.revision_policy.revisions_allowed ? s.revision_policy.revision_conditions : ""}</p>
        </Section>

        <Details title="Listing details and verification">
          <p className="text-sm text-muted-foreground">Published versions never change. Each order records the exact version it was placed against, identified by a fingerprint (SHA-256 of the listing&apos;s canonical JSON, RFC 8785).</p>
          <ul className="text-sm space-y-1 mt-3">
            {svc.versions.map((v) => (
              <li key={v.version} className="flex flex-wrap gap-2 items-center">
                <Link className="underline" href={`/services/${svc.service_id}?version=${v.version}`}>Version {v.version}</Link>
                <span className="text-muted-foreground text-xs">{new Date(v.created_at).toLocaleDateString()}</span>
                <Hash value={v.specification_hash} />
                {v.version === svc.current_version && <span className="text-xs text-primary font-medium">current</span>}
              </li>
            ))}
          </ul>
          <p className="label mt-4">Machine-readable listing (what agents read)</p>
          <pre className="mono text-xs overflow-auto max-h-72 p-3 rounded-lg bg-foreground/[0.03]">{JSON.stringify(s, null, 2)}</pre>
        </Details>
      </div>

      <aside>
        <div className="card p-5 lg:sticky lg:top-24 shadow-sm">
          <div className="flex items-baseline justify-between">
            <span className="text-3xl font-bold">{money(s.pricing.price_amount, s.pricing.asset_id)}</span>
            <span className="text-xs text-muted-foreground">fixed price</span>
          </div>
          <ul className="text-sm mt-3 space-y-1 text-muted-foreground">
            <li>✓ {s.acceptance_criteria.length}-point acceptance checklist</li>
            <li>✓ {s.revision_policy.maximum_revisions} revision included</li>
            <li>✓ Refund if not delivered within 7 days</li>
          </ul>
          <hr className="my-4 border-border" />
          {svc.is_current ? <Checkout svc={svc} /> : <p className="text-sm text-muted-foreground">Only the current version can be ordered.</p>}
        </div>
      </aside>
    </div>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return <div className="rounded-lg bg-foreground/[0.03] p-3"><div className="text-xs text-muted-foreground">{k}</div><div className="font-semibold mt-0.5">{v}</div></div>;
}

type Prepared = { agreement: any; agreement_hash: string; network: string };

function Checkout({ svc }: { svc: Svc }) {
  const { session } = useSession();
  const router = useRouter();
  const [inputs, setInputs] = useState<Record<string, unknown>>({});
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  if (!session?.actor) return <NeedActor purpose="order this service" />;
  if (session.actor.id === svc.provider.id) return <p className="text-sm text-muted-foreground">This is your listing. <Link className="underline" href="/publish">Edit it</Link> by publishing a new version.</p>;

  const set = (k: string, v: unknown) => { setInputs((p) => ({ ...p, [k]: v })); setPrepared(null); };
  const prepare = async () => {
    setBusy(true); setError(null);
    try { setPrepared(await api<Prepared>("/api/jobs/prepare", { json: { service_id: svc.service_id, version: svc.version, inputs } })); }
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
    const dur = (epochs: number) => humanSpan(epochs * net.epochSecondsEstimate);
    return (
      <div className="space-y-4 text-sm">
        <h3 className="font-semibold text-base">Review your agreement</h3>
        <dl className="space-y-2">
          <Row k="Price" v={<strong>{money(a.price.amount, a.price.asset_id)}</strong>} />
          <Row k="Delivery due" v={`within ${dur(a.windows.delivery_window_epochs)} of payment`} />
          <Row k="Your review window" v={`${dur(a.windows.review_window_epochs)} after each delivery`} />
          <Row k="Revisions" v={`${a.max_revisions} included (provider has ${dur(a.windows.revision_window_epochs)} to redeliver)`} />
        </dl>
        <div className="rounded-lg bg-foreground/[0.03] p-3 space-y-2 text-xs">
          <p><strong>If the provider misses a deadline,</strong> you can claim a full refund.</p>
          <p><strong>If you don&apos;t review in time,</strong> the provider can claim payment. This is recorded as a timed-out review, not as your approval.</p>
          <p className="text-muted-foreground">Deadlines are enforced by the contract in network epochs; times shown are close estimates.</p>
        </div>
        <details className="text-xs">
          <summary className="cursor-pointer text-muted-foreground">Agreement fingerprints</summary>
          <div className="mt-2 space-y-1">
            <div><Hash value={prepared.agreement_hash} label="Agreement" /></div>
            <div><Hash value={a.service.spec_hash} label={`Listing v${a.service.version}`} /></div>
            <div><Hash value={a.inputs_hash} label="Your inputs" /></div>
          </div>
        </details>
        <ErrorBox error={error} />
        <button className="btn btn-primary w-full justify-center !py-2.5" disabled={busy} onClick={confirm}>{session.practice ? `Agree and pay ${money(a.price.amount, a.price.asset_id)}` : "Agree and continue to payment"}</button>
        <button className="btn w-full justify-center" disabled={busy} onClick={() => setPrepared(null)}>Back</button>
        <p className="text-xs text-muted-foreground text-center">{session.practice ? "Practice mode. No real funds move." : "Next you approve the payment in your wallet. It is held by the agreement contract until the work is settled."}</p>
      </div>
    );
  }

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); prepare(); }}>
      <h3 className="font-semibold">Order details</h3>
      {svc.specification.inputs.map((f) => (
        <div key={f.name}>
          <label className="label normal-case !text-[13px] !tracking-normal" htmlFor={f.name}>{fieldLabel(f.name)}{f.required ? "" : " (optional)"}</label>
          <InputField f={f} value={inputs[f.name]} onChange={(v) => set(f.name, v)} onError={setError} />
          <p className="text-xs text-muted-foreground mt-1">{f.description}</p>
        </div>
      ))}
      <ErrorBox error={error} />
      <button className="btn btn-primary w-full justify-center !py-2.5" disabled={busy}>Continue</button>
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
    const v = value as { file_name: string; size_bytes: number } | undefined;
    return (
      <label htmlFor={f.name} className="block rounded-lg border border-dashed border-border p-3 text-sm cursor-pointer hover:border-primary">
        <input id={f.name} type="file" className="sr-only" accept={f.validation?.media_types?.join(",") ?? ".csv,.txt,.md,.json"}
          onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; try { onChange(await upload(file)); } catch (err) { onError(err as ApiError); } }} />
        {v ? <span>📄 {v.file_name} <span className="text-muted-foreground">· {(v.size_bytes / 1024).toFixed(1)} KB · uploaded</span></span> : <span className="text-muted-foreground">Choose a file…</span>}
      </label>
    );
  }
  if (f.type === "boolean") return <input id={f.name} type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />;
  if (f.type === "integer" || f.type === "number") return <input id={f.name} type="number" step={1} className="input" value={(value as number) ?? ""} onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))} />;
  if (f.type === "url") return <input id={f.name} type="url" className="input" placeholder="https://" value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />;
  return <textarea id={f.name} className="input" rows={3} placeholder={typeof f.example === "string" ? f.example : ""} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />;
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="flex justify-between gap-3"><dt className="text-muted-foreground shrink-0">{k}</dt><dd className="text-right">{v}</dd></div>;
}
