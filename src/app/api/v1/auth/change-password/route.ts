import { NextRequest } from "next/server";
import { createRequestId, handleApiError, jsonOk, parseJsonBody } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logger } from "@/lib/logger";
import { enforceRateLimit } from "@/lib/rate-limit";
import { changePasswordSchema } from "@/lib/validators";
import { changeUserPassword } from "@/services/auth.service";

export async function POST(request: NextRequest) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const session = await requireAuth();
    enforceRateLimit(`auth:password:${session.userId}`, 6, 60_000);

    const body = await parseJsonBody(request);
    const input = changePasswordSchema.parse(body);

    await changeUserPassword(session.userId, input);
    logger.info("AuthChangePassword", "User password changed", { userId: session.userId }, requestId);
    return jsonOk({ ok: true }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "AuthChangePassword", requestId);
  }
}
