import { customAlphabet } from "nanoid";

const BASE62_ALPHABET =
  "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

export const SHORT_CODE_LENGTH = 7;

export const RESERVED_CODES = new Set([
  "api",
  "auth",
  "login",
  "register",
  "logout",
  "dashboard",
  "admin",
  "health",
  "docs",
  "api-docs",
  "static",
  "assets",
  "favicon",
  "robots",
  "r",
]);

const nanoidBase62 = customAlphabet(BASE62_ALPHABET, SHORT_CODE_LENGTH);

export function generateShortCode(): string {
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = nanoidBase62();
    if (!RESERVED_CODES.has(candidate.toLowerCase())) {
      return candidate;
    }
  }
  throw new Error("Unable to generate a non-reserved short code.");
}

export function isValidShortCodeFormat(code: string): boolean {
  return /^[0-9A-Za-z]{4,16}$/.test(code);
}
