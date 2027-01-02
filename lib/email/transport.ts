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
  | {outcome: "accepted"; providerId: string}
  | {outcome: "retry" | "failed" | "unknown" | "unresolved" | "blocked"; code: string; status: number | null; retryAfter: number | null};

// Resend refuses these until an operator corrects the key, sender or domain.
const blockedCodes = ["missing_api_key", "restricted_api_key", "invalid_api_key", "invalid_from_address", "invalid_access"];

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// The preferred HTTP-date form and the two obsolete forms that recipients must accept (RFC 9110).
const httpDate = /^[A-Z][a-z]{2}, (\d{2}) ([A-Z][a-z]{2}) (\d{4}) (\d{2}:\d{2}:\d{2}) GMT$/;
const rfc850Date = /^[A-Z][a-z]{5,8}, (\d{2})-([A-Z][a-z]{2})-(\d{2}) (\d{2}:\d{2}:\d{2}) GMT$/;
const asctimeDate = /^[A-Z][a-z]{2} ([A-Z][a-z]{2}) ([ \d]\d) (\d{2}:\d{2}:\d{2}) (\d{4})$/;

function parseHttpDate(value: string, now: number) {
  const asctime = asctimeDate.exec(value);
  const match = asctime ? [value, asctime[2], asctime[1], asctime[4], asctime[3]] : httpDate.exec(value) ?? rfc850Date.exec(value);
  if (!match) return null;
  const [, dayText, monthText, yearText, timeText] = match;
  let year = Number(yearText);
  if (yearText.length === 2) {
    // A two-digit year more than 50 years ahead belongs to the past century.
    const current = new Date(now).getUTCFullYear();
    year += current - current % 100;
    if (year > current + 50) year -= 100;
  }
  const day = Number(dayText);
  const month = months.indexOf(monthText);
  const [hour, minute, second] = timeText.split(":").map(Number);
  if (month < 0 || hour > 23 || minute > 59 || second > 60) return null;
  const date = new Date(Date.UTC(year, month, day, hour, minute, second));
  return new Date(Date.UTC(year, month, day)).getUTCDate() === day ? date.getTime() : null;
}

// Seconds until the provider allows a retry, rounded up. Malformed and past values give null.
// The maximum is PostgreSQL's integer limit, far beyond any notification's deadline.
function retryDelay(header: string | null) {
  if (!header) return null;
  const now = Date.now();
  const at = /^\d+$/.test(header) ? now + Number(header) * 1000 : parseHttpDate(header, now);
  const seconds = at === null ? 0 : Math.ceil((at - now) / 1000);
  return seconds > 0 ? Math.min(seconds, 2_147_483_647) : null;
}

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
  const retryAfter = retryDelay(response.headers.get("retry-after"));
  if (response.ok) {
    const id = field("id");
    // Without the message ID there is no proof of acceptance and nothing to match delivery events to.
    return typeof id === "string" && /^[A-Za-z0-9_-]{1,200}$/.test(id)
      ? {outcome: "accepted", providerId: id}
      : {outcome: "unknown", code: "invalid_provider_response", status: response.status, retryAfter};
  }
  return classify(response.status, safeCode(field("name")), retryAfter);
}
