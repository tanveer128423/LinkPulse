import { NextRequest } from "next/server";
import { createRequestId, handleApiError, jsonOk } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { logger } from "@/lib/logger";
import { updateLinkSchema, uuidSchema } from "@/lib/validators";
import {
  deleteUserLink,
  getUserLinkById,
  updateUserLink,
} from "@/services/links.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const requestId = createRequestId();
  try {
    const session = await requireAuth();
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);

    const origin = process.env.NEXT_PUBLIC_APP_URL?.trim() || request.nextUrl.origin;
    const link = await getUserLinkById(session.userId, validId, origin);
    return jsonOk(link, 200, requestId);
  } catch (error) {
    return handleApiError(error, "LinksGetById", requestId);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const requestId = createRequestId();
  try {
    const session = await requireAuth();
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);

    const body = await request.json();
    const input = updateLinkSchema.parse(body);

    const origin = process.env.NEXT_PUBLIC_APP_URL?.trim() || request.nextUrl.origin;
    const updated = await updateUserLink(session.userId, validId, input, origin);

    logger.info(
      "LinksUpdate",
      "Short link updated",
      { userId: session.userId, linkId: validId },
      requestId,
    );
    return jsonOk(updated, 200, requestId);
  } catch (error) {
    return handleApiError(error, "LinksUpdate", requestId);
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const requestId = createRequestId();
  try {
    const session = await requireAuth();
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);

    await deleteUserLink(session.userId, validId);
    logger.info(
      "LinksDelete",
      "Short link deleted",
      { userId: session.userId, linkId: validId },
      requestId,
    );
    return jsonOk({ ok: true, id: validId }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "LinksDelete", requestId);
  }
}
