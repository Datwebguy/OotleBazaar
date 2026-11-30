"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, money, Status, NeedActor, useActorReload, useSession, ErrorBox, ApiError } from "@/components/ui";

type Row = { job_id: string; status: string; amount: string; asset_id: string; service_name: string; service_version: number; viewer_role: string; updated_at: string };

export default function Jobs() {
  const { session } = useSession();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const load = useCallback(() => { api<{ results: Row[] }>("/api/jobs").then((r) => setRows(r.results)).catch(setError); }, []);
  useEffect(() => { if (session?.actor) load(); }, [session?.actor, load]);
  useActorReload(load);
  if (!session?.actor) return <NeedActor />;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">My jobs</h1>
      <ErrorBox error={error} />
      {rows?.length === 0 && <p className="text-muted">No jobs yet. <Link className="underline" href="/">Browse services</Link>.</p>}
      <div className="card divide-y divide-line">
        {rows?.map((j) => (
          <Link key={j.job_id} href={`/jobs/${j.job_id}`} className="flex flex-wrap items-center gap-3 p-4 hover:bg-bg">
            <Status value={j.status} />
            <span className="font-medium">{j.service_name} <span className="text-muted text-sm">v{j.service_version}</span></span>
            <span className="text-sm text-muted">as {j.viewer_role}</span>
            <span className="ml-auto font-semibold">{money(j.amount, j.asset_id)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
