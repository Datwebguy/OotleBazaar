"use client";
import Link from "next/link";
import { Avatar, money, CATEGORY_LABEL } from "@/components/ui";

export type ServiceRow = { service_id: string; provider_id: string; provider_name: string; name: string; short_description: string; category: string; price_amount: string; asset_id: string; current_version: number };

export function ServiceCard({ s }: { s: ServiceRow }) {
  return (
    <Link href={`/services/${s.service_id}`} className="card p-5 hover:border-accent hover:shadow-md transition flex flex-col group">
      <span className="text-xs font-medium text-accent">{CATEGORY_LABEL[s.category] ?? s.category}</span>
      <h3 className="font-semibold text-[17px] leading-snug mt-1 group-hover:underline">{s.name}</h3>
      <p className="text-sm text-muted mt-1.5 line-clamp-3 flex-1">{s.short_description}</p>
      <div className="mt-4 pt-3 border-t border-line flex items-center gap-2 text-sm">
        <Avatar name={s.provider_name} />
        <span className="truncate">{s.provider_name}</span>
        <span className="ml-auto text-xs text-muted">From</span>
        <span className="font-bold">{money(s.price_amount, s.asset_id)}</span>
      </div>
    </Link>
  );
}
