import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { logger } from "./logger";

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export interface ApiErrorBody {
  error: string;
  details?: string[];
  code?: string;
  requestId: string;
  timestamp: string;
}

export function createRequestId(): string {
  return `req_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
}

export async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new AppError(400, "Invalid JSON request body.", "INVALID_JSON");
    }
    throw error;
  }
}

export function jsonOk<T>(data: T, status = 200, requestId?: string) {
  const res = NextResponse.json(data, { status });
  if (requestId) res.headers.set("X-Request-Id", requestId);
  return res;
}

export function handleApiError(
  error: unknown,
  context: string,
  requestId: string,
): NextResponse<ApiErrorBody> {
  const timestamp = new Date().toISOString();

  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: error.message,
        ...(error.code ? { code: error.code } : {}),
        requestId,
        timestamp,
      },
      { status: error.statusCode, headers: { "X-Request-Id": requestId } },
    );
  }

  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => {
      const path = issue.path.join(".");
      return path ? `${path}: ${issue.message}` : issue.message;
    });
    return NextResponse.json(
      {
        error: details[0] ?? "Validation failed",
        details,
        code: "VALIDATION_ERROR",
        requestId,
        timestamp,
      },
      { status: 400, headers: { "X-Request-Id": requestId } },
    );
  }

  // Map known Prisma request errors cleanly
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code: unknown }).code === "string"
  ) {
    const code = (error as { code: string }).code;
    if (code === "P2002") {
      return NextResponse.json(
        {
          error: "A record with that unique value already exists.",
          code: "CONFLICT",
          requestId,
          timestamp,
        },
        { status: 409, headers: { "X-Request-Id": requestId } },
      );
    }
    if (code === "P2025") {
      return NextResponse.json(
        { error: "Requested resource was not found.", code: "NOT_FOUND", requestId, timestamp },
        { status: 404, headers: { "X-Request-Id": requestId } },
      );
    }
    if (code === "P2003") {
      return NextResponse.json(
        {
          error: "Referenced account or resource no longer exists.",
          code: "UNAUTHORIZED",
          requestId,
          timestamp,
        },
        { status: 401, headers: { "X-Request-Id": requestId } },
      );
    }
  }

  logger.error(context, "Unhandled API error", { error }, requestId);

  return NextResponse.json(
    {
      error: "An unexpected server error occurred.",
      code: "INTERNAL_ERROR",
      requestId,
      timestamp,
    },
    { status: 500, headers: { "X-Request-Id": requestId } },
  );
}
