"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense } from "react";
import { useCallback, useEffect, useState } from "react";
import { api, upload, money, Hash, Section, Status, ErrorBox, ApiError, EpochDeadline, NeedActor, useActorReload, useSession } from "@/components/ui";

type Job = any;

function JobPage() {
  const { id } = useParams<{ id: string }>();
  const { session } = useSession();
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const load = useCallback(() => { api<Job>(`/api/jobs/${id}`).then((j) => { setJob(j); setError(null); }).catch((e) => { setJob(null); setError(e); }); }, [id]);
  useEffect(() => { if (session?.actor) load(); }, [session?.actor, load]);
  useActorReload(load);
  if (!session?.actor) return <NeedActor />;
  if (error && !job) return <ErrorBox error={error} />;
  if (!job) return <p className="text-muted">Loading…</p>;

  const c = job.contract;
  const role = job.viewer_role as "buyer" | "provider";
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-5 min-w-0">
        <div>
          <p className="text-sm text-muted">Job <code className="mono">{job.job_id}</code> · you are the <strong>{role}</strong></p>
          <h1 className="text-2xl font-bold mt-1">{job.service.name} <span className="text-muted text-lg">v{job.service.version}</span></h1>
          <div className="flex flex-wrap items-center gap-3 mt-2">
            <Status value={job.status} />
            {job.derived_status !== c?.state && <span className="text-sm text-warn-ink bg-warn-bg rounded px-2 py-0.5">{job.derived_status}</span>}
            <span className="text-sm text-muted">{job.buyer.display_name} → {job.provider.display_name}</span>
          </div>
        </div>

        <Actions job={job} role={role} onDone={load} />

        <Section title="Deliveries and evidence">
          {job.deliveries.length === 0 && <p className="text-sm text-muted">No delivery yet.</p>}
          <ol className="space-y-4">
            {job.deliveries.map((d: any) => (
              <li key={d.id} className="border-l-2 border-accent pl-3">
                <div className="text-sm font-semibold">Delivery {d.delivery_number} <span className="text-muted font-normal">at epoch {d.submitted_epoch}</span></div>
                <p className="text-sm mt-1 whitespace-pre-wrap">{d.description}</p>
                <ul className="mt-2 space-y-1 text-sm">
                  {d.evidence.map((e: any) => (
                    <li key={e.file_id} className="flex flex-wrap items-center gap-2">
                      <code className="mono text-xs">{e.output_name}</code>
                      <a className="underline" href={e.url}>{e.metadata?.file_name ?? "download"}</a>
                      <Hash value={e.sha256} label="sha256" />
                    </li>
                  ))}
                </ul>
                <div className="text-xs mt-1"><Hash value={d.evidence_commitment} label="evidence commitment (recorded by contract)" /></div>
              </li>
            ))}
          </ol>
          {job.revision && (
            <div className="mt-4 rounded bg-warn-bg text-warn-ink p-3 text-sm">
              <strong>Revision requested</strong> on delivery {job.revision.delivery_number} at epoch {job.revision.requested_epoch}: {job.revision.reason}
              <div className="text-xs mt-1">Unmet criteria: {job.revision.unmet_criteria.join(", ")} · redeliver by epoch {job.revision.revision_deadline_epoch}</div>
            </div>
          )}
        </Section>

        <Section title="Acceptance criteria">
          <ul className="text-sm space-y-1">
            {job.acceptance_criteria.map((a: any) => <li key={a.criterion_id}><code className="mono text-xs text-muted">{a.criterion_id}</code> {a.description}</li>)}
          </ul>
        </Section>

        <Section title="History">
          <ol className="text-sm space-y-2">
            {job.events.map((e: any, i: number) => (
              <li key={i} className="flex flex-wrap gap-x-3 gap-y-0.5">
                <span className="mono text-xs text-muted w-20">{e.epoch != null ? `epoch ${e.epoch}` : ""}</span>
                <span className="font-medium">{e.event_type}</span>
                {e.previous_status && <span className="text-muted">{e.previous_status} → {e.new_status}</span>}
                {e.actor_kind === "agent" && <span className="text-xs rounded bg-bg px-1.5">via agent</span>}
                {e.transaction_id && <Hash value={e.transaction_id} label="tx" />}
              </li>
            ))}
          </ol>
        </Section>

        <Section title="Your inputs (private to buyer and provider)">
          <pre className="mono text-xs overflow-auto max-h-60 p-3 rounded bg-bg">{JSON.stringify(job.inputs, null, 2)}</pre>
        </Section>
      </div>

      <aside className="space-y-4">
        <Section title="Agreement">
          <dl className="text-sm space-y-1.5">
            <div className="flex justify-between"><dt className="text-muted">Amount</dt><dd className="font-semibold">{money(job.amount, job.asset_id)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Network</dt><dd>{job.network_label}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-muted">Agreement</dt><dd><Hash value={job.agreement_hash} /></dd></div>
            <div className="flex justify-between gap-2"><dt className="text-muted">Spec v{job.service.version}</dt><dd><Hash value={job.service.specification_hash} /></dd></div>
            <div className="flex justify-between gap-2"><dt className="text-muted">Component</dt><dd><Hash value={job.contract_component_address} /></dd></div>
          </dl>
        </Section>
        {c && (
          <Section title="Contract state" aside={<span className="mono text-xs">{c.state}</span>}>
            <div className="text-sm mb-2">Vault: <strong>{money(c.vault, job.asset_id)}</strong>{c.paid_to && <span className="text-muted"> · paid to {c.paid_to}</span>}</div>
            <EpochDeadline label="Delivery deadline" epoch={c.delivery_deadline} current={job.current_epoch} network={job.network} />
            <EpochDeadline label="Review deadline" epoch={c.review_deadline} current={job.current_epoch} network={job.network} />
            <EpochDeadline label="Revision deadline" epoch={c.revision_deadline} current={job.current_epoch} network={job.network} />
            <p className="text-xs text-muted mt-2">Revisions used {c.revisions_used}/{job.max_revisions}. You can act while the epoch is at or before a deadline; the other party&apos;s claim opens the epoch after.</p>
          </Section>
        )}
        {job.simulated && <SimClock epoch={job.current_epoch} onChange={load} />}
        {job.completion_record_id && (
          <Link href={`/records/${job.completion_record_id}`} className="btn btn-primary w-full justify-center">View completion record</Link>
        )}
        <Section title="Transactions">
          <ul className="text-xs space-y-1">
            {job.transactions.map((t: any) => (
              <li key={t.transaction_id} className="flex justify-between gap-2"><span>{t.transaction_type}</span><span className="text-muted">{t.status}</span><Hash value={t.transaction_id} /></li>
            ))}
          </ul>
        </Section>
      </aside>
    </div>
  );
}

