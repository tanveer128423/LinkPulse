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
export const MAX_BCRYPT_PASSWORD_BYTES = 72;

export function isSafeHttpUrl(
  raw: string,
  appOriginOverride?: string,
): { valid: boolean; normalized?: string; reason?: string } {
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
    const appOrigin = new URL(appOriginOverride ?? getAppBaseUrl());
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
    // Ignore malformed origin override during validation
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
    .max(72, "Password must be 72 characters or fewer.")
    .refine(
      (val) => new TextEncoder().encode(val).byteLength <= MAX_BCRYPT_PASSWORD_BYTES,
      { message: `Password must not exceed ${MAX_BCRYPT_PASSWORD_BYTES} bytes.` },
    ),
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

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .max(100, "Name must be 100 characters or fewer.")
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required.").max(128),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters.")
      .max(72, "New password must be 72 characters or fewer.")
      .refine(
        (val) => new TextEncoder().encode(val).byteLength <= MAX_BCRYPT_PASSWORD_BYTES,
        { message: `New password must not exceed ${MAX_BCRYPT_PASSWORD_BYTES} bytes.` },
      ),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "New password must be different from your current password.",
    path: ["newPassword"],
  });

export const deleteAccountSchema = z.object({
  confirmation: z.literal("DELETE", {
    errorMap: () => ({ message: 'Type "DELETE" to confirm account removal.' }),
  }),
  password: z.string().max(128).optional().default(""),
});

function buildSafeUrlSchema(appOriginOverride?: string) {
  return z
    .string()
    .trim()
    .superRefine((val, ctx) => {
      const result = isSafeHttpUrl(val, appOriginOverride);
      if (!result.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: result.reason ?? "Invalid destination URL.",
        });
      }
    })
    .transform((val) => {
      const result = isSafeHttpUrl(val, appOriginOverride);
      return result.normalized ?? val;
    });
}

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

export function createLinkSchemaForOrigin(appOriginOverride?: string) {
  return z.object({
    originalUrl: buildSafeUrlSchema(appOriginOverride),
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
}

// On PATCH, expiresAt can be omitted (unchanged), null (clear -> permanent), or a future ISO timestamp.
export function updateLinkSchemaForOrigin(appOriginOverride?: string) {
  return z
    .object({
      originalUrl: buildSafeUrlSchema(appOriginOverride).optional(),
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
}

export const createLinkSchema = createLinkSchemaForOrigin();
export const updateLinkSchema = updateLinkSchemaForOrigin();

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
