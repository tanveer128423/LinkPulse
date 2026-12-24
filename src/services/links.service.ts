import { Prisma, type LinkCategory as PrismaLinkCategory, type ShortLink } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/api-response";
import { computeLinkStatus, isExpiringWithinDays, SEVEN_DAYS_MS } from "@/lib/formatters";
import { generateShortCode } from "@/lib/short-code";
import { buildShortUrl } from "@/lib/utils";
import type {
  LinkCategory,
  LinkDto,
  OverviewStats,
  PaginatedLinksResponse,
} from "@/types";

const MAX_CODE_COLLISION_RETRIES = 5;

function isShortCodeUniqueCollision(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return false;
  }
  const prismaErr = error as { code?: unknown; meta?: { target?: unknown } };
  if (prismaErr.code !== "P2002") return false;

  const target = prismaErr.meta?.target;
  if (Array.isArray(target)) {
    return target.some((col) => String(col).includes("short_code") || String(col).includes("shortCode"));
  }
  if (typeof target === "string") {
    return target.includes("short_code") || target.includes("shortCode");
  }
  return false;
}

export function toLinkDto(
  link: ShortLink,
  now: Date = new Date(),
  originOverride?: string,
): LinkDto {
  const status = computeLinkStatus(link.expiresAt, now);
  return {
    id: link.id,
    shortCode: link.shortCode,
    shortUrl: buildShortUrl(link.shortCode, originOverride),
    originalUrl: link.originalUrl,
    title: link.title,
    category: (link.category as LinkCategory | null) ?? null,
    status,
    visitCount: link.visitCount,
    lastVisitedAt: link.lastVisitedAt ? link.lastVisitedAt.toISOString() : null,
    expiresAt: link.expiresAt ? link.expiresAt.toISOString() : null,
    createdAt: link.createdAt.toISOString(),
    updatedAt: link.updatedAt.toISOString(),
    isExpiringSoon: status === "ACTIVE" && isExpiringWithinDays(link.expiresAt, 7, now),
  };
}

export async function createShortLink(
  userId: string,
  input: {
    originalUrl: string;
    title?: string | null;
    category?: LinkCategory | null;
    expiresAt?: string | null;
  },
  originOverride?: string,
): Promise<LinkDto> {
  const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;

  for (let attempt = 1; attempt <= MAX_CODE_COLLISION_RETRIES; attempt++) {
    const shortCode = generateShortCode();
    try {
      const created = await prisma.shortLink.create({
        data: {
          userId,
          shortCode,
          originalUrl: input.originalUrl,
          title: input.title ?? null,
          category: (input.category as PrismaLinkCategory | null) ?? null,
          expiresAt,
        },
      });
      return toLinkDto(created, new Date(), originOverride);
    } catch (error) {
      if (isShortCodeUniqueCollision(error) && attempt < MAX_CODE_COLLISION_RETRIES) {
        continue;
      }
      throw error;
    }
  }

  throw new AppError(500, "Could not generate a unique short code. Please try again.");
}

export interface ListLinksParams {
  search: string;
  status: "all" | "active" | "expired";
  expiringSoon: boolean;
  neverOpened: boolean;
  category: "all" | LinkCategory;
  sortBy: "createdAt" | "visitCount" | "expiresAt";
  sortOrder: "asc" | "desc";
  page: number;
  limit: number;
}

