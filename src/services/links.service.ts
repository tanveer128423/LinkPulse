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
      const isUniqueCollision =
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code: unknown }).code === "P2002";

      if (isUniqueCollision && attempt < MAX_CODE_COLLISION_RETRIES) {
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
  const existing = await prisma.shortLink.findFirst({
    where: { id: linkId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, "Link not found.", "NOT_FOUND");
  }

  const data: Prisma.ShortLinkUpdateInput = {};
  if (input.originalUrl !== undefined) data.originalUrl = input.originalUrl;
  if (input.title !== undefined) data.title = input.title;
  if (input.category !== undefined) {
    data.category = (input.category as PrismaLinkCategory | null) ?? null;
  }
  // Explicitly differentiate omitted (undefined) from clear (null)
  if (input.expiresAt !== undefined) {
    data.expiresAt = input.expiresAt === null ? null : new Date(input.expiresAt);
  }

  const updated = await prisma.shortLink.update({
    where: { id: linkId },
    data,
  });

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
  const now = new Date();
  const inSevenDays = new Date(now.getTime() + SEVEN_DAYS_MS);

  const [totalUrls, expiredUrls, expiringWithin7Days, visitAgg] = await Promise.all([
    prisma.shortLink.count({ where: { userId } }),
    prisma.shortLink.count({ where: { userId, expiresAt: { lte: now } } }),
    prisma.shortLink.count({
      where: { userId, expiresAt: { gt: now, lte: inSevenDays } },
    }),
    prisma.shortLink.aggregate({
      where: { userId },
      _sum: { visitCount: true },
    }),
  ]);

  return {
    totalUrls,
    activeUrls: Math.max(0, totalUrls - expiredUrls),
    expiredUrls,
    expiringWithin7Days,
    totalVisits: visitAgg._sum.visitCount ?? 0,
  };
}
