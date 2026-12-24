import { NextRequest } from "next/server";
import { createRequestId, handleApiError, jsonOk, parseJsonBody } from "@/lib/api-response";
import { attachSessionCookie, clearSessionCookie, requireAuth } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logger } from "@/lib/logger";
import { enforceRateLimit } from "@/lib/rate-limit";
import { deleteAccountSchema, updateProfileSchema } from "@/lib/validators";
import {
  deleteUserAccount,
  getUserProfile,
  updateUserProfile,
} from "@/services/auth.service";

export async function GET() {
  const requestId = createRequestId();
  try {
    const session = await requireAuth();
    const user = await getUserProfile(session.userId);
    return jsonOk({ user }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "AuthMeGet", requestId);
  }
}

export async function PATCH(request: NextRequest) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const session = await requireAuth();
    enforceRateLimit(`auth:profile:${session.userId}`, 20, 60_000);

    const body = await parseJsonBody(request);
    const input = updateProfileSchema.parse(body);

    const { user, token } = await updateUserProfile(session.userId, input);
    const res = jsonOk({ user }, 200, requestId);
    attachSessionCookie(res, token);

    logger.info("AuthMePatch", "User profile updated", { userId: user.id }, requestId);
    return res;
  } catch (error) {
    return handleApiError(error, "AuthMePatch", requestId);
  }
}

export async function DELETE(request: NextRequest) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const session = await requireAuth();
    enforceRateLimit(`auth:delete:${session.userId}`, 5, 60_000);

    const body = await parseJsonBody(request);
    const input = deleteAccountSchema.parse(body);

    await deleteUserAccount(session.userId, { password: input.password });
    const res = jsonOk({ ok: true }, 200, requestId);
    clearSessionCookie(res);

    logger.info("AuthMeDelete", "User account deleted", { userId: session.userId }, requestId);
    return res;
  } catch (error) {
    return handleApiError(error, "AuthMeDelete", requestId);
  }
}
