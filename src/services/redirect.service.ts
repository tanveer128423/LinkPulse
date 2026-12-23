import { prisma } from "@/lib/prisma";
import { isValidShortCodeFormat } from "@/lib/short-code";

export type RedirectResult =
  | { kind: "redirect"; originalUrl: string; linkId: string }
  | { kind: "expired"; shortCode: string }
  | { kind: "not_found"; shortCode: string };

function extractReferrerDomain(referrerHeader: string | null): string | null {
  if (!referrerHeader) return null;
  try {
    const parsed = new URL(referrerHeader);
    return parsed.hostname.slice(0, 255).toLowerCase();
  } catch {
    return null;
  }
}

export async function resolveShortLink(
  shortCode: string,
  options: { trackVisit: boolean; referrerHeader?: string | null },
): Promise<RedirectResult> {
  if (!isValidShortCodeFormat(shortCode)) {
    return { kind: "not_found", shortCode };
  }

  const now = new Date();

  const link = await prisma.shortLink.findUnique({
    where: { shortCode },
    select: {
      id: true,
      originalUrl: true,
      expiresAt: true,
    },
  });

  if (!link) {
    return { kind: "not_found", shortCode };
  }

  if (link.expiresAt && link.expiresAt.getTime() <= now.getTime()) {
    return { kind: "expired", shortCode };
  }

  if (options.trackVisit) {
    const referrerDomain = extractReferrerDomain(options.referrerHeader ?? null);

    // Atomic increment prevents lost updates under concurrent viral traffic spikes
    await prisma.$transaction([
      prisma.shortLink.update({
        where: { id: link.id },
        data: {
          visitCount: { increment: 1 },
          lastVisitedAt: now,
        },
      }),
      prisma.clickEvent.create({
        data: {
          linkId: link.id,
          visitedAt: now,
          referrerDomain,
        },
      }),
    ]);
  }

  return {
    kind: "redirect",
    originalUrl: link.originalUrl,
    linkId: link.id,
  };
}
