"use client";

import { AlertCircle, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { InsightActionQuery, InsightItem, InsightsResponse } from "@/types";

interface InsightsPanelProps {
  data?: InsightsResponse;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onApplyAction: (query: InsightActionQuery) => void;
}

function dotForSeverity(severity: InsightItem["severity"]): string {
  switch (severity) {
    case "warning":
      return "bg-[#b45309]";
    case "positive":
      return "bg-[#15803d]";
    case "info":
      return "bg-[#0f766e]";
    default:
      return "bg-[#737373]";
  }
}

export function InsightsPanel({
  data,
  isLoading,
  isError,
  onRetry,
  onApplyAction,
}: InsightsPanelProps) {
  return (
    <section
      aria-label="Insights"
      className="overflow-hidden rounded-2xl border border-black/8 bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/8 px-5 py-3">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-medium text-[#171717]">Insights</h2>
          <span className="font-mono text-xs text-[#737373]">
            {data?.source === "analytics+ai" ? "Analytics + AI" : "Last 7 days"}
          </span>
        </div>
      </div>

      {data?.summary ? (
        <p className="border-b border-black/6 bg-[#fafafa] px-5 py-3 text-[13px] text-[#525252]">
          {data.summary}
        </p>
      ) : null}

      {isError ? (
        <div className="flex items-center justify-between gap-4 px-5 py-4 text-[13px] text-[#b91c1c]">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>Insights are temporarily unavailable</span>
          </div>
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Retry
          </Button>
        </div>
      ) : isLoading ? (
        <div className="grid grid-cols-1 divide-y divide-black/6 sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="space-y-2 px-5 py-4">
              <Skeleton className="h-5 w-14" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-full" />
            </div>
          ))}
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 divide-y divide-black/6 ${
            (data?.items.length ?? 0) === 1
              ? "sm:grid-cols-1"
              : "sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0"
          }`}
        >
          {data?.items.map((item) => (
            <div key={item.id} className="flex flex-col justify-between px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotForSeverity(item.severity)}`}
                  />
                  <span className="font-mono text-base font-medium text-[#171717] tabular-nums">
                    {item.metric}
                  </span>
                </div>
                <h3 className="mt-2 text-[13px] font-medium text-[#171717]">{item.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#737373]">{item.message}</p>
              </div>

              {item.actionLabel && item.actionQuery ? (
                <button
                  type="button"
                  onClick={() => onApplyAction(item.actionQuery!)}
                  className="mt-3 inline-flex w-fit cursor-pointer items-center gap-1 text-xs font-medium text-[#0f766e] transition-colors duration-150 hover:text-[#115e59]"
                >
                  {item.actionLabel}
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
