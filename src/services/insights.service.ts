import { prisma } from "@/lib/prisma";
import { formatNumber, SEVEN_DAYS_MS } from "@/lib/formatters";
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
      actionLabel: "Sort by visits",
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
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - SEVEN_DAYS_MS);
  const inSevenDays = new Date(now.getTime() + SEVEN_DAYS_MS);

  const [totalUrls, neverOpenedCount, expiringWithin7Days, topLink, weeklyGroups] =
    await Promise.all([
      prisma.shortLink.count({ where: { userId } }),
      prisma.shortLink.count({ where: { userId, visitCount: 0 } }),
      prisma.shortLink.count({
        where: { userId, expiresAt: { gt: now, lte: inSevenDays } },
      }),
      prisma.shortLink.findFirst({
        where: { userId },
        orderBy: [{ visitCount: "desc" }, { createdAt: "desc" }],
        select: { title: true, shortCode: true, visitCount: true },
      }),
      prisma.clickEvent.groupBy({
        by: ["linkId"],
        where: {
          visitedAt: { gte: sevenDaysAgo },
          link: { userId },
        },
        _count: { id: true },
        orderBy: { _count: { id: "desc" } },
      }),
    ]);

  const weeklyTotalClicks = weeklyGroups.reduce((sum, group) => sum + group._count.id, 0);
  const topThree = weeklyGroups.slice(0, 3);
  const topThreeWeeklyClicks = topThree.reduce((sum, group) => sum + group._count.id, 0);

  const items = buildInsightItems({
    totalUrls,
    neverOpenedCount,
    expiringWithin7Days,
    topLink,
    weeklyTotalClicks,
    topThreeWeeklyClicks,
    topThreeWeeklyLinkCount: topThree.length,
  });

  const summary = totalUrls > 0 ? await generateOptionalAiSummary(items) : null;

  return {
    generatedAt: now.toISOString(),
    source: summary ? "analytics+ai" : "analytics",
    summary,
    items,
  };
}
