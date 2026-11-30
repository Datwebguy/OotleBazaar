"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Check, Code2, Eye } from "lucide-react";
import { api, ErrorBox, ApiError, NeedActor, useSession, money, CATEGORY_LABEL } from "@/components/ui";
import { validateSpec, parseAmount, formatAmount, type ServiceSpec } from "@/lib/spec";
import { ServiceListRow } from "@/components/ServiceCard";
import { CSV_CLEANING_SPEC } from "@/lib/demoServices";

type In = ServiceSpec["inputs"][number];
type Out = ServiceSpec["outputs"][number];
type Crit = ServiceSpec["acceptance_criteria"][number];

const TYPE_OPTIONS: [In["type"], string][] = [["string", "Text"], ["file_reference", "File"], ["enum", "Choice from a list"], ["url", "Link"], ["integer", "Whole number"], ["boolean", "Yes / no"]];
const FILE_TYPES: [string, string][] = [["text/csv", "CSV"], ["text/plain", "Text"], ["application/json", "JSON"], ["text/markdown", "Markdown"]];
const snake = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").replace(/^([0-9])/, "f_$1").slice(0, 60) || "field";

const BLANK: ServiceSpec = {
  schema: "ootle-bazaar/service-spec/v1",
  name: "", short_description: "", full_description: "", category: "data-services", tags: [],
  pricing: { pricing_type: "fixed", price_amount: "1000000", asset_id: "TARI", payment_terms: "Fixed price per order, held by the agreement until settlement." },
  inputs: [{ name: "brief", description: "What you need done.", type: "string", required: true, validation: { max_length: 4000 } }],
  outputs: [{ name: "deliverable", description: "The finished work.", type: "file_reference", format: "As agreed in the brief" }],
  delivery: { delivery_time_value: 3, delivery_time_unit: "days", delivery_method: "Files delivered through Ootle Bazaar, each with a recorded fingerprint.", evidence_types: ["file fingerprint"] },
  acceptance_criteria: [{ criterion_id: "c1", description: "", required: true, validation_method: "" }],
  revision_policy: { revisions_allowed: true, maximum_revisions: 1, revision_conditions: "One revision if a required checklist item is not met." },
};

