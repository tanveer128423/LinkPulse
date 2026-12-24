type LogLevel = "info" | "warn" | "error";

interface LogPayload {
  context: string;
  message: string;
  requestId?: string;
  meta?: Record<string, unknown>;
}

// All keys MUST be lowercase because lookups use key.toLowerCase()
const SENSITIVE_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "cookie",
  "set-cookie",
  "authorization",
  "secret",
  "apikey",
  "api_key",
  "groqkey",
  "groq_api_key",
  "geminikey",
  "auth_secret",
]);

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[MAX_DEPTH]";
  if (value instanceof Error) {
    return { name: value.name, message: value.message };
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1));
  }
  if (value && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) {
        clean[k] = "[REDACTED]";
      } else {
        clean[k] = sanitizeValue(v, depth + 1);
      }
    }
    return clean;
  }
  return value;
}

export function sanitizeMeta(
  meta?: Record<string, unknown>,
): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  return sanitizeValue(meta, 0) as Record<string, unknown>;
}

function writeLog(level: LogLevel, payload: LogPayload) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    context: payload.context,
    message: payload.message,
    ...(payload.requestId ? { requestId: payload.requestId } : {}),
    ...(payload.meta ? { meta: sanitizeMeta(payload.meta) } : {}),
  };

  const serialized = JSON.stringify(entry);
  if (level === "error") {
    console.error(serialized);
  } else if (level === "warn") {
    console.warn(serialized);
  } else {
    console.log(serialized);
  }
}

export const logger = {
  info: (context: string, message: string, meta?: Record<string, unknown>, requestId?: string) =>
    writeLog("info", { context, message, meta, requestId }),
  warn: (context: string, message: string, meta?: Record<string, unknown>, requestId?: string) =>
    writeLog("warn", { context, message, meta, requestId }),
  error: (context: string, message: string, meta?: Record<string, unknown>, requestId?: string) =>
    writeLog("error", { context, message, meta, requestId }),
};
