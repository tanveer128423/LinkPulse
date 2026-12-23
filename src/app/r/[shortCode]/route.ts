import { NextRequest, NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { resolveShortLink } from "@/services/redirect.service";

interface RouteContext {
  params: Promise<{ shortCode: string }>;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderStatusPage(options: {
  status: number;
  badge: string;
  title: string;
  description: string;
}): NextResponse {
  const safeBadge = escapeHtml(options.badge);
  const safeTitle = escapeHtml(options.title);
  const safeDescription = escapeHtml(options.description);

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${safeTitle} · LinkPulse</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        background: #fafafa;
        color: #171717;
        padding: 24px;
      }
      .card {
        max-width: 440px;
        width: 100%;
        background: #ffffff;
        border: 1px solid rgba(23, 23, 23, 0.08);
        border-radius: 16px;
        padding: 36px 32px;
        text-align: center;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.05);
      }
      .badge {
        display: inline-block;
        padding: 4px 12px;
        border-radius: 9999px;
        font-size: 12px;
        font-weight: 600;
        letter-spacing: 0.04em;
        margin-bottom: 16px;
        background: ${options.status === 410 ? "#fef2f2" : "#f1f5f9"};
        color: ${options.status === 410 ? "#b91c1c" : "#475569"};
        border: 1px solid ${options.status === 410 ? "#fecaca" : "#e2e8f0"};
      }
      h1 {
        margin: 0 0 10px;
        font-size: 22px;
        letter-spacing: -0.02em;
      }
      p {
        margin: 0 0 24px;
        font-size: 14px;
        line-height: 1.6;
        color: #64748b;
      }
      a {
        display: inline-block;
        padding: 10px 18px;
        border-radius: 10px;
        background: #171717;
        color: #ffffff;
        font-size: 14px;
        font-weight: 500;
        text-decoration: none;
      }
      a:hover {
        background: #2a2a2a;
      }
    </style>
  </head>
  <body>
    <main class="card">
      <div class="badge">${safeBadge}</div>
      <h1>${safeTitle}</h1>
      <p>${safeDescription}</p>
      <a href="/dashboard">Go to LinkPulse</a>
    </main>
  </body>
</html>`;

  return new NextResponse(html, {
    status: options.status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

async function handleRedirect(
  request: NextRequest,
  context: RouteContext,
  trackVisit: boolean,
): Promise<NextResponse> {
  const { shortCode } = await context.params;

  try {
    const result = await resolveShortLink(shortCode, {
      trackVisit,
      referrerHeader: request.headers.get("referer"),
    });

    if (result.kind === "not_found") {
      if (!trackVisit) {
        return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
      }
      return renderStatusPage({
        status: 404,
        badge: "404 NOT FOUND",
        title: "Link not found",
        description:
          "This shortened URL doesn't exist or may have been removed by its owner.",
      });
    }

    if (result.kind === "expired") {
      if (!trackVisit) {
        return new NextResponse(null, { status: 410, headers: { "Cache-Control": "no-store" } });
      }
      return renderStatusPage({
        status: 410,
        badge: "410 EXPIRED",
        title: "This link has expired",
        description:
          "The owner set an expiration date for this link and it is no longer active.",
      });
    }

    // Use 302 (never 301) so browsers don't cache permanently and bypass click tracking, edits, or expiration.
    return new NextResponse(null, {
      status: 302,
      headers: {
        Location: result.originalUrl,
        "Cache-Control": "no-store, no-cache, must-revalidate",
        Pragma: "no-cache",
      },
    });
  } catch (error) {
    logger.error("RedirectHandler", "Failed to resolve short link", { shortCode, error });
    return renderStatusPage({
      status: 500,
      badge: "500 ERROR",
      title: "Unable to redirect right now",
      description: "Something went wrong while resolving this link. Please try again in a moment.",
    });
  }
}

export async function GET(request: NextRequest, context: RouteContext) {
  return handleRedirect(request, context, true);
}

// HEAD requests (link crawlers, uptime checks) never increment click counts
export async function HEAD(request: NextRequest, context: RouteContext) {
  return handleRedirect(request, context, false);
}
