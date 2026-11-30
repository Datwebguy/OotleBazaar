"use client";
import { runWalletRequest, newComponentCandidates } from "@/lib/wallet";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { fieldLabel, api, upload, money, Hash, Section, Details, Status, ErrorBox, ApiError, Deadline, NeedActor, useActorReload, useSession, Avatar, EVENT_LABEL, epochToDate } from "@/components/ui";

type Job = any;

export default function Page() {
  return <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}><JobPage /></Suspense>;
}

function liveStep(job: Job): { title: string; body: string } {
  const buyer = job.viewer_role === "buyer";
  switch (job.status) {
    case "awaiting_funding": return buyer ? { title: "Pay to start", body: "Approve the payment in your wallet. The funds are held by the agreement contract, not by us, until the work is settled." } : { title: "Waiting for payment", body: "The buyer has not paid yet. Nothing is due until the payment is confirmed on the network." };
    case "funded": return buyer ? { title: "Waiting for delivery", body: "The payment is held by the contract. If nothing is delivered in time you can claim a full refund." } : { title: "Deliver the work", body: "The payment is confirmed on the network." };
    case "delivered": return buyer ? { title: "Review the delivery", body: "Approve to release payment, or request your one revision." } : { title: "Waiting for the buyer", body: "If the review window ends without a response you can claim payment." };
    case "revision_requested": return { title: "Revision requested", body: "The provider can deliver once more before the revision deadline." };
    case "released": return { title: "Payment released", body: "The buyer approved the delivery." };
    case "timeout_settled": return { title: "Paid after the review window", body: "The buyer did not respond in time. This is not an approval." };
    case "refunded": return { title: "Refunded", body: "The full payment was returned to the buyer." };
    default: return { title: job.status, body: "" };
  }
}

function nextStep(job: Job): { title: string; body: string } {
  const c = job.contract, role = job.viewer_role, e = job.current_epoch;
  if (!c) return liveStep(job);
  switch (c.state) {
    case "Funded":
      if (e > c.delivery_deadline) return role === "buyer" ? { title: "The delivery deadline passed", body: "Nothing was delivered in time. You can claim a full refund." } : { title: "The delivery deadline passed", body: "Delivery is closed. The buyer can claim a refund." };
      return role === "buyer" ? { title: "Your payment is secured", body: "The provider is working on your order. You'll review the delivery against the checklist." } : { title: "New order: ready to start", body: "Payment is held in the agreement. Deliver before the deadline to get paid on approval." };
    case "Delivered":
      if (e > c.review_deadline) return role === "provider" ? { title: "The review window ended", body: "The buyer did not respond in time. You can claim payment now." } : { title: "Your review window ended", body: "The provider can now claim payment." };
      return role === "buyer" ? { title: "Delivery ready for your review", body: "Check each item on the checklist, then approve or request your revision." } : { title: "Delivered. Waiting for the buyer.", body: "If the buyer does not respond before the review deadline, you can claim payment." };
    case "RevisionRequested":
      if (e > c.revision_deadline) return role === "buyer" ? { title: "The revision deadline passed", body: "No revised delivery arrived. You can claim a full refund." } : { title: "The revision deadline passed", body: "The buyer can claim a refund." };
      return role === "provider" ? { title: "The buyer requested a revision", body: "Read their notes and submit a revised delivery before the deadline." } : { title: "Revision requested", body: "The provider is preparing a revised delivery." };
    case "Released":
      return { title: "Order complete", body: "The buyer approved the delivery and payment was released to the provider." };
    case "TimeoutSettled":
      return { title: "Order complete: review window ended", body: "The buyer did not review in time, so the provider claimed payment. This is not recorded as an approval." };
    case "Refunded":
      return { title: "Refunded", body: "The provider missed the deadline. The full payment was returned to the buyer." };
  }
  return { title: c.state, body: "" };
}

