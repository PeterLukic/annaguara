import "server-only";

import postgres from "postgres";
import type {BookingQuote} from "@/lib/validation/booking";
import {bookingConnections} from "./config";

const pools = new Map<string, ReturnType<typeof postgres>>();

export async function createGuestBooking(key: string, quote: BookingQuote) {
  const connections = bookingConnections();
  const card = quote.method === "card";
  const url = card ? connections.card : connections.guest;
  if (!url) return {error: "changed"} as const;
  let sql = pools.get(url);
  if (!sql) {
    sql = postgres(url, {max: 1, max_pipeline: 1, prepare: false, fetch_types: false,
      ssl: {rejectUnauthorized: true}, connect_timeout: 8, idle_timeout: 20, max_lifetime: 300, onnotice: false});
    pools.set(url, sql);
  }
  try {
    const payload = sql.json(quote);
    const [row] = card
      ? await sql`select annaguara_booking.create_qa_card_reservation(${key}::uuid, ${payload}::jsonb) as reference`
      : await sql`select annaguara_booking.create_guest_reservation(${key}::uuid, ${payload}::jsonb) as reference`;
    if (typeof row?.reference !== "string" || !/^AG-[a-f0-9-]{36}$/.test(row.reference)) throw new Error();
    return {reference: row.reference, status: card ? "confirmed" : "pending",
      paymentStatus: card ? "paid" : quote.method ? "unpaid" : "none"} as const;
  } catch (error) {
    const code = error instanceof postgres.PostgresError ? error.code : "";
    if (code === "P0002" || code === "23514" || code === "40001") return {error: "changed"} as const;
    if (code === "23505") return {error: "invalid"} as const;
    return {error: "retry"} as const;
  }
}
