import { AppError } from "./api-response";

/**
 * Defense-in-depth CSRF check for state-changing cookie-authenticated requests.
 * Supplements SameSite=Lax cookies by verifying Origin / Fetch Metadata when present.
 */
export function assertSameOrigin(request: Request): void {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") {
    throw new AppError(403, "Cross-site requests are not permitted.", "CSRF_REJECTED");
  }

  const originHeader = request.headers.get("origin");
  if (!originHeader) {
    // Non-browser clients (curl, server-to-server) omit Origin
    return;
  }

  let originUrl: URL;
  try {
    originUrl = new URL(originHeader);
  } catch {
    throw new AppError(403, "Invalid Origin header.", "CSRF_REJECTED");
  }

  const configuredBase = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const hostHeader = request.headers.get("x-forwarded-host") ?? request.headers.get("host");

  if (configuredBase) {
    try {
      const configuredOrigin = new URL(configuredBase);
      if (originUrl.origin === configuredOrigin.origin) {
        return;
      }
    } catch {
      // Fall through to host comparison below
    }
  }

  if (hostHeader && originUrl.host.toLowerCase() === hostHeader.toLowerCase()) {
    return;
  }

  throw new AppError(403, "Request origin is not allowed.", "CSRF_REJECTED");
}
