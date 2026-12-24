import type { LinkCategory, PrismaClient } from "@prisma/client";
import { generateShortCode } from "@/lib/short-code";

const DAY_MS = 86_400_000;

// [label, category, expiry offset in days, visits in last week, older visits]
const EXAMPLES: Array<[string, LinkCategory, number | null, number, number]> = [
  ["Q1 product launch", "CAMPAIGN", 3, 42, 81],
  ["Developer quickstart", "DOCUMENTATION", null, 28, 62],
  ["Growth webinar signup", "MARKETING", 5, 19, 11],
  ["Engineering blog thread", "SOCIAL", null, 7, 3],
  ["Team pricing newsletter", "MARKETING", 18, 4, 12],
  ["Spring flash sale", "CAMPAIGN", -4, 0, 15],
  ["Closed beta invite", "CAMPAIGN", -11, 0, 14],
  ["Instagram link in bio", "SOCIAL", null, 0, 0],
  ["SDK v2 migration guide", "DOCUMENTATION", 6, 0, 0],
  ["Partner co-marketing kit", "OTHER", 30, 0, 0],
];

export async function populateDemoExamples(db: PrismaClient, userId: string): Promise<void> {
  const now = Date.now();

  const creates = EXAMPLES.map(([title, category, expiryDays, recent, older], idx) => {
    const createdAt = new Date(now - (21 + idx) * DAY_MS);
    const expiresAt = expiryDays === null ? null : new Date(now + expiryDays * DAY_MS);
    const events = Array.from({ length: recent + older }, (_, j) => ({
      visitedAt: new Date(
        j < recent
          ? now - ((j + 1) / (recent + 1)) * 6 * DAY_MS
          : createdAt.getTime() + ((j - recent + 1) / (older + 1)) * 8 * DAY_MS,
      ),
    }));

    return db.shortLink.create({
      data: {
        title,
        category,
        userId,
        createdAt,
        expiresAt,
        shortCode: generateShortCode(),
        originalUrl: `https://example.com/?campaign=${encodeURIComponent(title)}`,
        visitCount: events.length,
        lastVisitedAt: events.length
          ? new Date(Math.max(...events.map((e) => e.visitedAt.getTime())))
          : null,
        clickEvents: events.length > 0 ? { createMany: { data: events } } : undefined,
      },
    });
  });

  await db.$transaction(creates);
}