function JobPage() {
  const { id } = useParams<{ id: string }>();
  const { session } = useSession();
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const load = useCallback(() => { api<Job>(`/api/jobs/${id}`).then((j) => { setJob(j); setError(null); }).catch((e) => { setJob(null); setError(e); }); }, [id]);
  useEffect(() => { if (session?.actor) load(); }, [session?.actor, load]);
  useActorReload(load);
  if (!session?.actor) return <NeedActor purpose="view this order" />;
  if (error && !job) return <ErrorBox error={error} />;
  if (!job) return <p className="text-muted-foreground">Loading…</p>;

  const c = job.contract;
  const role = job.viewer_role as "buyer" | "provider";
  const other = role === "buyer" ? job.provider : job.buyer;
  const step = nextStep(job);
  const terminal = c ? ["Released", "TimeoutSettled", "Refunded"].includes(c.state) : ["released", "timeout_settled", "refunded"].includes(job.status);
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-5 min-w-0">
        <div>
          <Link href="/jobs" className="text-sm text-muted-foreground hover:underline">← My orders</Link>
          <div className="flex flex-wrap items-center gap-3 mt-2">
            <h1 className="text-2xl font-bold tracking-tight">{job.service.name}</h1>
            <Status value={job.status} role={role} />
          </div>
          <p className="text-sm text-muted-foreground mt-1 flex items-center gap-2"><Avatar name={other.display_name} size={20} /> {role === "buyer" ? "Provider" : "Buyer"}: {other.display_name}</p>
        </div>

        <div className={`relative overflow-hidden rounded-xl border p-5 ${terminal ? "border-border bg-card/70" : "border-primary/30 bg-gradient-to-r from-cyan-400/15 via-teal-400/10 to-transparent"}`}>
          {!terminal && <span className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-cyan-400 to-teal-400" />}
          <h2 className="font-semibold text-lg">{step.title}</h2>
          <p className="text-sm mt-1 text-muted-foreground">{step.body}</p>
          {job.completion_record_id && <Link href={`/records/${job.completion_record_id}`} className="btn mt-3">View completion record</Link>}
        </div>

        {!terminal && (job.network === "simulation" ? <Actions job={job} role={role} onDone={load} /> : <LiveActions job={job} role={role} onDone={load} />)}

        <Section title="Deliveries">
          {job.deliveries.length === 0 && <p className="text-sm text-muted-foreground">Nothing delivered yet.</p>}
          <ol className="space-y-4">
            {job.deliveries.map((d: any) => (
              <li key={d.id} className="rounded-lg border border-border p-4">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold">{d.delivery_number === 1 ? "Delivery" : `Revised delivery`}</span>
                  <span className="text-muted-foreground">{new Date(d.submitted_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                </div>
                <p className="text-sm mt-2 whitespace-pre-wrap">{d.description}</p>
                <ul className="mt-3 space-y-2">
                  {d.evidence.map((e: any) => (
                    <li key={e.file_id} className="flex flex-wrap items-center gap-2 text-sm rounded-md bg-foreground/[0.03] px-3 py-2">
                      <span>📄</span>
                      <a className="font-medium underline" href={e.url}>{e.metadata?.file_name ?? "Download"}</a>
                      <span className="text-xs text-muted-foreground">{fieldLabel(e.output_name)}</span>
                      <span className="ml-auto"><Hash value={e.sha256} label="fingerprint" /></span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          {job.revision && (
            <div className="mt-4 rounded-lg bg-amber-400/10 text-amber-300 p-4 text-sm">
              <strong>Revision requested:</strong> {job.revision.reason}
              <div className="text-xs mt-1">Not met: {job.revision.unmet_criteria.map((id: string) => job.acceptance_criteria.find((a: any) => a.criterion_id === id)?.description ?? id).join("; ")}</div>
            </div>
          )}
        </Section>

        <Section title="Acceptance checklist">
          <ul className="space-y-2">
            {job.acceptance_criteria.map((a: any) => (
              <li key={a.criterion_id} className="flex gap-3 text-sm"><span className="mt-0.5 h-4 w-4 rounded border border-border shrink-0" /> <span>{a.description}<span className="block text-xs text-muted-foreground">How to check: {a.validation_method}</span></span></li>
            ))}
          </ul>
        </Section>

        <Section title="Activity">
          <ol className="relative border-l border-border ml-2 space-y-4">
            {job.events.map((e: any, i: number) => (
              <li key={i} className="ml-4">
                <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-primary" />
                <div className="text-sm font-medium">{EVENT_LABEL[e.event_type] ?? e.event_type}{e.actor_kind === "agent" && <span className="ml-2 text-xs rounded bg-foreground/[0.03] px-1.5 py-0.5 font-normal">by AI agent</span>}</div>
                <div className="text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</div>
              </li>
            ))}
          </ol>
        </Section>

        <Details title="Your order details (private to you and the other party)">
          <dl className="text-sm space-y-2">
            {Object.entries(job.inputs).map(([k, v]: [string, any]) => (
              <div key={k}><dt className="text-xs text-muted-foreground">{fieldLabel(k)}</dt>
                <dd>{v && typeof v === "object" && v.url ? <a className="underline" href={v.url}>📄 {v.file_name}</a> : <span className="whitespace-pre-wrap">{String(v).replace(/_/g, " ")}</span>}</dd></div>
            ))}
          </dl>
        </Details>
      </div>

      <aside className="space-y-4">
        <Section title="Order summary">
          <dl className="text-sm space-y-2">
            <div className="flex justify-between"><dt className="text-muted-foreground">Price</dt><dd className="font-semibold">{money(job.amount, job.asset_id)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Payment</dt><dd>{!c ? (job.status === "awaiting_funding" ? "Not paid yet" : job.status === "released" || job.status === "timeout_settled" ? "Paid to provider" : job.status === "refunded" ? "Returned to buyer" : "Held in agreement") : c.vault !== "0" ? "Held in agreement" : c.paid_to === "provider" ? "Paid to provider" : "Returned to buyer"}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Revisions used</dt><dd>{c?.revisions_used ?? 0} of {job.max_revisions}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Listing</dt><dd><Link className="underline" href={`/services/${job.service.service_id}?version=${job.service.version}`}>version {job.service.version}</Link></dd></div>
          </dl>
        </Section>
        {c && !terminal && (
          <Section title="Deadlines">
            {c?.state === "Funded" && <Deadline label="Delivery due" epoch={c.delivery_deadline} current={job.current_epoch} network={job.network} />}
            {c?.state === "Delivered" && <Deadline label="Buyer review ends" epoch={c.review_deadline} current={job.current_epoch} network={job.network} />}
            {c?.state === "RevisionRequested" && <Deadline label="Revised delivery due" epoch={c.revision_deadline} current={job.current_epoch} network={job.network} />}
            <p className="text-xs text-muted-foreground mt-2">You can act up to and including the deadline. The other party&apos;s claim opens right after it.</p>
          </Section>
        )}
        {job.simulated && !terminal && <PreviewClock epoch={job.current_epoch} onChange={load} />}
        <Details title="Verification details">
          <dl className="text-xs space-y-2">
            <div><dt className="text-muted-foreground">Agreement fingerprint</dt><dd><Hash value={job.agreement_hash} /></dd></div>
            <div><dt className="text-muted-foreground">Listing v{job.service.version} fingerprint</dt><dd><Hash value={job.service.specification_hash} /></dd></div>
            <div><dt className="text-muted-foreground">Agreement contract</dt><dd><Hash value={job.contract_component_address} /></dd></div>
            {c && <div><dt className="text-muted-foreground">On-chain deadlines (epochs)</dt><dd className="mono">delivery {c.delivery_deadline}{c.review_deadline ? ` · review ${c.review_deadline}` : ""}{c.revision_deadline ? ` · revision ${c.revision_deadline}` : ""} · now {job.current_epoch}</dd></div>}
            <div><dt className="text-muted-foreground">Ledger references ({job.network_label})</dt>
              <dd className="space-y-1">{job.transactions.map((t: any) => <div key={t.transaction_id} className="flex justify-between gap-2"><span>{t.transaction_type.replace(/_/g, " ")}</span><Hash value={t.transaction_id} /></div>)}</dd></div>
          </dl>
        </Details>
      </aside>
    </div>
  );
}

function PreviewClock({ epoch, onChange }: { epoch: number; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  const adv = async (n: number) => { setBusy(true); try { await api("/api/sim/clock", { json: { epochs: n } }); onChange(); } finally { setBusy(false); } };
  return (
    <div className="card p-4 text-sm">
      <div className="font-semibold">Practice: fast-forward time</div>
      <p className="text-xs text-muted-foreground mt-1">Skip ahead to see what happens when a deadline passes. Practice orders only. Now: {epochToDate(epoch, epoch).toLocaleDateString()}.</p>
      <div className="flex flex-wrap gap-2 mt-2">
        {[["1 day", 24], ["2 days", 49], ["3 days", 73], ["7 days", 169]].map(([l, n]) => <button key={l} className="btn !py-1 !px-2.5" disabled={busy} onClick={() => adv(n as number)}>+{l}</button>)}
      </div>
    </div>
  );
}

function LiveActions({ job, role, onDone }: { job: any; role: "buyer" | "provider"; onDone: () => void }) {
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const pay = async (action: string, extra: Record<string, unknown> = {}) => {
    setBusy(true); setError(null); setNote("");
    try {
      const plan = await api<{ instructions: unknown[]; max_fee: string }>(`/api/jobs/${job.job_id}/wallet-request`, { json: { action, ...extra } });
      const tx = await runWalletRequest(plan, setNote);
      setNote("Confirming on the network…");
      const body: Record<string, unknown> = { ...extra, action, transaction_id: tx.transactionId };
      if (action === "fund") {
        const known = [job.agreement?.buyer?.account, job.agreement?.provider?.account].filter(Boolean);
        const found = newComponentCandidates(tx.raw, known);
        if (found.length !== 1) throw new Error("The payment was sent, but the new agreement could not be identified from the wallet's reply. Your transaction id is " + tx.transactionId + ".");
        body.component_address = found[0];
      }
      // A new transaction can take a little while to be visible to the network: retry for up to two minutes.
      for (let attempt = 0; ; attempt++) {
        try { await api(`/api/jobs/${job.job_id}/transactions`, { json: body }); break; }
        catch (e) {
          const err = e as ApiError;
          const waiting = err.code === "TRANSACTION_NOT_VERIFIED" && /no record|not finalised/i.test(err.message);
          if (!waiting || attempt >= 24) throw e;
          setNote("Waiting for the network to confirm your transaction…");
          await new Promise((r) => setTimeout(r, 5000));
        }
      }
      setNote(""); onDone();
    } catch (e) { setNote(""); setError(e as ApiError); } finally { setBusy(false); }
  };
  const s = job.status;
  let content: React.ReactNode = null;
  if (role === "buyer" && s === "awaiting_funding") content = <button className="btn btn-primary" disabled={busy} onClick={() => pay("fund")}>Pay with wallet</button>;
  else if (role === "buyer" && s === "delivered") content = <ReviewForm job={job} busy={busy} onApprove={() => pay("approve")} onRevise={(b) => pay("request_revision", b as Record<string, unknown>)} />;
  else if (role === "provider" && s === "delivered") content = <button className="btn" disabled={busy} onClick={() => pay("claim_review_timeout")}>Claim payment after the review window</button>;
  else if (role === "buyer" && (s === "funded" || s === "revision_requested")) content = <button className="btn" disabled={busy} onClick={() => pay("claim_refund")}>Claim refund after the deadline</button>;
  else if (role === "provider" && (s === "funded" || s === "revision_requested")) content = <DeliveryForm job={job} busy={busy} onSubmit={(b: unknown) => pay("submit_delivery", b as Record<string, unknown>)} />;
  if (!content) return null;
  return (
    <div className="card space-y-3 p-5">
      <div className="flex flex-wrap items-center gap-3">{content}</div>
      {note && <p className="text-sm text-muted-foreground" role="status">{note}</p>}
      <p className="text-xs text-muted-foreground">You approve every transaction in your own wallet. The network, not this site, decides whether it is accepted, and a settlement is shown only after the network confirms it.</p>
      {error && <ErrorBox error={error} />}
    </div>
  );
}

function Actions({ job, role, onDone }: { job: any; role: "buyer" | "provider"; onDone: () => void }) {
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (path: string, body: unknown = {}) => {
    setBusy(true); setError(null);
    // One key per click: a retried or double-submitted request replays instead of acting twice.
    const key = `ui-${crypto.randomUUID()}`;
    try { await api(`/api/jobs/${job.job_id}/${path}`, { json: body, headers: { "idempotency-key": key } }); onDone(); } catch (e) { setError(e as ApiError); } finally { setBusy(false); }
  };
  const c = job.contract, e = job.current_epoch;
  let content: React.ReactNode = null;
  if (role === "provider" && (c.state === "Funded" || c.state === "RevisionRequested") && (c.state === "Funded" ? e <= c.delivery_deadline : e <= c.revision_deadline))
    content = <DeliveryForm job={job} busy={busy} onSubmit={(b) => run("deliveries", b)} />;
  else if (role === "provider" && c.state === "Delivered" && e > c.review_deadline)
    content = <button className="btn btn-primary" disabled={busy} onClick={() => run("claim-timeout")}>Claim payment</button>;
  else if (role === "buyer" && c.state === "Delivered" && e <= c.review_deadline)
    content = <ReviewForm job={job} busy={busy} onApprove={() => run("approve", { delivery_number: c.delivery_number })} onRevise={(b) => run("revisions", b)} />;
  else if (role === "buyer" && ((c.state === "Funded" && e > c.delivery_deadline) || (c.state === "RevisionRequested" && e > c.revision_deadline)))
    content = <button className="btn btn-primary" disabled={busy} onClick={() => run("refund")}>Claim full refund</button>;
  if (!content) return null;
  return <Section title={role === "buyer" ? "Your action" : "Your action"}><div className="space-y-3">{content}<ErrorBox error={error} /></div></Section>;
}

function DeliveryForm({ job, busy, onSubmit }: { job: any; busy: boolean; onSubmit: (b: unknown) => void }) {
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<Record<string, { id: string; file_name: string; size_bytes: number }>>({});
  const [err, setErr] = useState<ApiError | null>(null);
  const outputs: { name: string; description: string; format: string }[] = job.outputs;
  return (
    <form className="space-y-4" onSubmit={(ev) => { ev.preventDefault(); onSubmit({ description, outputs: Object.entries(files).map(([output_name, f]) => ({ output_name, file_id: f.id })) }); }}>
      {outputs.map(({ name, description: d, format }) => (
        <div key={name}>
          <p className="text-sm font-medium">{fieldLabel(name)}</p>
          <p className="text-xs text-muted-foreground mb-1">{d} {format}</p>
          <label className="block rounded-lg border border-dashed border-border p-3 text-sm cursor-pointer hover:border-primary">
            <input type="file" className="sr-only" accept=".csv,.md,.txt,.json" onChange={async (ev) => { const f = ev.target.files?.[0]; if (!f) return; try { const u = await upload(f); setFiles((p) => ({ ...p, [name]: u })); } catch (x) { setErr(x as ApiError); } }} />
            {files[name] ? <span>📄 {files[name].file_name} <span className="text-muted-foreground">· uploaded</span></span> : <span className="text-muted-foreground">Choose a file…</span>}
          </label>
        </div>
      ))}
      <div>
        <p className="text-sm font-medium">Notes for the buyer</p>
        <textarea className="input mt-1" rows={3} value={description} onChange={(ev) => setDescription(ev.target.value)} placeholder="What you did and how it meets each checklist item" />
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
  const canRevise = (job.contract?.revisions_used ?? (job.revision ? 1 : 0)) < job.max_revisions;
  if (!revising)
    return (
      <div className="space-y-3">
        <p className="text-sm">Download the files and check them against the checklist below.</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" disabled={busy} onClick={onApprove}>Approve and release payment</button>
          {canRevise ? <button className="btn" disabled={busy} onClick={() => setRevising(true)}>Request a revision</button> : <span className="text-sm text-muted-foreground self-center">Your revision has been used.</span>}
        </div>
      </div>
    );
  return (
    <form className="space-y-3" onSubmit={(ev) => { ev.preventDefault(); onRevise({ reason, unmet_criteria: unmet }); }}>
      <p className="text-sm font-medium">Which checklist items are not met?</p>
      {job.acceptance_criteria.map((a: any) => (
        <label key={a.criterion_id} className="flex gap-2 text-sm items-start">
          <input type="checkbox" className="mt-1" checked={unmet.includes(a.criterion_id)} onChange={(ev) => setUnmet((p) => ev.target.checked ? [...p, a.criterion_id] : p.filter((x) => x !== a.criterion_id))} />
          <span>{a.description}</span>
        </label>
      ))}
      <textarea className="input" rows={3} value={reason} onChange={(ev) => setReason(ev.target.value)} placeholder="Explain what needs to change" />
      <p className="text-xs text-muted-foreground">This uses your one included revision. It is not a refund.</p>
      <div className="flex gap-2">
        <button className="btn btn-primary" disabled={busy || !reason || !unmet.length}>Send revision request</button>
        <button type="button" className="btn" onClick={() => setRevising(false)}>Cancel</button>
      </div>
    </form>
  );
}
