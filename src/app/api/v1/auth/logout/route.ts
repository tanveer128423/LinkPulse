import { NextRequest } from "next/server";
import { createRequestId, handleApiError, jsonOk } from "@/lib/api-response";
import { clearSessionCookie } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";

export async function POST(request: NextRequest) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const res = jsonOk({ ok: true }, 200, requestId);
    clearSessionCookie(res);
    return res;
  } catch (error) {
    return handleApiError(error, "AuthLogout", requestId);
  }
}
