"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, money, Status, NeedActor, useActorReload, useSession, ErrorBox, ApiError } from "@/components/ui";

type Row = { job_id: string; status: string; amount: string; asset_id: string; service_name: string; service_version: number; viewer_role: string; updated_at: string };

export default function Orders() {
  const { session } = useSession();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [tab, setTab] = useState<"buyer" | "provider">("buyer");
  const [error, setError] = useState<ApiError | null>(null);
  const load = useCallback(() => { api<{ results: Row[] }>("/api/jobs").then((r) => setRows(r.results)).catch(setError); }, []);
  useEffect(() => { if (session?.actor) load(); }, [session?.actor, load]);
  useActorReload(load);
  if (!session?.actor) return <NeedActor purpose="see your orders" />;
  const shown = rows?.filter((r) => r.viewer_role === tab) ?? [];
  return (
    <div className="space-y-5 max-w-4xl">
      <h1 className="text-3xl font-bold tracking-tight">My orders</h1>
      <div className="flex gap-2 text-sm">
        {(["buyer", "provider"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-full border px-4 py-1.5 ${tab === t ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>{t === "buyer" ? "Buying" : "Selling"}</button>
        ))}
      </div>
      <ErrorBox error={error} />
      {rows && shown.length === 0 && <div className="card p-8 text-center text-muted-foreground">{tab === "buyer" ? <>No orders yet. <Link className="underline" href="/explore">Explore services</Link></> : "No orders for your services yet."}</div>}
      <div className="card divide-y divide-border">
        {shown.map((j) => (
          <Link key={j.job_id} href={`/jobs/${j.job_id}`} className="flex flex-wrap items-center gap-3 p-4 hover:bg-foreground/[0.03]">
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate">{j.service_name}</div>
              <div className="text-xs text-muted-foreground">Updated {new Date(j.updated_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</div>
            </div>
            <Status value={j.status} role={j.viewer_role} />
            <span className="font-semibold w-24 text-right">{money(j.amount, j.asset_id)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
