import "server-only";

import type {EmailTransport} from "@/lib/server/environment";

// The complete provider payload. Retries must send it unchanged under the same idempotency key.
export type EmailMessage = {
  from: string;
  to: string[];
  reply_to?: string;
  subject: string;
  text: string;
  tags?: {name: string; value: string}[];
};

export type DeliveryResult =
  | {outcome: "accepted"; providerId: string | null}
  | {outcome: "retry" | "failed" | "unknown" | "unresolved" | "blocked"; code: string; status: number | null; retryAfter: number | null};

// Resend refuses these until an operator corrects the key, sender or domain.
const blockedCodes = ["missing_api_key", "restricted_api_key", "invalid_api_key", "invalid_from_address", "invalid_access"];

const safeCode = (value: unknown) => typeof value === "string" && /^[a-z0-9_]{1,60}$/.test(value) ? value : null;

function classify(status: number, name: string | null, retryAfter: number | null): DeliveryResult {
  const code = name ?? `http_${status}`;
  const result = (outcome: "retry" | "failed" | "unknown" | "unresolved" | "blocked") => ({outcome, code, status, retryAfter});
  if (status === 401 || status === 403 || blockedCodes.includes(code)) return result("blocked");
  if (code === "invalid_idempotent_request") return result("unresolved");
  // A concurrent request with this key, a timeout or a server error may still end in acceptance.
  if (code === "concurrent_idempotent_requests" || status === 408 || status >= 500) return result("unknown");
  if (status === 429 || status === 409) return result("retry");
  return result("failed");
}

// Only the production configuration yields a live transport. Captured messages use .invalid and are refused here.
export async function sendWithResend(transport: EmailTransport, message: EmailMessage, idempotencyKey?: string): Promise<DeliveryResult> {
  if (transport.mode !== "live") throw new Error("Live email transport required");
  if ([message.from, ...message.to].some(address => /\.invalid>?$/i.test(address.trim()))) {
    return {outcome: "failed", code: "captured_message", status: null, retryAfter: null};
  }
  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${transport.apiKey}`,
        "Content-Type": "application/json",
        "User-Agent": "AnnaGuara/1.0",
        ...(idempotencyKey ? {"Idempotency-Key": idempotencyKey} : {}),
      },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify(message),
    });
  } catch {
    return {outcome: "unknown", code: "network", status: null, retryAfter: null};
  }
  const body: unknown = await response.json().catch(() => null);
  const field = (name: string) => body && typeof body === "object" ? (body as Record<string, unknown>)[name] : null;
  if (response.ok) {
    const id = field("id");
    return {outcome: "accepted", providerId: typeof id === "string" && id.length > 0 && id.length <= 200 ? id : null};
  }
  const seconds = Number(response.headers.get("retry-after"));
  return classify(response.status, safeCode(field("name")), Number.isFinite(seconds) && seconds > 0 ? Math.min(Math.ceil(seconds), 86400) : null);
}
