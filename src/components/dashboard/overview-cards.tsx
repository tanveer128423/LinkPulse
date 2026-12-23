"use client";

import { Activity, AlertCircle, Link2, MousePointerClick, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatNumber } from "@/lib/formatters";
import type { OverviewStats } from "@/types";

interface OverviewCardsProps {
  data?: OverviewStats;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onSelectStatus: (status: "all" | "active" | "expired") => void;
}

export function OverviewCards({
  data,
  isLoading,
  isError,
  onRetry,
  onSelectStatus,
}: OverviewCardsProps) {
  if (isError) {
    return (
      <div className="flex items-center justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
        <div className="flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>Unable to load overview metrics.</span>
        </div>
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  }

  const cards = [
    {
      label: "Total URLs",
      value: data ? formatNumber(data.totalUrls) : "—",
      hint: "All shortened links",
      icon: Link2,
      iconClass: "bg-slate-100 text-slate-700",
      onClick: () => onSelectStatus("all"),
    },
    {
      label: "Active URLs",
      value: data ? formatNumber(data.activeUrls) : "—",
      hint:
        data && data.expiringWithin7Days > 0
          ? `${data.expiringWithin7Days} expiring in 7d`
          : "Live & redirecting",
      icon: ShieldCheck,
      iconClass: "bg-emerald-50 text-emerald-600",
      onClick: () => onSelectStatus("active"),
    },
    {
      label: "Expired URLs",
      value: data ? formatNumber(data.expiredUrls) : "—",
      hint: "Returning 410 Gone",
      icon: Activity,
      iconClass: "bg-rose-50 text-rose-600",
      onClick: () => onSelectStatus("expired"),
    },
    {
      label: "Total Visits",
      value: data ? formatNumber(data.totalVisits) : "—",
      hint: "Cumulative tracked clicks",
      icon: MousePointerClick,
      iconClass: "bg-indigo-50 text-indigo-600",
      onClick: undefined,
    },
  ];

  return (
    <section aria-label="Overview metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        const interactive = Boolean(card.onClick);
        const content = (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-500">{card.label}</p>
                {isLoading ? (
                  <Skeleton className="mt-2.5 h-8 w-20" />
                ) : (
                  <p className="mt-1.5 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                    {card.value}
                  </p>
                )}
              </div>
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${card.iconClass}`}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-xs text-slate-500">{card.hint}</p>
          </>
        );

        if (interactive) {
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className="w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-5 text-left transition-all hover:border-slate-300 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              {content}
            </button>
          );
        }

        return (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 bg-white p-5 text-left"
          >
            {content}
          </div>
        );
      })}
    </section>
  );
}
