import { prisma } from "@/lib/prisma";
import { formatNumber } from "@/lib/formatters";
import { logger } from "@/lib/logger";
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
      title: `Top ${linkLabel} drove this week's traffic`,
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
      message: "No visits have been recorded in the last 7 days. Share a short link to start collecting traffic data.",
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
      title: "Top-performing link",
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
    title: `${unusedPercent}% of URLs never opened`,
    message: `${formatNumber(input.neverOpenedCount)} of ${formatNumber(input.totalUrls)} ${unusedLabel} received 0 visits so far.`,
    actionLabel: input.neverOpenedCount > 0 ? "Review unused" : null,
    actionQuery:
      input.neverOpenedCount > 0
        ? { neverOpened: true, status: "all", sortBy: "createdAt", sortOrder: "desc" }
        : null,
  });

  return items;
}

/**
 * Optional LLM narration layer (only invoked when GEMINI_API_KEY is configured).
 * Always fails safely back to deterministic analytics without blocking the dashboard.
 */
async function generateOptionalAiSummary(items: InsightItem[]): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || items.length === 0) return null;

  try {
    const facts = items.map((item) => `- ${item.title}: ${item.message}`).join("\n");
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(3500),
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Write a single concise, practical 1-sentence marketing summary (max 28 words) strictly based on these verified link metrics. Do not invent numbers:\n${facts}`,
                },
              ],
            },
          ],
          generationConfig: { maxOutputTokens: 80, temperature: 0.2 },
        }),
      },
    );

    if (!response.ok) return null;
    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return text && text.length > 0 ? text : null;
  } catch (error) {
    logger.warn("InsightsService", "Optional AI summary failed; falling back to analytics only", {
      error,
    });
    return null;
  }
}

export async function getUserInsights(userId: string): Promise<InsightsResponse> {
  const [linkStatsRows, topLink, weeklyRows] = await Promise.all([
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
    // Aggregate inside PostgreSQL (bounded result of 1 row instead of loading every linkId into memory)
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
  ]);

  const linkStats = linkStatsRows[0];
  const weekly = weeklyRows[0];

  const items = buildInsightItems({
    totalUrls: Number(linkStats?.total_urls ?? 0n),
    neverOpenedCount: Number(linkStats?.never_opened ?? 0n),
    expiringWithin7Days: Number(linkStats?.expiring_soon ?? 0n),
    topLink,
    weeklyTotalClicks: Number(weekly?.total_clicks ?? 0n),
    topThreeWeeklyClicks: Number(weekly?.top_three_clicks ?? 0n),
    topThreeWeeklyLinkCount: Number(weekly?.top_three_count ?? 0n),
  });

  const summary =
    Number(linkStats?.total_urls ?? 0n) > 0
      ? await generateOptionalAiSummary(items)
      : null;

  return {
    generatedAt: new Date().toISOString(),
    source: summary ? "analytics+ai" : "analytics",
    summary,
    items,
  };
}
