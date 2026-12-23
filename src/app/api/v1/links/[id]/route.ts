import { NextRequest } from "next/server";
import { createRequestId, handleApiError, jsonOk, parseJsonBody } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logger } from "@/lib/logger";
import { getCanonicalOrigin } from "@/lib/utils";
import { updateLinkSchemaForOrigin, uuidSchema } from "@/lib/validators";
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

    const origin = getCanonicalOrigin(request.nextUrl.origin);
    const link = await getUserLinkById(session.userId, validId, origin);
    return jsonOk(link, 200, requestId);
  } catch (error) {
    return handleApiError(error, "LinksGetById", requestId);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const session = await requireAuth();
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);

    const origin = getCanonicalOrigin(request.nextUrl.origin);
    const body = await parseJsonBody(request);
    const input = updateLinkSchemaForOrigin(origin).parse(body);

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

export async function DELETE(request: NextRequest, context: RouteContext) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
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
