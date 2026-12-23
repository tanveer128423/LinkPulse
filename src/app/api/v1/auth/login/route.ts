import { NextRequest } from "next/server";
import { createRequestId, handleApiError, jsonOk, parseJsonBody } from "@/lib/api-response";
import { attachSessionCookie } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logger } from "@/lib/logger";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validators";
import { loginUser } from "@/services/auth.service";

export async function POST(request: NextRequest) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ip = getClientIp(request);
    enforceRateLimit(`auth:login:${ip}`, 12, 60_000);

    const body = await parseJsonBody(request);
    const input = loginSchema.parse(body);

    const { user, token } = await loginUser(input);
    const res = jsonOk({ user }, 200, requestId);
    attachSessionCookie(res, token);

    logger.info("AuthLogin", "User signed in", { userId: user.id }, requestId);
    return res;
  } catch (error) {
    return handleApiError(error, "AuthLogin", requestId);
  }
}
