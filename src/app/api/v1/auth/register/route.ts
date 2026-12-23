import { NextRequest } from "next/server";
import { createRequestId, handleApiError, jsonOk } from "@/lib/api-response";
import { attachSessionCookie } from "@/lib/auth";
import { logger } from "@/lib/logger";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";
import { registerSchema } from "@/lib/validators";
import { registerUser } from "@/services/auth.service";

export async function POST(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const ip = getClientIp(request);
    enforceRateLimit(`auth:register:${ip}`, 10, 60_000);

    const body = await request.json();
    const input = registerSchema.parse(body);

    const { user, token } = await registerUser(input);
    const res = jsonOk({ user }, 201, requestId);
    attachSessionCookie(res, token);

    logger.info("AuthRegister", "User registered", { userId: user.id }, requestId);
    return res;
  } catch (error) {
    return handleApiError(error, "AuthRegister", requestId);
  }
}
