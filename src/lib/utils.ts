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

export function buildShortUrl(shortCode: string, originOverride?: string): string {
  const base = (originOverride ?? getAppBaseUrl()).replace(/\/+$/, "");
  return `${base}/r/${shortCode}`;
}
