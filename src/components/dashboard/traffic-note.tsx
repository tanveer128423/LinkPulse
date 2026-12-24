"use client";

import { useMutation } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";
import type { InsightsResponse } from "@/types";

interface BriefResponse {
  text: string;
  generatedAt: string;
}

export function TrafficNote({ report }: { report: InsightsResponse }) {
  const group = report.segment;
  const brief = useMutation({
    mutationFn: () => apiFetch<BriefResponse>("/api/v1/insights/brief", { method: "POST" }),
  });

  if (!report.linkCount || (!group && !report.canGenerateBrief)) {
    return null;
  }

  const sharePercent = group ? Math.round((group.visits / group.total) * 100) : 0;
  const restVisits = group ? Math.max(0, group.total - group.visits) : 0;
  const generatedLabel = brief.data
    ? new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(
        new Date(brief.data.generatedAt),
      )
    : null;

  return (
    <div
      className={`grid grid-cols-1 divide-y divide-black/8 border-b border-black/8 bg-[#fafafa] ${
        group && report.canGenerateBrief ? "lg:grid-cols-2 lg:divide-x lg:divide-y-0" : ""
      }`}
    >
      {/* Left: Exact 1D k-means high-traffic cluster */}
      {group ? (
        <div className="flex flex-col justify-between gap-4 px-5 py-5">
          <div>
            <div className="flex min-h-[28px] items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#0b3048]" />
                <h3 className="text-sm font-medium text-[#0b3048]">High-traffic links</h3>
              </div>
              <span className="font-mono text-xs text-[#737373] tabular-nums">
                {group.links} of {group.visitedLinks} visited
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap items-baseline gap-2">
              <span className="font-mono text-2xl font-medium leading-none tracking-[-0.02em] text-[#0b3048] tabular-nums">
                {sharePercent}%
              </span>
              <span className="text-xs text-[#525252]">of weekly visits</span>
            </div>

            <div className="mt-3 w-full">
              <div
                className="flex h-2.5 w-full overflow-hidden rounded-sm bg-[#0b3048]/10"
                role="img"
                aria-label={`High-traffic group accounts for ${sharePercent}% of weekly visits`}
              >
                <div
                  style={{ width: `${sharePercent}%` }}
                  className="h-full bg-[#0b3048] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-[#737373] tabular-nums">
                <span>Top cluster · {group.visits}</span>
                <span>Other · {restVisits}</span>
              </div>
            </div>
          </div>

          <p className="text-xs text-[#737373] tabular-nums">
            Links with {group.minimum}+ visits in the last 7 days.
          </p>
        </div>
      ) : null}

      {/* Right: On-demand AI summary */}
      {report.canGenerateBrief ? (
        <div className="flex flex-col justify-between gap-4 px-5 py-5">
          <div>
            <div className="flex min-h-[28px] flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#0b3048]" />
                <h3 className="text-sm font-medium text-[#0b3048]">AI summary</h3>
              </div>
              <div className="flex items-center gap-3">
                {generatedLabel ? (
                  <span className="font-mono text-xs text-[#737373] tabular-nums">
                    {generatedLabel}
                  </span>
                ) : null}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  loading={brief.isPending}
                  onClick={() => brief.mutate()}
                >
                  {!brief.isPending && brief.data ? (
                    <RefreshCw className="h-3 w-3" strokeWidth={1.6} />
                  ) : null}
                  {brief.data ? "Regenerate" : "Generate"}
                </Button>
              </div>
            </div>

            <div role="status" className="mt-2.5">
              {brief.data ? (
                <p className="max-w-xl text-[14px] leading-relaxed text-[#0b3048]">
                  {brief.data.text}
                </p>
              ) : brief.isError ? (
                <p className="text-sm leading-relaxed text-[#b91c1c]">
                  {brief.error instanceof Error
                    ? brief.error.message
                    : "AI summary unavailable right now. Your analytics are still available."}
                </p>
              ) : (
                <p className="max-w-md text-sm leading-relaxed text-[#737373]">
                  Click Generate for a concise observation and next step based on your aggregate
                  counts.
                </p>
              )}
            </div>
          </div>

          <p className="text-xs text-[#737373]">
            Aggregate counts only. URLs and titles stay private.
          </p>
        </div>
      ) : null}
    </div>
  );
}
