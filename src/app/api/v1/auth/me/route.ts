import { createRequestId, handleApiError, jsonOk } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { getUserProfile } from "@/services/auth.service";

export async function GET() {
  const requestId = createRequestId();
  try {
    const session = await requireAuth();
    const user = await getUserProfile(session.userId);
    return jsonOk({ user }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "AuthMe", requestId);
  }
}
