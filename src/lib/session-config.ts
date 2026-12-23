export const SESSION_COOKIE_NAME = "lp_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24; // 24 hours (reduced from 7d for tighter security)

export function getSessionSecretBytes(): Uint8Array {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret && secret.length >= 32) {
    return new TextEncoder().encode(secret);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "AUTH_SECRET environment variable must be set (minimum 32 characters) in production.",
    );
  }
  // Local non-production fallback only
  return new TextEncoder().encode("dev-only-insecure-secret-do-not-use-in-production-32chars");
}

export function shouldUseSecureCookie(): boolean {
  if (process.env.ALLOW_INSECURE_COOKIE === "true") {
    return false;
  }
  return process.env.NODE_ENV === "production";
}
