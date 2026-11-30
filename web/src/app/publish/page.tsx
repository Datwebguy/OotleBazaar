"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ErrorBox, ApiError, NeedActor, useSession, Hash } from "@/components/ui";
import { CSV_CLEANING_SPEC } from "@/lib/demoServices";
import { validateSpec } from "@/lib/spec";

const TEMPLATE = {
  ...CSV_CLEANING_SPEC,
  name: "Bank Statement to Ledger CSV",
  short_description: "Convert a bank statement CSV into a ledger CSV with categorized transactions.",
  full_description: "Provide a bank statement export and your category list; receive a ledger CSV with one categorized row per transaction and a report of any rows that could not be categorized.",
  category: "data-services",
  tags: ["csv", "bookkeeping"],
};

export default function Publish() {
  const { session } = useSession();
  const [text, setText] = useState(JSON.stringify(TEMPLATE, null, 2));
  const [mine, setMine] = useState<any[]>([]);
  const [target, setTarget] = useState("");
  const [error, setError] = useState<ApiError | null>(null);
  const [done, setDone] = useState<any>(null);
  useEffect(() => {
    if (session?.actor) api(`/api/services?provider_id=${session.actor.id}`).then((r) => setMine(r.results)).catch(() => {});
  }, [session?.actor, done]);
  if (!session?.actor) return <NeedActor purpose="list a service" />;

  let local: ReturnType<typeof validateSpec> | { ok: false; errors: string[] };
  try { local = validateSpec(JSON.parse(text)); } catch { local = { ok: false, errors: ["Not valid JSON"] }; }

  const loadVersion = async (id: string) => {
    setTarget(id);
    if (!id) { setText(JSON.stringify(TEMPLATE, null, 2)); return; }
    const s = await api(`/api/services/${id}`);
    setText(JSON.stringify(s.specification, null, 2));
  };
  const submit = async () => {
    setError(null); setDone(null);
    try {
      const spec = JSON.parse(text);
      setDone(await api(target ? `/api/services/${target}/versions` : "/api/services", { json: { specification: spec } }));
    } catch (e) { setError(e as ApiError); }
  };
  return (
    <div className="space-y-4 max-w-4xl">
      <h1 className="text-3xl font-bold tracking-tight">Sell a service</h1>
      <p className="text-muted-foreground">Describe exactly what buyers provide, what you deliver and how the work is checked. Any kind of service works. Each publish creates a new version; orders already placed keep the version they were placed against. Edit the listing below (it is also what AI agents read).</p>
      <div className="flex flex-wrap gap-2 items-center text-sm">
        <span className="text-muted-foreground">Start from</span>
        <select className="input !w-auto" value={target} onChange={(e) => loadVersion(e.target.value)}>
          <option value="">New service (template)</option>
          {mine.map((s) => <option key={s.service_id} value={s.service_id}>New version of: {s.name}</option>)}
        </select>
      </div>
      <textarea className="input mono text-xs" rows={24} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} aria-label="Specification JSON" />
      {local.ok ? <p className="text-sm text-emerald-400">Specification is valid.</p> : <ErrorBox error={{ code: "INVALID_SPEC", message: "Fix these before publishing", details: local.errors }} />}
      <ErrorBox error={error} />
      <button className="btn btn-primary" disabled={!local.ok} onClick={submit}>{target ? "Publish new version" : "Publish service"}</button>
      {done && <p className="text-sm">Published <Link className="underline" href={`/services/${done.service_id}?version=${done.version}`}>version {done.version}</Link> · <Hash value={done.specification_hash} label="spec hash" /></p>}
    </div>
  );
}
