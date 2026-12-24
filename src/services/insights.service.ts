import { prisma } from "@/lib/prisma";
import { formatNumber } from "@/lib/formatters";
import { logger } from "@/lib/logger";
import { segmentTraffic } from "@/lib/traffic-model";
import type { InsightItem, InsightsResponse } from "@/types";

export interface RawInsightsInput {
  totalUrls: number;
  neverOpenedCount: number;
  expiringWithin7Days: number;
  topLink: { title: string | null; shortCode: string; visitCount: number } | null;
  weeklyTotalClicks: number;
  topThreeWeeklyClicks: number;
  topThreeWeeklyLinkCount: number;
}

/**
 * Pure, deterministic insight builder (unit-testable with zero DB or API dependency).
 * Safely handles empty datasets and avoids NaN / division-by-zero edge cases.
 */
export function buildInsightItems(input: RawInsightsInput): InsightItem[] {
  const items: InsightItem[] = [];

  if (input.totalUrls === 0) {
    return [
      {
        id: "getting-started",
        type: "highlight",
        severity: "info",
        metric: "Ready",
        title: "No links tracked yet",
        message: "Create and share your first short link to unlock traffic and expiration insights.",
        actionLabel: null,
        actionQuery: null,
      },
    ];
  }

  // 1. Weekly traffic concentration
  if (input.weeklyTotalClicks > 0 && input.topThreeWeeklyLinkCount > 0) {
    const sharePercent = Math.round(
      (input.topThreeWeeklyClicks / input.weeklyTotalClicks) * 100,
    );
    const linkLabel =
      input.topThreeWeeklyLinkCount === 1
        ? "1 URL"
        : `${input.topThreeWeeklyLinkCount} URLs`;
    items.push({
      id: "weekly-concentration",
      type: "traffic",
      severity: "info",
      metric: `${sharePercent}%`,
      title: `Top ${linkLabel} · last 7 days`,
      message: `${sharePercent}% of your ${formatNumber(input.weeklyTotalClicks)} visits in the last 7 days came from ${linkLabel}.`,
      actionLabel: "View all-time top",
      actionQuery: { sortBy: "visitCount", sortOrder: "desc", status: "all" },
    });
  } else {
    items.push({
      id: "weekly-concentration",
      type: "traffic",
      severity: "neutral",
      metric: "0",
      title: "Quiet week so far",
      message: "No visits recorded in the last 7 days. Share a short link to start collecting data.",
      actionLabel: null,
      actionQuery: null,
    });
  }

  // 2. Expiring within next 7 days
  if (input.expiringWithin7Days > 0) {
    const noun = input.expiringWithin7Days === 1 ? "link expires" : "links expire";
    items.push({
      id: "expiring-soon",
      type: "expiration",
      severity: "warning",
      metric: `${input.expiringWithin7Days}`,
      title: `${input.expiringWithin7Days} ${noun} within 7 days`,
      message: `Review active links approaching their deadline so shared campaigns don't break unexpectedly.`,
      actionLabel: "Review expiring",
      actionQuery: { status: "active", expiringSoon: true, sortBy: "expiresAt", sortOrder: "asc" },
    });
  } else {
    items.push({
      id: "expiring-soon",
      type: "expiration",
      severity: "positive",
      metric: "0",
      title: "No links expiring soon",
      message: "None of your active links are scheduled to expire in the next 7 days.",
      actionLabel: null,
      actionQuery: null,
    });
  }

  // 3. Most visited link
  if (input.topLink && input.topLink.visitCount > 0) {
    const label = input.topLink.title ?? `/r/${input.topLink.shortCode}`;
    items.push({
      id: "top-link",
      type: "highlight",
      severity: "positive",
      metric: formatNumber(input.topLink.visitCount),
      title: "Most visited · all time",
      message: `${label} leads your workspace with ${formatNumber(input.topLink.visitCount)} total visits.`,
      actionLabel: "View top links",
      actionQuery: { sortBy: "visitCount", sortOrder: "desc", status: "all" },
    });
  } else {
    items.push({
      id: "top-link",
      type: "highlight",
      severity: "neutral",
      metric: "0",
      title: "Waiting for first visit",
      message: "Copy and share one of your short URLs to see your top performer appear here.",
      actionLabel: null,
      actionQuery: null,
    });
  }

  // 4. Never-opened percentage
  const unusedPercent = Math.round((input.neverOpenedCount / input.totalUrls) * 100);
  const unusedLabel = input.neverOpenedCount === 1 ? "link has" : "links have";
  items.push({
    id: "never-opened",
    type: "cleanup",
    severity: unusedPercent >= 40 ? "warning" : "neutral",
    metric: `${unusedPercent}%`,
    title: `${unusedPercent}% never opened · all time`,
    message: `${formatNumber(input.neverOpenedCount)} of ${formatNumber(input.totalUrls)} ${unusedLabel} no recorded visits.`,
    actionLabel: input.neverOpenedCount > 0 ? "Review unused" : null,
    actionQuery:
      input.neverOpenedCount > 0
        ? { neverOpened: true, status: "all", sortBy: "createdAt", sortOrder: "desc" }
        : null,
  });

  return items;
}

/**
 * Privacy-safe allowlist sent to Groq on demand.
 * Never transmits destination URLs, titles, short codes, emails, or user IDs.
 */
export function buildBriefPayload(report: InsightsResponse) {
  return {
    rollingDailyVisitsOldestFirst: report.dailyVisits,
    totalLinks: report.linkCount,
    expiringInSevenDays: report.expiringCount,
    neverOpenedLinks: report.unusedCount,
    highTrafficGroup: report.segment,
  };
}

