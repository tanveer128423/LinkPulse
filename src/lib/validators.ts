import { z } from "zod";
import { getAppBaseUrl } from "./utils";

export const LINK_CATEGORIES = [
  "CAMPAIGN",
  "DOCUMENTATION",
  "SOCIAL",
  "MARKETING",
  "OTHER",
] as const;

export const MAX_URL_LENGTH = 2048;

export function isSafeHttpUrl(raw: string): { valid: boolean; normalized?: string; reason?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, reason: "Destination URL is required." };
  }
  if (trimmed.length > MAX_URL_LENGTH) {
    return { valid: false, reason: `URL must be ${MAX_URL_LENGTH} characters or fewer.` };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: "Enter a valid URL starting with http:// or https://." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { valid: false, reason: "Only http:// and https:// URLs are allowed." };
  }

  if (!parsed.hostname || parsed.hostname.length < 1) {
    return { valid: false, reason: "URL must include a valid domain name." };
  }

  // Prevent infinite self-redirect loops pointing back to this platform's /r/* routes
  try {
    const appOrigin = new URL(getAppBaseUrl());
    if (
      parsed.hostname.toLowerCase() === appOrigin.hostname.toLowerCase() &&
      parsed.pathname.startsWith("/r/")
    ) {
      return {
        valid: false,
        reason: "Cannot shorten a link that already points to this shortener.",
      };
    }
  } catch {
    // Ignore malformed NEXT_PUBLIC_APP_URL env during validation
  }

  return { valid: true, normalized: parsed.toString() };
}

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address.")
  .max(254, "Email must be 254 characters or fewer.");

export const registerSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be 128 characters or fewer."),
  name: z
    .string()
    .trim()
    .max(100, "Name must be 100 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required.").max(128),
});

const safeUrlSchema = z
  .string()
  .trim()
  .superRefine((val, ctx) => {
    const result = isSafeHttpUrl(val);
    if (!result.valid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: result.reason ?? "Invalid destination URL.",
      });
    }
  })
  .transform((val) => {
    const result = isSafeHttpUrl(val);
    return result.normalized ?? val;
  });

const optionalFutureIsoDate = z
  .union([z.string().datetime({ offset: true }), z.string().datetime(), z.null()])
  .optional()
  .refine(
    (val) => {
      if (val === undefined || val === null) return true;
      return new Date(val).getTime() > Date.now();
    },
    { message: "Expiration date must be in the future." },
  );

export const createLinkSchema = z.object({
  originalUrl: safeUrlSchema,
  title: z
    .string()
    .trim()
    .max(120, "Title must be 120 characters or fewer.")
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  category: z.enum(LINK_CATEGORIES).nullable().optional(),
  expiresAt: optionalFutureIsoDate,
});

// On PATCH, expiresAt can be omitted (unchanged), null (clear -> permanent), or a future ISO timestamp.
export const updateLinkSchema = z
  .object({
    originalUrl: safeUrlSchema.optional(),
    title: z
      .string()
      .trim()
      .max(120, "Title must be 120 characters or fewer.")
      .nullable()
      .optional()
      .transform((v) => {
        if (v === undefined) return undefined;
        return v && v.length > 0 ? v : null;
      }),
    category: z.enum(LINK_CATEGORIES).nullable().optional(),
    expiresAt: optionalFutureIsoDate,
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: "Provide at least one field to update.",
  });

export const linkQuerySchema = z.object({
  search: z.string().trim().max(200).optional().default(""),
  status: z.enum(["all", "active", "expired"]).optional().default("all"),
  expiringSoon: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  neverOpened: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  category: z
    .enum(["all", ...LINK_CATEGORIES])
    .optional()
    .default("all"),
  sortBy: z
    .enum(["createdAt", "visitCount", "expiresAt"])
    .optional()
    .default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export const uuidSchema = z.string().uuid("Invalid link ID format.");
