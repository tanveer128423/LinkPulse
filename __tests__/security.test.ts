import { describe, expect, it } from "vitest";
import { assertSameOrigin } from "@/lib/csrf";
import { sanitizeMeta } from "@/lib/logger";
import { enforceRateLimit } from "@/lib/rate-limit";
import { registerSchema } from "@/lib/validators";

describe("logger sanitizeMeta", () => {
  it("redacts sensitive keys case-insensitively including passwordHash and nested objects", () => {
    const cleaned = sanitizeMeta({
      userId: "u-1",
      password: "secret",
      passwordHash: "$2b$10$hash",
      nested: {
        authorization: "Bearer xyz",
        apiKey: "gm-123",
        safeField: "ok",
      },
      items: [{ token: "t1", label: "keep" }],
    });

    expect(cleaned).toEqual({
      userId: "u-1",
      password: "[REDACTED]",
      passwordHash: "[REDACTED]",
      nested: {
        authorization: "[REDACTED]",
        apiKey: "[REDACTED]",
        safeField: "ok",
      },
      items: [{ token: "[REDACTED]", label: "keep" }],
    });
  });
});

describe("assertSameOrigin", () => {
  it("rejects cross-site Fetch Metadata", () => {
    const req = new Request("http://localhost:3000/api/v1/links", {
      method: "POST",
      headers: { "sec-fetch-site": "cross-site" },
    });
    expect(() => assertSameOrigin(req)).toThrow(/cross-site/i);
  });

  it("allows matching host origin", () => {
    const req = new Request("http://localhost:3000/api/v1/links", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
      },
    });
    expect(() => assertSameOrigin(req)).not.toThrow();
  });

  it("rejects mismatched external origin", () => {
    const req = new Request("http://localhost:3000/api/v1/links", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "https://evil.example.com",
      },
    });
    expect(() => assertSameOrigin(req)).toThrow(/not allowed/i);
  });
});

describe("bcrypt 72-byte password boundary", () => {
  it("accepts 72 ASCII bytes and rejects 73 ASCII bytes or multibyte overflow", () => {
    expect(
      registerSchema.parse({
        email: "user@example.com",
        password: "a".repeat(72),
      }).email,
    ).toBe("user@example.com");

    expect(() =>
      registerSchema.parse({
        email: "user@example.com",
        password: "a".repeat(73),
      }),
    ).toThrow();

    // 25 four-byte emojis = 25 chars (<=72 chars) but 100 UTF-8 bytes (>72 bytes)
    expect(() =>
      registerSchema.parse({
        email: "user@example.com",
        password: "😀".repeat(25),
      }),
    ).toThrow(/72 bytes/i);
  });
});

describe("rate limiter", () => {
  it("throws 429 once limit is exceeded within window", () => {
    const key = `test-limit-${crypto.randomUUID()}`;
    enforceRateLimit(key, 2, 10_000);
    enforceRateLimit(key, 2, 10_000);
    expect(() => enforceRateLimit(key, 2, 10_000)).toThrow(/too many requests/i);
  });
});