export async function listUserLinks(
  userId: string,
  params: ListLinksParams,
  originOverride?: string,
): Promise<PaginatedLinksResponse> {
  const now = new Date();
  const inSevenDays = new Date(now.getTime() + SEVEN_DAYS_MS);

  const andConditions: Prisma.ShortLinkWhereInput[] = [{ userId }];

  if (params.search.length > 0) {
    andConditions.push({
      OR: [
        { originalUrl: { contains: params.search, mode: "insensitive" } },
        { shortCode: { contains: params.search, mode: "insensitive" } },
        { title: { contains: params.search, mode: "insensitive" } },
      ],
    });
  }

  if (params.status === "active") {
    andConditions.push({
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    });
  } else if (params.status === "expired") {
    andConditions.push({
      expiresAt: { lte: now },
    });
  }

  if (params.expiringSoon) {
    andConditions.push({
      expiresAt: { gt: now, lte: inSevenDays },
    });
  }

  if (params.neverOpened) {
    andConditions.push({ visitCount: 0 });
  }

  if (params.category !== "all") {
    andConditions.push({ category: params.category as PrismaLinkCategory });
  }

  const where: Prisma.ShortLinkWhereInput = { AND: andConditions };

  const orderBy: Prisma.ShortLinkOrderByWithRelationInput[] =
    params.sortBy === "expiresAt"
      ? [{ expiresAt: { sort: params.sortOrder, nulls: "last" } }, { createdAt: "desc" }]
      : [{ [params.sortBy]: params.sortOrder }, { createdAt: "desc" }];

  const skip = (params.page - 1) * params.limit;

  const [rows, totalItems] = await Promise.all([
    prisma.shortLink.findMany({
      where,
      orderBy,
      skip,
      take: params.limit,
    }),
    prisma.shortLink.count({ where }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / params.limit));

  return {
    data: rows.map((row) => toLinkDto(row, now, originOverride)),
    meta: {
      page: params.page,
      limit: params.limit,
      totalItems,
      totalPages,
    },
  };
}

export async function getUserLinkById(
  userId: string,
  linkId: string,
  originOverride?: string,
): Promise<LinkDto> {
  const link = await prisma.shortLink.findFirst({
    where: { id: linkId, userId },
  });

  if (!link) {
    throw new AppError(404, "Link not found.", "NOT_FOUND");
  }

  return toLinkDto(link, new Date(), originOverride);
}

export async function updateUserLink(
  userId: string,
  linkId: string,
  input: {
    originalUrl?: string;
    title?: string | null;
    category?: LinkCategory | null;
    expiresAt?: string | null;
  },
  originOverride?: string,
): Promise<LinkDto> {
  const data: Prisma.ShortLinkUpdateManyMutationInput = {};
  if (input.originalUrl !== undefined) data.originalUrl = input.originalUrl;
  if (input.title !== undefined) data.title = input.title;
  if (input.category !== undefined) {
    data.category = (input.category as PrismaLinkCategory | null) ?? null;
  }
  // Explicitly differentiate omitted (undefined) from clear (null)
  if (input.expiresAt !== undefined) {
    data.expiresAt = input.expiresAt === null ? null : new Date(input.expiresAt);
  }

  // Scope tenant ownership directly inside the UPDATE predicate (no TOCTOU check-then-act)
  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.shortLink.updateMany({
      where: { id: linkId, userId },
      data,
    });

    if (result.count === 0) {
      return null;
    }

    return tx.shortLink.findFirst({
      where: { id: linkId, userId },
    });
  });

  if (!updated) {
    throw new AppError(404, "Link not found.", "NOT_FOUND");
  }

  return toLinkDto(updated, new Date(), originOverride);
}

export async function deleteUserLink(userId: string, linkId: string): Promise<void> {
  const result = await prisma.shortLink.deleteMany({
    where: { id: linkId, userId },
  });

  if (result.count === 0) {
    throw new AppError(404, "Link not found.", "NOT_FOUND");
  }
}

export async function getUserOverview(userId: string): Promise<OverviewStats> {
  // Single MVCC-consistent SQL aggregation using database NOW() to avoid clock skew & snapshot drift
  const rows = await prisma.$queryRaw<
    Array<{
      total_urls: bigint;
      expired_urls: bigint;
      expiring_soon: bigint;
      total_visits: bigint;
      next_expiry: Date | null;
    }>
  >`
    SELECT
      COUNT(*)::bigint AS total_urls,
      COUNT(*) FILTER (WHERE expires_at IS NOT NULL AND expires_at <= NOW())::bigint AS expired_urls,
      COUNT(*) FILTER (
        WHERE expires_at IS NOT NULL
          AND expires_at > NOW()
          AND expires_at <= NOW() + INTERVAL '7 days'
      )::bigint AS expiring_soon,
      COALESCE(SUM(visit_count), 0)::bigint AS total_visits,
      MIN(expires_at) FILTER (WHERE expires_at IS NOT NULL AND expires_at > NOW()) AS next_expiry
    FROM short_links
    WHERE user_id = ${userId}::uuid
  `;

  const row = rows[0];
  const totalUrls = Number(row?.total_urls ?? 0n);
  const expiredUrls = Number(row?.expired_urls ?? 0n);
  const expiringWithin7Days = Number(row?.expiring_soon ?? 0n);
  const totalVisits = Number(row?.total_visits ?? 0n);
  const nextExpiry = row?.next_expiry ? new Date(row.next_expiry).toISOString() : null;

  return {
    totalUrls,
    activeUrls: Math.max(0, totalUrls - expiredUrls),
    expiredUrls,
    expiringWithin7Days,
    totalVisits,
    nextExpiry,
  };
}
