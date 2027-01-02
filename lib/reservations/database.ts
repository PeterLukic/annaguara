import "server-only";

import postgres from "postgres";
import type { BookingQuote } from "@/lib/validation/booking";
import { databasePool } from "@/lib/server/database-pool";
import { bookingConnections } from "./config";
import { reportBookingFailure, type BookingStage } from "./diagnostics";

export async function createGuestBooking(key: string, quote: BookingQuote) {
  let stage: BookingStage = "configuration";
  try {
    const connections = bookingConnections();
    const card = quote.method === "card";
    const url = card ? connections.card : connections.guest;
    if (!url) return { error: "changed" } as const;
    stage = "pool";
    const sql = databasePool(url);
    stage = "parameters";
    const payload = sql.json(quote);
    // Postgres.js connects lazily. DNS, TLS and authentication can also fail at this await.
    stage = "execute";
    const [row] = card
      ? await sql`select annaguara_booking.create_qa_card_reservation(${key}::uuid, ${payload}::jsonb) as reference`
      : await sql`select annaguara_booking.create_guest_reservation(${key}::uuid, ${payload}::jsonb) as reference`;
    stage = "receipt";
    if (typeof row?.reference !== "string" || !/^AG-[a-f0-9-]{36}$/.test(row.reference)) throw new Error();
    return {
      reference: row.reference, status: card ? "confirmed" : "pending",
      paymentStatus: card ? "paid" : quote.method ? "unpaid" : "none"
    } as const;
  } catch (error) {
    const code = error instanceof postgres.PostgresError ? error.code : "";
    if (code === "P0002" || code === "23514" || code === "40001") return { error: "changed" } as const;
    if (code === "23505") return { error: "invalid" } as const;
    return reportBookingFailure(stage, error);
  }
}
