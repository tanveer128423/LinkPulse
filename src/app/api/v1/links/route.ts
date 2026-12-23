import { NextRequest } from "next/server";
import { createRequestId, handleApiError, jsonOk } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { logger } from "@/lib/logger";
import { enforceRateLimit } from "@/lib/rate-limit";
import { createLinkSchema, linkQuerySchema } from "@/lib/validators";
import { createShortLink, listUserLinks } from "@/services/links.service";

export async function GET(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const session = await requireAuth();
    const sp = request.nextUrl.searchParams;

    const query = linkQuerySchema.parse({
      search: sp.get("search") ?? undefined,
      status: sp.get("status") ?? undefined,
      expiringSoon: sp.get("expiringSoon") ?? undefined,
      neverOpened: sp.get("neverOpened") ?? undefined,
      category: sp.get("category") ?? undefined,
      sortBy: sp.get("sortBy") ?? undefined,
      sortOrder: sp.get("sortOrder") ?? undefined,
      page: sp.get("page") ?? undefined,
      limit: sp.get("limit") ?? undefined,
    });

    const origin = process.env.NEXT_PUBLIC_APP_URL?.trim() || request.nextUrl.origin;
    const result = await listUserLinks(session.userId, query, origin);
    return jsonOk(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "LinksList", requestId);
  }
}

export async function POST(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const session = await requireAuth();
    enforceRateLimit(`links:create:${session.userId}`, 30, 60_000);

    const body = await request.json();
    const input = createLinkSchema.parse(body);

    const origin = process.env.NEXT_PUBLIC_APP_URL?.trim() || request.nextUrl.origin;
    const created = await createShortLink(session.userId, input, origin);

    logger.info(
      "LinksCreate",
      "Short link created",
      { userId: session.userId, linkId: created.id, shortCode: created.shortCode },
      requestId,
    );
    return jsonOk(created, 201, requestId);
  } catch (error) {
    return handleApiError(error, "LinksCreate", requestId);
  }
}
