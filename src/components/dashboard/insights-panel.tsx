"use client";

import { AlertCircle, ArrowUpRight } from "lucide-react";
import { TrafficNote } from "@/components/dashboard/traffic-note";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime, formatNumber } from "@/lib/formatters";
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
      return "bg-[#246137]";
    case "info":
      return "bg-[#0b3048]";
    default:
      return "bg-[#737373]";
  }
}

function WeeklyTraffic({ data }: { data: InsightsResponse }) {
  const daily = data.dailyVisits ?? [];
  const peak = Math.max(0, ...daily);
  if (!peak) return null;

  const end = Date.parse(data.generatedAt);
  const total = daily.reduce((sum, n) => sum + n, 0);

  return (
    <figure className="flex flex-col gap-4 border-b border-black/8 bg-[#f8f8fd] px-5 py-5 sm:flex-row sm:items-center sm:gap-12">
      <figcaption className="shrink-0">
        <span className="block text-sm text-[#315653]">Visits in the last 7 days</span>
        <strong className="block text-3xl font-semibold tabular-nums text-[#0b3048]">
          {formatNumber(total)}
        </strong>
        <span className="text-xs text-[#525252]">Each bar covers 24 hours</span>
      </figcaption>
      <div className="min-w-0 flex-1">
        <ol className="grid grid-cols-7 gap-2 text-center sm:gap-4">
          {daily.map((count, i) => {
            const until = end - (6 - i) * 86_400_000;
            const period = `${formatDateTime(new Date(until - 86_400_000))} – ${formatDateTime(new Date(until))}`;
            return (
              <li key={i} title={period} className="min-w-0">
                <span className="sr-only">
                  {period}, {formatNumber(count)} visits
                </span>
                <div
                  aria-hidden="true"
                  className="flex h-20 flex-col justify-end gap-1 font-mono text-xs tabular-nums text-[#355164]"
                >
                  <span>{Intl.NumberFormat("en-US", { notation: "compact" }).format(count)}</span>
                  <div
                    style={{ height: count ? Math.max(4, Math.round((count / peak) * 56)) : 2 }}
                    className={count ? "rounded-t-sm bg-[#0b3048]" : "rounded-sm bg-black/12"}
                  />
                </div>
              </li>
            );
          })}
        </ol>
        <div className="mt-1 flex justify-between text-xs text-[#525252]">
          <span>7 days ago</span>
          <span>Now</span>
        </div>
      </div>
    </figure>
  );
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
          <h2 id="insights" className="text-base font-medium text-[#0b3048]">
            Insights
          </h2>
          <span className="font-mono text-xs text-[#737373]">Last 7 days</span>
        </div>
      </div>

      {data && !isError ? <WeeklyTraffic data={data} /> : null}

      {data && !isError ? (
        <TrafficNote
          key={JSON.stringify([
            data.dailyVisits,
            data.linkCount,
            data.expiringCount,
            data.unusedCount,
            data.segment,
          ])}
          report={data}
        />
      ) : null}

      {isError ? (
        <div className="flex items-center justify-between gap-4 px-5 py-4 text-sm text-[#b91c1c]">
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
            <div
              key={item.id}
              className="flex min-w-0 flex-col justify-between break-words px-5 py-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotForSeverity(item.severity)}`}
                  />
                  <span className="font-mono text-xl font-medium text-[#0b3048] tabular-nums">
                    {item.metric}
                  </span>
                </div>
                <h3 className="mt-2 text-sm font-medium text-[#0b3048]">{item.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-[#737373]">{item.message}</p>
              </div>

              {item.actionLabel && item.actionQuery ? (
                <button
                  type="button"
                  onClick={() => onApplyAction(item.actionQuery!)}
                  className="mt-3 inline-flex w-fit cursor-pointer items-center gap-1 text-sm font-medium text-[#0b3048] underline underline-offset-4 transition-colors duration-150 hover:text-[#194b6b]"
                >
                  {item.actionLabel}
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.6} />
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
