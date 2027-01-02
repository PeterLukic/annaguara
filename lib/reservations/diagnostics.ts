import "server-only";

import {randomUUID} from "node:crypto";
import postgres from "postgres";

export type BookingStage = "request" | "validate" | "configuration" | "pool" | "parameters" | "execute" | "receipt";

// Only known driver/runtime codes and PostgreSQL SQLSTATEs can enter the log.
const runtimeCodes = {
  dns: ["ENOTFOUND", "EAI_AGAIN"],
  network: ["ECONNREFUSED", "ECONNRESET", "EPIPE", "ETIMEDOUT", "EHOSTUNREACH", "ENETUNREACH",
    "CONNECT_TIMEOUT", "CONNECTION_CLOSED", "CONNECTION_ENDED", "CONNECTION_DESTROYED"],
  tls: ["SSL_NOT_SUPPORTED", "TLS_HANDSHAKE_FAILED", "ERR_TLS_CERT_ALTNAME_INVALID",
    "SELF_SIGNED_CERT_IN_CHAIN", "DEPTH_ZERO_SELF_SIGNED_CERT", "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
    "UNABLE_TO_GET_ISSUER_CERT_LOCALLY", "UNABLE_TO_GET_ISSUER_CERT", "CERT_HAS_EXPIRED", "CERT_NOT_YET_VALID"],
  authentication: ["AUTH_METHOD_REFUSED", "AUTHENTICATION_INCOMPLETE", "AUTH_TYPE_NOT_IMPLEMENTED",
    "SASL_MECHANISM_NOT_SUPPORTED", "SASL_SIGNATURE_MISMATCH", "CHANNEL_BINDING_REQUIRED"],
} satisfies Record<string, string[]>;

export function classify(error: unknown, depth = 0): {category: string; code: string} | undefined {
  if (!(error instanceof Error)) return;
  // Connection wrappers and Node multi-address errors can hide the actionable cause.
  if (depth < 3) {
    const cause = classify(error.cause, depth + 1);
    if (cause) return cause;
    if (error instanceof AggregateError) {
      for (const inner of error.errors.slice(0, 4)) {
        const detail = classify(inner, depth + 1);
        if (detail) return detail;
      }
    }
  }
  const code = "code" in error ? error.code : null;
  if (typeof code !== "string") return;
  if (error instanceof postgres.PostgresError && /^[A-Z0-9]{5}$/.test(code)) {
    return {category: "postgres", code};
  }
  for (const [category, codes] of Object.entries(runtimeCodes)) {
    if (codes.includes(code)) return {category, code};
  }
}

export function reportBookingFailure(stage: BookingStage, error: unknown) {
  const correlationId = randomUUID();
  const detail = classify(error) ?? {category: stage === "configuration" ? "configuration" : "unexpected", code: null};
  console.error(JSON.stringify({event: "booking.submit.failed", correlationId, stage, ...detail}));
  return {error: "retry", correlationId} as const;
}
