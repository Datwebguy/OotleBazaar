"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Avatar, money, CATEGORY_LABEL } from "@/components/ui";
import { ServiceArt } from "@/components/art";
import { motion } from "@/components/fx";
import { Database } from "lucide-react";

export type ServiceRow = {
  service_id: string; provider_id: string; provider_name: string; name: string; short_description: string; category: string;
  price_amount: string; asset_id: string; current_version: number; checks?: number; revisions?: number; turnaround?: string; completed?: number;
};
export const CATEGORY_ICON: Record<string, typeof Database> = {};

export function TokenBadge() {
  return <span className="grid h-5 w-5 place-items-center rounded-full bg-gradient-to-br from-cyan-300 to-teal-500 text-[10px] font-bold text-[#031520]">T</span>;
}

/** OKX-style horizontal listing row. */
export function ServiceListRow({ s }: { s: ServiceRow }) {
  return (
    <motion.div whileHover={{ x: 4 }} transition={{ type: "spring", stiffness: 400, damping: 30 }}>
      <Link href={`/services/${s.service_id}`} className="group flex overflow-hidden rounded-lg border border-foreground/10 bg-card/80 transition hover:border-primary/40 hover:bg-accent">
        <ServiceArt id={s.service_id} category={s.category} className="h-auto w-20 shrink-0 sm:w-40" iconSize={28} />
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 p-3 sm:gap-2 sm:p-5">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{CATEGORY_LABEL[s.category] ?? s.category}</div>
          <h3 className="line-clamp-2 text-[15px] leading-snug sm:truncate sm:text-xl">{s.name}</h3>
          <p className="hidden text-[13px] text-muted-foreground sm:line-clamp-1">{s.short_description}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-foreground/85">
            <span className="flex items-center gap-1.5"><Avatar name={s.provider_name} size={18} /> {s.provider_name}</span>
            {s.checks != null && <><span className="hidden text-foreground/20 sm:inline">|</span><span className="hidden sm:inline">{s.checks} acceptance checks</span></>}
            {s.revisions != null && <><span className="hidden text-foreground/20 sm:inline">|</span><span className="hidden sm:inline">{s.revisions} revision</span></>}
            {s.turnaround && <><span className="hidden text-foreground/20 sm:inline">|</span><span className="hidden sm:inline">~{s.turnaround}</span></>}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end justify-center gap-2 pl-1 pr-3 sm:pl-2 sm:pr-5">
          <span className="flex items-center gap-1.5 text-lg font-semibold sm:gap-2 sm:text-2xl"><TokenBadge />{money(s.price_amount, "").trim()}<span className="text-[12px] font-normal text-muted-foreground">TARI</span></span>
          <ArrowUpRight className="h-4 w-4 text-muted-foreground transition group-hover:text-primary" />
        </div>
      </Link>
    </motion.div>
  );
}

/** Compact card variant (provider page). */
export function ServiceCard({ s }: { s: ServiceRow }) {
  return (
    <Link href={`/services/${s.service_id}`} className="group block overflow-hidden rounded-lg border border-foreground/10 bg-card/80 transition hover:border-primary/40">
      <ServiceArt id={s.service_id} category={s.category} className="h-36 w-full" />
      <div className="p-4">
        <div className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{CATEGORY_LABEL[s.category] ?? s.category}</div>
        <h3 className="mt-1 text-lg leading-snug">{s.name}</h3>
        <div className="mt-3 flex items-center gap-2 text-lg font-semibold"><TokenBadge />{money(s.price_amount, "").trim()} <span className="text-[12px] font-normal text-muted-foreground">TARI</span></div>
      </div>
    </Link>
  );
}
