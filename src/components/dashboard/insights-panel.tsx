"use client";

import {
  AlertCircle,
  ArrowRight,
  Clock,
  Sparkles,
  TrendingUp,
  Trophy,
  ZapOff,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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

function getInsightStyle(item: InsightItem) {
  switch (item.type) {
    case "traffic":
      return {
        icon: TrendingUp,
        iconBg: "bg-indigo-50 text-indigo-600",
        metricClass: "text-indigo-700",
      };
    case "expiration":
      return {
        icon: Clock,
        iconBg: item.severity === "warning" ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600",
        metricClass: item.severity === "warning" ? "text-amber-700" : "text-emerald-700",
      };
    case "highlight":
      return {
        icon: Trophy,
        iconBg: "bg-emerald-50 text-emerald-600",
        metricClass: "text-emerald-700",
      };
    case "cleanup":
      return {
        icon: ZapOff,
        iconBg: "bg-slate-100 text-slate-600",
        metricClass: "text-slate-700",
      };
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
      aria-label="Data insights"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Insights</h2>
          </div>
          <Badge tone={data?.source === "analytics+ai" ? "indigo" : "slate"}>
            {data?.source === "analytics+ai" ? "AI Summary + Analytics" : "Live Analytics"}
          </Badge>
        </div>
        <p className="text-xs text-slate-500">
          Computed from your link activity &amp; expiration schedule
        </p>
      </div>

      {data?.summary ? (
        <p className="mb-4 rounded-xl border border-indigo-100 bg-indigo-50/50 px-4 py-2.5 text-sm text-indigo-950">
          {data.summary}
        </p>
      ) : null}

      {isError ? (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>Insights are temporarily unavailable. Your links table is unaffected.</span>
          </div>
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Retry
          </Button>
        </div>
      ) : isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
              <Skeleton className="h-6 w-14" />
              <Skeleton className="mt-3 h-4 w-3/4" />
              <Skeleton className="mt-2 h-3 w-full" />
            </div>
          ))}
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 gap-3 ${
            (data?.items.length ?? 0) === 1
              ? "sm:grid-cols-1"
              : "sm:grid-cols-2 lg:grid-cols-4"
          }`}
        >
          {data?.items.map((item) => {
            const style = getInsightStyle(item);
            const Icon = style.icon;
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 transition-colors hover:border-slate-300 hover:bg-white"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xl font-semibold tabular-nums ${style.metricClass}`}>
                      {item.metric}
                    </span>
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-lg ${style.iconBg}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-sm font-medium text-slate-900">{item.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">{item.message}</p>
                </div>

                {item.actionLabel && item.actionQuery ? (
                  <button
                    type="button"
                    onClick={() => onApplyAction(item.actionQuery!)}
                    className="mt-3 inline-flex w-fit cursor-pointer items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                  >
                    {item.actionLabel}
                    <ArrowRight className="h-3 w-3" />
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
