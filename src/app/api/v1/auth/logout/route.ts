import { createRequestId, jsonOk } from "@/lib/api-response";
import { clearSessionCookie } from "@/lib/auth";

export async function POST() {
  const requestId = createRequestId();
  const res = jsonOk({ ok: true }, 200, requestId);
  clearSessionCookie(res);
  return res;
}
