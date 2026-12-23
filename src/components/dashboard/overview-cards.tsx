"use client";

import { AlertCircle } from "lucide-react";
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
      <div className="flex items-center justify-between gap-4 rounded-xl border border-[#b91c1c]/20 bg-[#fef2f2] px-4 py-3 text-[13px] text-[#b91c1c]">
        <div className="flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span>Unable to load overview metrics</span>
        </div>
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  }

  const stats = [
    {
      label: "Total URLs",
      value: data ? formatNumber(data.totalUrls) : "—",
      note: null,
      dot: null,
      onClick: () => onSelectStatus("all"),
    },
    {
      label: "Active",
      value: data ? formatNumber(data.activeUrls) : "—",
      note:
        data && data.expiringWithin7Days > 0
          ? `${data.expiringWithin7Days} expiring in 7d`
          : null,
      dot: "bg-[#15803d]",
      onClick: () => onSelectStatus("active"),
    },
    {
      label: "Expired",
      value: data ? formatNumber(data.expiredUrls) : "—",
      note: null,
      dot: "bg-[#b91c1c]",
      onClick: () => onSelectStatus("expired"),
    },
    {
      label: "Total visits",
      value: data ? formatNumber(data.totalVisits) : "—",
      note: null,
      dot: null,
      onClick: undefined,
    },
  ];

  return (
    <section
      aria-label="Overview metrics"
      className="grid grid-cols-2 divide-x divide-y divide-black/8 overflow-hidden rounded-2xl border border-black/8 bg-white lg:grid-cols-4 lg:divide-y-0"
    >
      {stats.map((stat) => {
        const inner = (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-[13px] text-[#525252]">
              {stat.dot ? (
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${stat.dot}`} />
              ) : null}
              <span>{stat.label}</span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              {isLoading ? (
                <Skeleton className="h-8 w-20" />
              ) : (
                <span className="text-[30px] font-medium leading-none tracking-[-0.02em] text-[#171717] tabular-nums">
                  {stat.value}
                </span>
              )}
              {stat.note && !isLoading ? (
                <span className="font-mono text-xs text-[#b45309]">{stat.note}</span>
              ) : null}
            </div>
          </div>
        );

        if (stat.onClick) {
          return (
            <button
              key={stat.label}
              type="button"
              onClick={stat.onClick}
              className="cursor-pointer px-5 py-4 text-left transition-colors duration-150 hover:bg-[#fafafa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0f766e]"
            >
              {inner}
            </button>
          );
        }

        return (
          <div key={stat.label} className="px-5 py-4 text-left">
            {inner}
          </div>
        );
      })}
    </section>
  );
}
