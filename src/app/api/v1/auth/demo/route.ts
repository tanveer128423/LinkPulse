import { AppError, createRequestId, handleApiError, jsonOk } from "@/lib/api-response";
import {
  attachSessionCookie,
  getSessionFromCookies,
  hashPassword,
  signSessionToken,
} from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";
import { populateDemoExamples } from "@/services/demo.service";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    if (process.env.NEXT_PUBLIC_DEMO_MODE === "false") {
      throw new AppError(404, "Demo mode is disabled.", "DEMO_DISABLED");
    }

    assertSameOrigin(request);

    if (await getSessionFromCookies()) {
      throw new AppError(409, "Sign out before opening a new demo workspace.", "ALREADY_SIGNED_IN");
    }

    enforceRateLimit(`auth:demo:${getClientIp(request)}`, 5, 60_000);

    const user = await prisma.user.create({
      data: {
        email: `${crypto.randomUUID()}@demo.invalid`,
        name: "Demo workspace",
        passwordHash: await hashPassword(crypto.randomUUID()),
      },
      select: {
        id: true,
        email: true,
        name: true,
      },
    });

    await populateDemoExamples(prisma, user.id);

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    const response = jsonOk({ ok: true }, 201, requestId);
    attachSessionCookie(response, token);
    logger.info("AuthDemo", "Created private demo workspace", { userId: user.id }, requestId);
    return response;
  } catch (error) {
    return handleApiError(error, "AuthDemo", requestId);
  }
}
