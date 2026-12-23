import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getAppBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  return "http://localhost:3000";
}

/**
 * Resolves the canonical origin for constructing shareable short URLs and
 * validating self-redirect loops. Fails closed in production if NEXT_PUBLIC_APP_URL
 * is missing instead of blindly trusting spoofable Host / X-Forwarded-Host headers.
 */
export function getCanonicalOrigin(fallbackOrigin?: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  if (process.env.NODE_ENV !== "production" && fallbackOrigin) {
    return fallbackOrigin.replace(/\/+$/, "");
  }
  return getAppBaseUrl();
}

export function buildShortUrl(shortCode: string, originOverride?: string): string {
  const base = (originOverride ?? getAppBaseUrl()).replace(/\/+$/, "");
  return `${base}/r/${shortCode}`;
}
