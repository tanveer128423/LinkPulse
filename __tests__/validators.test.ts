import { describe, expect, it } from "vitest";
import {
  createLinkSchema,
  isSafeHttpUrl,
  linkQuerySchema,
  updateLinkSchema,
} from "@/lib/validators";

describe("isSafeHttpUrl", () => {
  it("accepts valid http and https URLs and preserves query strings & hashes", () => {
    const res = isSafeHttpUrl("https://example.com/path?utm_source=x&a=1#section");
    expect(res.valid).toBe(true);
    expect(res.normalized).toBe("https://example.com/path?utm_source=x&a=1#section");
  });

  it("rejects dangerous URI schemes", () => {
    for (const bad of [
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "file:///etc/passwd",
      "ftp://example.com/file.zip",
    ]) {
      const res = isSafeHttpUrl(bad);
      expect(res.valid).toBe(false);
    }
  });

  it("rejects missing schemes, empty strings, and overly long URLs", () => {
    expect(isSafeHttpUrl("").valid).toBe(false);
    expect(isSafeHttpUrl("example.com/no-scheme").valid).toBe(false);
    expect(isSafeHttpUrl(`https://example.com/${"a".repeat(2050)}`).valid).toBe(false);
  });

  it("rejects self-redirect loops pointing back to /r/*", () => {
    const res = isSafeHttpUrl("http://localhost:3000/r/abc1234");
    expect(res.valid).toBe(false);
    expect(res.reason).toMatch(/already points/i);
  });
});

describe("createLinkSchema", () => {
  it("accepts minimal valid payload with optional fields omitted", () => {
    const parsed = createLinkSchema.parse({ originalUrl: "https://example.com/docs" });
    expect(parsed.originalUrl).toBe("https://example.com/docs");
    expect(parsed.title).toBeNull();
  });

  it("rejects expiration timestamps in the past", () => {
    const past = new Date(Date.now() - 60_000).toISOString();
    expect(() =>
      createLinkSchema.parse({
        originalUrl: "https://example.com",
        expiresAt: past,
      }),
    ).toThrow(/future/i);
  });

  it("accepts valid future expiration timestamp", () => {
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const parsed = createLinkSchema.parse({
      originalUrl: "https://example.com",
      expiresAt: future,
      category: "CAMPAIGN",
    });
    expect(parsed.expiresAt).toBe(future);
    expect(parsed.category).toBe("CAMPAIGN");
  });
});

describe("updateLinkSchema", () => {
  it("allows clearing expiration explicitly with null", () => {
    const parsed = updateLinkSchema.parse({ expiresAt: null });
    expect(parsed.expiresAt).toBeNull();
  });

  it("rejects an empty update payload", () => {
    expect(() => updateLinkSchema.parse({})).toThrow(/at least one field/i);
  });
});

describe("linkQuerySchema", () => {
  it("applies safe defaults and clamps invalid limits", () => {
    const defaults = linkQuerySchema.parse({});
    expect(defaults.page).toBe(1);
    expect(defaults.limit).toBe(10);
    expect(defaults.status).toBe("all");
    expect(defaults.sortBy).toBe("createdAt");

    expect(() => linkQuerySchema.parse({ limit: 500 })).toThrow();
    expect(() => linkQuerySchema.parse({ sortBy: "passwordHash" })).toThrow();
  });
});
