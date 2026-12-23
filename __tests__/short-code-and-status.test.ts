import { describe, expect, it } from "vitest";
import { computeLinkStatus, isExpiringWithinDays } from "@/lib/formatters";
import {
  generateShortCode,
  isValidShortCodeFormat,
  RESERVED_CODES,
  SHORT_CODE_LENGTH,
} from "@/lib/short-code";

describe("short-code generator", () => {
  it("generates Base62 codes of the expected length", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const code = generateShortCode();
      expect(code).toHaveLength(SHORT_CODE_LENGTH);
      expect(isValidShortCodeFormat(code)).toBe(true);
      expect(RESERVED_CODES.has(code.toLowerCase())).toBe(false);
      seen.add(code);
    }
    expect(seen.size).toBe(100);
  });

  it("rejects invalid characters in short codes", () => {
    expect(isValidShortCodeFormat("abc/def")).toBe(false);
    expect(isValidShortCodeFormat("../etc")).toBe(false);
    expect(isValidShortCodeFormat("ab")).toBe(false);
    expect(isValidShortCodeFormat("aB3x9K2")).toBe(true);
  });
});

describe("derived status helpers", () => {
  const fixedNow = new Date("2026-12-23T12:00:00.000Z");

  it("treats null expiresAt as ACTIVE and not expiring soon", () => {
    expect(computeLinkStatus(null, fixedNow)).toBe("ACTIVE");
    expect(isExpiringWithinDays(null, 7, fixedNow)).toBe(false);
  });

  it("marks links at or past expiresAt as EXPIRED", () => {
    expect(computeLinkStatus("2026-12-23T12:00:00.000Z", fixedNow)).toBe("EXPIRED");
    expect(computeLinkStatus("2026-12-20T00:00:00.000Z", fixedNow)).toBe("EXPIRED");
    expect(isExpiringWithinDays("2026-12-20T00:00:00.000Z", 7, fixedNow)).toBe(false);
  });

  it("flags active links expiring within 7 days accurately", () => {
    expect(computeLinkStatus("2026-12-26T12:00:00.000Z", fixedNow)).toBe("ACTIVE");
    expect(isExpiringWithinDays("2026-12-26T12:00:00.000Z", 7, fixedNow)).toBe(true);
    expect(isExpiringWithinDays("2027-01-10T12:00:00.000Z", 7, fixedNow)).toBe(false);
  });
});
