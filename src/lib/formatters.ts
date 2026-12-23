import type { LinkCategory, LinkStatus } from "@/types";

export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function computeLinkStatus(
  expiresAt: Date | string | null,
  now: Date = new Date(),
): LinkStatus {
  if (!expiresAt) return "ACTIVE";
  const expiry = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
  return expiry.getTime() <= now.getTime() ? "EXPIRED" : "ACTIVE";
}

export function isExpiringWithinDays(
  expiresAt: Date | string | null,
  days = 7,
  now: Date = new Date(),
): boolean {
  if (!expiresAt) return false;
  const expiry = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
  const diff = expiry.getTime() - now.getTime();
  return diff > 0 && diff <= days * 24 * 60 * 60 * 1000;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

export function formatShortDate(iso: string | Date): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(iso: string | Date): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatRelativeCountdown(expiresAt: string): string {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return "Expired";

  const minutes = Math.floor(diffMs / 60_000);
  const hours = Math.floor(diffMs / 3_600_000);
  const days = Math.floor(diffMs / 86_400_000);

  if (days >= 1) return `In ${days}d`;
  if (hours >= 1) return `In ${hours}h`;
  return `In ${Math.max(1, minutes)}m`;
}

export function truncateUrl(url: string, maxLength = 46): string {
  const cleaned = url.replace(/^https?:\/\//, "");
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 1)}…`;
}

export function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function localDateTimeInputToIso(value: string): string | null {
  if (!value.trim()) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export const CATEGORY_LABELS: Record<LinkCategory, string> = {
  CAMPAIGN: "Campaign",
  DOCUMENTATION: "Docs",
  SOCIAL: "Social",
  MARKETING: "Marketing",
  OTHER: "Other",
};
