import { createRequestId, handleApiError, jsonOk } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { getUserInsights } from "@/services/insights.service";

export async function GET() {
  const requestId = createRequestId();
  try {
    const session = await requireAuth();
    const insights = await getUserInsights(session.userId);
    return jsonOk(insights, 200, requestId);
  } catch (error) {
    return handleApiError(error, "InsightsGet", requestId);
  }
}