function SimClock({ epoch, onChange }: { epoch: number; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  const adv = async (n: number) => { setBusy(true); try { await api("/api/sim/clock", { json: { epochs: n } }); onChange(); } finally { setBusy(false); } };
  return (
    <div className="card p-4 text-sm">
      <div className="flex justify-between items-baseline"><span className="font-semibold">Simulation clock</span><span className="mono">epoch {epoch}</span></div>
      <p className="text-xs text-muted mt-1">1 simulated epoch = 1 simulated hour. Advance time to try deadline paths. Shared by every demo job.</p>
      <div className="flex flex-wrap gap-2 mt-2">
        {[1, 24, 49, 169].map((n) => <button key={n} className="btn !py-1 !px-2" disabled={busy} onClick={() => adv(n)}>+{n}</button>)}
      </div>
    </div>
  );
}

function Actions({ job, role, onDone }: { job: any; role: "buyer" | "provider"; onDone: () => void }) {
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (path: string, body: unknown = {}) => {
    setBusy(true); setError(null);
    try { await api(`/api/jobs/${job.job_id}/${path}`, { json: body }); onDone(); } catch (e) { setError(e as ApiError); } finally { setBusy(false); }
  };
  const c = job.contract;
  if (!c) return null;
  const e = job.current_epoch;
  const terminal = ["Released", "TimeoutSettled", "Refunded"].includes(c.state);
  if (terminal) {
    const text = c.state === "Released" ? "The buyer approved the delivery. Payment was released to the provider." : c.state === "TimeoutSettled" ? "The review period ended without buyer action. The provider claimed settlement. This is not a buyer approval." : "The delivery deadline passed without delivery. The buyer was refunded.";
    return <div className="card p-4 text-sm"><strong>Settled.</strong> {text}</div>;
  }

  return (
    <Section title="What you can do now">
      <div className="space-y-4">
        {role === "provider" && (c.state === "Funded" || c.state === "RevisionRequested") && (
          (c.state === "Funded" ? e <= c.delivery_deadline : e <= c.revision_deadline)
            ? <DeliveryForm job={job} busy={busy} onSubmit={(body) => run("deliveries", body)} />
            : <p className="text-sm">The {c.state === "Funded" ? "delivery" : "revision"} deadline has passed. Delivery is closed; the buyer may claim a refund.</p>
        )}
        {role === "provider" && c.state === "Delivered" && (
          e > c.review_deadline
            ? <button className="btn btn-primary" disabled={busy} onClick={() => run("claim-timeout")}>Claim timeout settlement</button>
            : <p className="text-sm text-muted">Waiting for the buyer to review. If they take no action by epoch {c.review_deadline}, you can claim settlement from epoch {c.review_deadline + 1}.</p>
        )}
        {role === "buyer" && c.state === "Delivered" && (e <= c.review_deadline
          ? <ReviewForm job={job} busy={busy} onApprove={() => run("approve", { delivery_number: c.delivery_number })} onRevise={(b) => run("revisions", b)} />
          : <p className="text-sm">Your review period ended at epoch {c.review_deadline}. The provider may now claim timeout settlement.</p>)}
        {role === "buyer" && (c.state === "Funded" || c.state === "RevisionRequested") && (
          (c.state === "Funded" ? e > c.delivery_deadline : e > c.revision_deadline)
            ? <button className="btn btn-primary" disabled={busy} onClick={() => run("refund")}>Claim refund</button>
            : <p className="text-sm text-muted">Waiting for the provider to {c.state === "Funded" ? "deliver" : "redeliver"}. If nothing arrives by epoch {c.state === "Funded" ? c.delivery_deadline : c.revision_deadline}, you can claim a refund from the epoch after.</p>
        )}
        <ErrorBox error={error} />
      </div>
    </Section>
  );
}

function DeliveryForm({ job, busy, onSubmit }: { job: any; busy: boolean; onSubmit: (b: unknown) => void }) {
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<Record<string, { id: string; sha256: string; file_name: string }>>({});
  const [err, setErr] = useState<ApiError | null>(null);
  const specOutputs: { name: string; description: string; format: string }[] = job.outputs;
  return (
    <form className="space-y-3" onSubmit={(ev) => { ev.preventDefault(); onSubmit({ description, outputs: Object.entries(files).map(([output_name, f]) => ({ output_name, file_id: f.id })) }); }}>
      <p className="text-sm">Upload the outputs. Each file is hashed (SHA-256) on upload, and the evidence commitment is recorded by the contract.</p>
      {specOutputs.map(({ name: o, description, format }) => (
        <div key={o}>
          <label className="label">{o.replace(/_/g, " ")}</label>
          <input type="file" className="text-sm" accept=".csv,.md,.txt,.json" onChange={async (ev) => { const f = ev.target.files?.[0]; if (!f) return; try { const u = await upload(f); setFiles((p) => ({ ...p, [o]: u })); } catch (x) { setErr(x as ApiError); } }} />
          <p className="text-xs text-muted mt-1">{description} Format: {format}</p>
          {files[o] && <div className="text-xs mt-1"><Hash value={files[o].sha256} label="sha256" /></div>}
        </div>
      ))}
      <div>
        <label className="label">Delivery notes</label>
        <textarea className="input" rows={3} value={description} onChange={(ev) => setDescription(ev.target.value)} placeholder="What you did and how it meets each criterion" />
      </div>
      <ErrorBox error={err} />
      <button className="btn btn-primary" disabled={busy || !description || !Object.keys(files).length}>Submit delivery</button>
    </form>
  );
}

function ReviewForm({ job, busy, onApprove, onRevise }: { job: any; busy: boolean; onApprove: () => void; onRevise: (b: unknown) => void }) {
  const [revising, setRevising] = useState(false);
  const [reason, setReason] = useState("");
  const [unmet, setUnmet] = useState<string[]>([]);
  const canRevise = job.contract.revisions_used < job.max_revisions;
  return (
    <div className="space-y-3">
      <p className="text-sm">Check delivery {job.contract.delivery_number} against each acceptance criterion. Download the files: their SHA-256 must match the hashes shown.</p>
      {!revising ? (
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" disabled={busy} onClick={onApprove}>Approve and release payment</button>
          {canRevise ? <button className="btn" disabled={busy} onClick={() => setRevising(true)}>Request revision</button> : <span className="text-sm text-muted self-center">No revisions remaining.</span>}
        </div>
      ) : (
        <form className="space-y-2" onSubmit={(ev) => { ev.preventDefault(); onRevise({ reason, unmet_criteria: unmet }); }}>
          <p className="label">Which criteria are not met?</p>
          {job.acceptance_criteria.map((a: any) => (
            <label key={a.criterion_id} className="flex gap-2 text-sm items-start">
              <input type="checkbox" checked={unmet.includes(a.criterion_id)} onChange={(ev) => setUnmet((p) => ev.target.checked ? [...p, a.criterion_id] : p.filter((x) => x !== a.criterion_id))} />
              <span>{a.description}</span>
            </label>
          ))}
          <textarea className="input" rows={3} value={reason} onChange={(ev) => setReason(ev.target.value)} placeholder="Explain what needs to change" />
          <p className="text-xs text-muted">This uses your one revision. It is not a refund and does not settle the agreement.</p>
          <div className="flex gap-2">
            <button className="btn btn-primary" disabled={busy || !reason || !unmet.length}>Send revision request</button>
            <button type="button" className="btn" onClick={() => setRevising(false)}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<p className="text-muted">Loading…</p>}><JobPage /></Suspense>;
}