export default function Publish() {
  const { session } = useSession();
  const [spec, setSpec] = useState<ServiceSpec>(BLANK);
  const [price, setPrice] = useState("1");
  const [mine, setMine] = useState<any[]>([]);
  const [target, setTarget] = useState("");
  const [json, setJson] = useState(false);
  const [jsonText, setJsonText] = useState("");
  const [error, setError] = useState<ApiError | null>(null);
  const [done, setDone] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session?.actor) api(`/api/services?provider_id=${session.actor.id}`).then((r) => setMine(r.results)).catch(() => {});
  }, [session?.actor, done]);

  const full: ServiceSpec | null = useMemo(() => {
    try { return { ...spec, pricing: { ...spec.pricing, price_amount: parseAmount(price || "0", 6) } }; } catch { return null; }
  }, [spec, price]);
  const check = json ? (() => { try { return validateSpec(JSON.parse(jsonText)); } catch { return { ok: false as const, errors: ["The JSON is not valid"] }; } })()
    : full ? validateSpec(full) : { ok: false as const, errors: ["Enter a valid price (up to 6 decimals)"] };

  if (!session?.actor) return <div className="mx-auto max-w-xl"><NeedActor purpose="list a service" /></div>;

  const set = <K extends keyof ServiceSpec>(k: K, v: ServiceSpec[K]) => setSpec((s) => ({ ...s, [k]: v }));
  const load = async (id: string) => {
    setTarget(id); setDone(null);
    if (!id) { setSpec(BLANK); setPrice("1"); return; }
    const s = await api(`/api/services/${id}`);
    setSpec(s.specification);
    setPrice(formatAmount(s.specification.pricing.price_amount, 6, "").trim());
  };
  const toggleJson = () => {
    if (!json) setJsonText(JSON.stringify(full ?? spec, null, 2));
    else { try { const p = JSON.parse(jsonText); setSpec(p); setPrice(formatAmount(p.pricing.price_amount, 6, "").trim()); } catch { /* keep form */ } }
    setJson(!json);
  };
  const submit = async () => {
    setBusy(true); setError(null); setDone(null);
    try {
      const body = json ? JSON.parse(jsonText) : full;
      setDone(await api(target ? `/api/services/${target}/versions` : "/api/services", { json: { specification: body } }));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) { setError(e as ApiError); } finally { setBusy(false); }
  };

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-8">
        <div>
          <p className="eyebrow">Sell a service</p>
          <h1 className="mt-3 text-4xl sm:text-5xl">{target ? "Publish a new version" : "List a new service"}</h1>
          <p className="mt-3 max-w-2xl text-foreground/75">Say exactly what buyers provide, what you deliver and how the work is checked. Every publish creates a new version; orders already placed keep the version they agreed to.</p>
        </div>

        {done && (
          <div className="rounded-lg border border-primary/40 bg-primary/10 p-4 text-[14px]">
            <Check className="mr-2 inline h-4 w-4 text-primary" /> Published version {done.version}. <Link className="underline" href={`/services/${done.service_id}`}>View your listing</Link>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <select className="input !w-auto" value={target} onChange={(e) => load(e.target.value)} aria-label="Start from">
            <option value="">New service</option>
            {mine.map((s) => <option key={s.service_id} value={s.service_id}>New version of: {s.name}</option>)}
          </select>
          {!target && <button className="btn" onClick={() => { setSpec({ ...CSV_CLEANING_SPEC, name: "", short_description: "", full_description: "" }); setPrice("5"); }}>Start from an example</button>}
          <button className="btn ml-auto" onClick={toggleJson}>{json ? <><Eye className="h-4 w-4" /> Form</> : <><Code2 className="h-4 w-4" /> Edit as JSON</>}</button>
        </div>

        {json ? (
          <textarea className="input mono min-h-[520px] text-xs" value={jsonText} onChange={(e) => setJsonText(e.target.value)} spellCheck={false} aria-label="Service as JSON" />
        ) : (
          <>
            <Block title="Basics">
              <Field label="Service name"><input className="input" value={spec.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. CSV Data Cleaning and Normalization" /></Field>
              <Field label="One-line summary"><input className="input" value={spec.short_description} onChange={(e) => set("short_description", e.target.value)} placeholder="What the buyer gets, in one sentence" /></Field>
              <Field label="Full description"><textarea className="input" rows={4} value={spec.full_description} onChange={(e) => set("full_description", e.target.value)} placeholder="How you work, what is included and what is not" /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Category">
                  <select className="input" value={spec.category} onChange={(e) => set("category", e.target.value)}>
                    {Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </Field>
                <Field label="Tags (comma separated)"><input className="input" value={spec.tags.join(", ")} onChange={(e) => set("tags", e.target.value.split(",").map((t) => t.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-")).filter(Boolean).slice(0, 10))} placeholder="csv, data-cleaning" /></Field>
              </div>
            </Block>

            <Block title="Price">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Fixed price (TARI)"><input className="input" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
                <Field label="Payment terms"><input className="input" value={spec.pricing.payment_terms} onChange={(e) => set("pricing", { ...spec.pricing, payment_terms: e.target.value })} /></Field>
              </div>
            </Block>

            <Block title="What the buyer provides" add={() => set("inputs", [...spec.inputs, { name: `field_${spec.inputs.length + 1}`, description: "", type: "string", required: true }])}>
              {spec.inputs.map((f, i) => (
                <Row key={i} onRemove={spec.inputs.length > 1 ? () => set("inputs", spec.inputs.filter((_, j) => j !== i)) : undefined}>
                  <div className="grid gap-3 sm:grid-cols-[1fr_180px_120px]">
                    <input className="input" value={f.name.replace(/_/g, " ")} onChange={(e) => upd("inputs", i, { name: snake(e.target.value) })} placeholder="Field name" aria-label="Field name" />
                    <select className="input" value={f.type} onChange={(e) => {
                      const type = e.target.value as In["type"];
                      upd("inputs", i, { type, validation: type === "enum" ? { allowed: ["option_1", "option_2"] } : type === "file_reference" ? { media_types: ["text/csv"] } : type === "string" ? { max_length: 4000 } : undefined });
                    }} aria-label="Type">
                      {TYPE_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                    <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={f.required} onChange={(e) => upd("inputs", i, { required: e.target.checked })} /> Required</label>
                  </div>
                  <input className="input mt-3" value={f.description} onChange={(e) => upd("inputs", i, { description: e.target.value })} placeholder="Explain what you need here" aria-label="Description" />
                  {f.type === "enum" && (
                    <input className="input mt-3" value={(f.validation?.allowed ?? []).map((a) => a.replace(/_/g, " ")).join(", ")} onChange={(e) => upd("inputs", i, { validation: { allowed: e.target.value.split(",").map((x) => snake(x)).filter(Boolean) } })} placeholder="Choices, comma separated" aria-label="Choices" />
                  )}
                  {f.type === "file_reference" && (
                    <div className="mt-3 flex flex-wrap gap-3 text-[13px]">
                      <span className="text-muted-foreground">Accepted files:</span>
                      {FILE_TYPES.map(([mt, l]) => (
                        <label key={mt} className="flex items-center gap-1.5"><input type="checkbox" checked={(f.validation?.media_types ?? []).includes(mt)}
                          onChange={(e) => { const cur = f.validation?.media_types ?? []; const next = e.target.checked ? [...cur, mt] : cur.filter((x) => x !== mt); upd("inputs", i, { validation: { media_types: next.length ? next : ["text/plain"] } }); }} /> {l}</label>
                      ))}
                    </div>
                  )}
                </Row>
              ))}
            </Block>

            <Block title="What you deliver" add={() => set("outputs", [...spec.outputs, { name: `output_${spec.outputs.length + 1}`, description: "", type: "file_reference", format: "" }])}>
              {spec.outputs.map((o, i) => (
                <Row key={i} onRemove={spec.outputs.length > 1 ? () => set("outputs", spec.outputs.filter((_, j) => j !== i)) : undefined}>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input className="input" value={o.name.replace(/_/g, " ")} onChange={(e) => upd("outputs", i, { name: snake(e.target.value) })} placeholder="Deliverable name" aria-label="Deliverable name" />
                    <input className="input" value={o.format} onChange={(e) => upd("outputs", i, { format: e.target.value })} placeholder="Format (e.g. CSV with header row)" aria-label="Format" />
                  </div>
                  <input className="input mt-3" value={o.description} onChange={(e) => upd("outputs", i, { description: e.target.value })} placeholder="What it contains" aria-label="Description" />
                </Row>
              ))}
            </Block>

            <Block title="Acceptance checklist" add={() => set("acceptance_criteria", [...spec.acceptance_criteria, { criterion_id: `c${spec.acceptance_criteria.length + 1}`, description: "", required: true, validation_method: "" }])}>
              <p className="-mt-1 mb-3 text-[13px] text-muted-foreground">The buyer reviews your delivery against these items. Make each one checkable.</p>
              {spec.acceptance_criteria.map((c, i) => (
                <Row key={i} onRemove={spec.acceptance_criteria.length > 1 ? () => set("acceptance_criteria", spec.acceptance_criteria.filter((_, j) => j !== i)) : undefined}>
                  <input className="input" value={c.description} onChange={(e) => updC(i, { description: e.target.value })} placeholder="e.g. Every column you listed is present" aria-label="Checklist item" />
                  <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_120px]">
                    <input className="input" value={c.validation_method} onChange={(e) => updC(i, { validation_method: e.target.value })} placeholder="How the buyer checks it" aria-label="How to check" />
                    <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={c.required} onChange={(e) => updC(i, { required: e.target.checked })} /> Required</label>
                  </div>
                </Row>
              ))}
            </Block>

            <Block title="Delivery and revisions">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Typical turnaround"><input className="input" type="number" min={1} value={spec.delivery.delivery_time_value} onChange={(e) => set("delivery", { ...spec.delivery, delivery_time_value: Math.max(1, Number(e.target.value) || 1) })} /></Field>
                <Field label="Unit"><select className="input" value={spec.delivery.delivery_time_unit} onChange={(e) => set("delivery", { ...spec.delivery, delivery_time_unit: e.target.value as "hours" | "days" })}><option value="hours">hours</option><option value="days">days</option></select></Field>
                <Field label="Revision included">
                  <select className="input" value={spec.revision_policy.revisions_allowed ? "1" : "0"} onChange={(e) => set("revision_policy", { ...spec.revision_policy, revisions_allowed: e.target.value === "1", maximum_revisions: Number(e.target.value) })}>
                    <option value="1">Yes, one</option><option value="0">No</option>
                  </select>
                </Field>
              </div>
              <p className="mt-2 text-[12.5px] text-muted-foreground">Every order has a hard 7-day delivery deadline, so the typical turnaround must be 7 days or less.</p>
            </Block>
          </>
        )}
      </div>

      <aside className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:self-start">
        <p className="label">Preview</p>
        {full && <ServiceListRow s={{ service_id: target || "preview", provider_id: session.actor.id, provider_name: session.actor.display_name, name: spec.name || "Your service name", short_description: spec.short_description || "Your one-line summary", category: spec.category, price_amount: full.pricing.price_amount, asset_id: "TARI", current_version: 1, checks: spec.acceptance_criteria.length, revisions: spec.revision_policy.maximum_revisions, turnaround: `${spec.delivery.delivery_time_value} ${spec.delivery.delivery_time_unit}` }} />}
        <div className="card p-5 text-[13px]">
          {check.ok ? <p className="flex items-center gap-2 text-primary"><Check className="h-4 w-4" /> Ready to publish</p> : (
            <>
              <p className="font-semibold">Before you publish</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">{check.errors.slice(0, 8).map((e) => <li key={e}>{friendly(e)}</li>)}</ul>
            </>
          )}
          {full && <p className="mt-4 text-muted-foreground">Price: <span className="text-foreground">{money(full.pricing.price_amount)}</span></p>}
        </div>
        <ErrorBox error={error} />
        <button className="btn btn-primary w-full !py-3" disabled={!check.ok || busy} onClick={submit}>{target ? "Publish new version" : "Publish service"}</button>
      </aside>
    </div>
  );

  function upd<K extends "inputs" | "outputs">(k: K, i: number, patch: Partial<In & Out>) {
    setSpec((s) => ({ ...s, [k]: (s[k] as any[]).map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  }
  function updC(i: number, patch: Partial<Crit>) {
    setSpec((s) => ({ ...s, acceptance_criteria: s.acceptance_criteria.map((x, j) => (j === i ? { ...x, ...patch, criterion_id: x.criterion_id || `c${i + 1}` } : x)) }));
  }
}

function friendly(e: string) {
  return e
    .replace(/^name: .*/, "Add a service name (at least 3 characters)")
    .replace(/^short_description: .*/, "Add a one-line summary (at least 10 characters)")
    .replace(/^full_description: .*/, "Add a full description (at least 10 characters)")
    .replace(/^acceptance_criteria\.\d+\.description: .*/, "Each checklist item needs a description (at least 5 characters)")
    .replace(/^acceptance_criteria\.\d+\.validation_method: .*/, "Each checklist item needs a 'how to check' (at least 3 characters)")
    .replace(/^inputs\.\d+\.description: .*/, "Each buyer field needs a description")
    .replace(/^outputs\.\d+\.description: .*/, "Each deliverable needs a description")
    .replace(/^outputs\.\d+\.format: .*/, "Each deliverable needs a format")
    .replace(/^delivery: /, "")
    .replace(/^revision_policy: /, "");
}

function Block({ title, children, add }: { title: string; children: React.ReactNode; add?: () => void }) {
  return (
    <section className="card p-6">
      <div className="mb-4 flex items-center justify-between"><h2 className="text-xl">{title}</h2>{add && <button className="btn !py-1.5" onClick={add}><Plus className="h-4 w-4" /> Add</button>}</div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="label">{label}</span>{children}</label>;
}
function Row({ children, onRemove }: { children: React.ReactNode; onRemove?: () => void }) {
  return (
    <div className="relative rounded-md border border-foreground/10 bg-foreground/[0.02] p-4 pr-12">
      {children}
      {onRemove && <button aria-label="Remove" onClick={onRemove} className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded text-muted-foreground hover:bg-foreground/[0.06] hover:text-red-400"><Trash2 className="h-4 w-4" /></button>}
    </div>
  );
}
