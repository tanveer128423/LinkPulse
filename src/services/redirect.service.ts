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

  const referrerDomain = extractReferrerDomain(options.referrerHeader ?? null);

  if (!options.trackVisit) {
    // HEAD requests inspect status without incrementing visit counts
    const link = await prisma.shortLink.findUnique({
      where: { shortCode },
      select: { id: true, originalUrl: true, expiresAt: true },
    });
    if (!link) return { kind: "not_found", shortCode };
    if (link.expiresAt && link.expiresAt.getTime() <= Date.now()) {
      return { kind: "expired", shortCode };
    }
    return { kind: "redirect", originalUrl: link.originalUrl, linkId: link.id };
  }

  // Single transactional guard eliminates TOCTOU races on concurrent delete or expiration:
  // only increments visit_count and records click_events if the link still exists AND is active.
  return prisma.$transaction(async (tx) => {
    const updatedRows = await tx.$queryRaw<Array<{ id: string; original_url: string }>>`
      UPDATE short_links
      SET
        visit_count = visit_count + 1,
        last_visited_at = NOW(),
        updated_at = NOW()
      WHERE short_code = ${shortCode}
        AND (expires_at IS NULL OR expires_at > NOW())
      RETURNING id, original_url
    `;

    const updated = updatedRows[0];
    if (updated) {
      await tx.clickEvent.create({
        data: {
          linkId: updated.id,
          referrerDomain,
        },
      });
      return {
        kind: "redirect",
        originalUrl: updated.original_url,
        linkId: updated.id,
      };
    }

    // Distinguish missing/deleted (404) from expired (410)
    const existing = await tx.shortLink.findUnique({
      where: { shortCode },
      select: { id: true },
    });
    return existing ? { kind: "expired", shortCode } : { kind: "not_found", shortCode };
  });
}
