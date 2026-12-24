import { NextRequest } from "next/server";
import { AppError, createRequestId, handleApiError, jsonOk } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { enforceRateLimit } from "@/lib/rate-limit";
import { generateGroqBrief, getUserInsights } from "@/services/insights.service";

export async function POST(request: NextRequest) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const session = await requireAuth();
    enforceRateLimit(`insights:brief:${session.userId}`, 10, 60_000);

    const report = await getUserInsights(session.userId);
    if (!report.canGenerateBrief) {
      throw new AppError(
        503,
        "AI summary is unavailable right now. Your analytics are still available.",
        "BRIEF_UNAVAILABLE",
      );
    }

    const text = await generateGroqBrief(report);
    return jsonOk(
      {
        text,
        generatedAt: new Date().toISOString(),
      },
      200,
      requestId,
    );
  } catch (error) {
    if (error instanceof AppError) {
      return handleApiError(error, "InsightsBrief", requestId);
    }
    return handleApiError(
      new AppError(
        503,
        "AI summary unavailable right now. Your analytics are still available.",
        "BRIEF_UNAVAILABLE",
      ),
      "InsightsBrief",
      requestId,
    );
  }
}
