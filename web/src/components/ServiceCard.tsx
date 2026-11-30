"use client";
import Link from "next/link";
import { ArrowUpRight, Database, FileText, FlaskConical, Languages, Accessibility, Sparkles } from "lucide-react";
import { Avatar, money, CATEGORY_LABEL } from "@/components/ui";
import { SpotlightCard } from "@/components/fx";

export type ServiceRow = { service_id: string; provider_id: string; provider_name: string; name: string; short_description: string; category: string; price_amount: string; asset_id: string; current_version: number };

export const CATEGORY_ICON: Record<string, typeof Database> = {
  "data-services": Database,
  "document-services": FileText,
  "software-testing": FlaskConical,
  translation: Languages,
  "web-audits": Accessibility,
};

export function ServiceCard({ s }: { s: ServiceRow }) {
  const Icon = CATEGORY_ICON[s.category] ?? Sparkles;
  return (
    <Link href={`/services/${s.service_id}`} className="block h-full">
      <SpotlightCard className="h-full p-5">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-white/[0.03] px-2.5 py-1 text-xs text-muted-foreground">
              <Icon className="h-3.5 w-3.5 text-primary" /> {CATEGORY_LABEL[s.category] ?? s.category}
            </span>
            <ArrowUpRight className="h-4 w-4 text-muted-foreground transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
          </div>
          <h3 className="mt-4 text-[17px] font-semibold leading-snug">{s.name}</h3>
          <p className="mt-2 line-clamp-3 flex-1 text-sm text-muted-foreground">{s.short_description}</p>
          <div className="mt-5 flex items-center gap-2 border-t border-border pt-4 text-sm">
            <Avatar name={s.provider_name} />
            <span className="truncate text-muted-foreground">{s.provider_name}</span>
            <span className="ml-auto text-lg font-semibold">{money(s.price_amount, s.asset_id)}</span>
          </div>
        </div>
      </SpotlightCard>
    </Link>
  );
}