export async function generateGroqBrief(report: InsightsResponse): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Groq API key is not configured.");
  }

  const model = process.env.GROQ_MODEL?.trim() || "qwen/qwen3.8-27b";
  const payload = buildBriefPayload(report);

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_tokens: 180,
      messages: [
        {
          role: "system",
          content:
            "Write a short, practical link-management recommendation in plain English (1-2 sentences, max 40 words). Use only the provided aggregate counts. Give one clear observation and one concrete next step. No markdown, URLs, exclamation marks, hype words, or invented numbers.",
        },
        {
          role: "user",
          content: JSON.stringify(payload),
        },
      ],
    }),
  });

  if (!response.ok) {
    logger.warn("InsightsService", "Groq brief request failed", { status: response.status });
    throw new Error("AI summary is temporarily unavailable.");
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new Error("AI summary returned an empty response.");
  }

  return text;
}

export async function getUserInsights(userId: string): Promise<InsightsResponse> {
  const [linkStatsRows, topLink, weeklyRows, dailyRows, histogramRows] = await Promise.all([
    prisma.$queryRaw<
      Array<{ total_urls: bigint; never_opened: bigint; expiring_soon: bigint }>
    >`
      SELECT
        COUNT(*)::bigint AS total_urls,
        COUNT(*) FILTER (WHERE visit_count = 0)::bigint AS never_opened,
        COUNT(*) FILTER (
          WHERE expires_at IS NOT NULL
            AND expires_at > NOW()
            AND expires_at <= NOW() + INTERVAL '7 days'
        )::bigint AS expiring_soon
      FROM short_links
      WHERE user_id = ${userId}::uuid
    `,
    prisma.shortLink.findFirst({
      where: { userId },
      orderBy: [{ visitCount: "desc" }, { createdAt: "desc" }],
      select: { title: true, shortCode: true, visitCount: true },
    }),
    // Aggregate inside PostgreSQL (bounded 1-row result)
    prisma.$queryRaw<
      Array<{ total_clicks: bigint; top_three_clicks: bigint; top_three_count: bigint }>
    >`
      WITH weekly_by_link AS (
        SELECT ce.link_id, COUNT(*)::bigint AS clicks
        FROM click_events ce
        INNER JOIN short_links sl ON sl.id = ce.link_id
        WHERE sl.user_id = ${userId}::uuid
          AND ce.visited_at >= NOW() - INTERVAL '7 days'
        GROUP BY ce.link_id
      ),
      top_three AS (
        SELECT clicks
        FROM weekly_by_link
        ORDER BY clicks DESC
        LIMIT 3
      )
      SELECT
        COALESCE((SELECT SUM(clicks) FROM weekly_by_link), 0)::bigint AS total_clicks,
        COALESCE((SELECT SUM(clicks) FROM top_three), 0)::bigint AS top_three_clicks,
        (SELECT COUNT(*) FROM top_three)::bigint AS top_three_count
    `,
    // 7 trailing 24-hour buckets (index 0 = 6..7 days ago, index 6 = last 24h)
    prisma.$queryRaw<Array<{ bucket: number; clicks: bigint }>>`
      SELECT
        LEAST(6, GREATEST(0, 6 - FLOOR(EXTRACT(EPOCH FROM (NOW() - ce.visited_at)) / 86400)::int)) AS bucket,
        COUNT(*)::bigint AS clicks
      FROM click_events ce
      INNER JOIN short_links sl ON sl.id = ce.link_id
      WHERE sl.user_id = ${userId}::uuid
        AND ce.visited_at >= NOW() - INTERVAL '7 days'
      GROUP BY bucket
    `,
    // Compressed visit-frequency histogram for exact 1D k-means clustering
    prisma.$queryRaw<Array<{ visits: bigint; links: bigint }>>`
      WITH weekly_by_link AS (
        SELECT ce.link_id, COUNT(*)::bigint AS visits
        FROM click_events ce
        INNER JOIN short_links sl ON sl.id = ce.link_id
        WHERE sl.user_id = ${userId}::uuid
          AND ce.visited_at >= NOW() - INTERVAL '7 days'
        GROUP BY ce.link_id
      )
      SELECT visits, COUNT(*)::bigint AS links
      FROM weekly_by_link
      GROUP BY visits
    `,
  ]);

  const dailyVisits = [0, 0, 0, 0, 0, 0, 0];
  for (const row of dailyRows) {
    if (row.bucket >= 0 && row.bucket < 7) {
      dailyVisits[row.bucket] = Number(row.clicks);
    }
  }

  const segment = segmentTraffic(
    histogramRows.map((row) => ({
      visits: Number(row.visits),
      links: Number(row.links),
    })),
  );

  const linkStats = linkStatsRows[0];
  const weekly = weeklyRows[0];

  const linkCount = Number(linkStats?.total_urls ?? 0n);
  const unusedCount = Number(linkStats?.never_opened ?? 0n);
  const expiringCount = Number(linkStats?.expiring_soon ?? 0n);

  const items = buildInsightItems({
    totalUrls: linkCount,
    neverOpenedCount: unusedCount,
    expiringWithin7Days: expiringCount,
    topLink,
    weeklyTotalClicks: Number(weekly?.total_clicks ?? 0n),
    topThreeWeeklyClicks: Number(weekly?.top_three_clicks ?? 0n),
    topThreeWeeklyLinkCount: Number(weekly?.top_three_count ?? 0n),
  });

  return {
    generatedAt: new Date().toISOString(),
    source: "analytics",
    summary: null,
    dailyVisits,
    linkCount,
    expiringCount,
    unusedCount,
    segment,
    canGenerateBrief: Boolean(process.env.GROQ_API_KEY?.trim()) && linkCount > 0,
    items,
  };
}
