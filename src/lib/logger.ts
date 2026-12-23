type LogLevel = "info" | "warn" | "error";

interface LogPayload {
  context: string;
  message: string;
  requestId?: string;
  meta?: Record<string, unknown>;
}

const SENSITIVE_KEYS = new Set([
  "password",
  "passwordHash",
  "token",
  "cookie",
  "authorization",
  "secret",
]);

function sanitizeMeta(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      clean[key] = "[REDACTED]";
    } else if (value instanceof Error) {
      clean[key] = { name: value.name, message: value.message };
    } else {
      clean[key] = value;
    }
  }
  return clean;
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
