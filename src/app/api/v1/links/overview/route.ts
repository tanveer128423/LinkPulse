import { createRequestId, handleApiError, jsonOk } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { getUserOverview } from "@/services/links.service";

export async function GET() {
  const requestId = createRequestId();
  try {
    const session = await requireAuth();
    const overview = await getUserOverview(session.userId);
    return jsonOk(overview, 200, requestId);
  } catch (error) {
    return handleApiError(error, "LinksOverview", requestId);
  }
}
