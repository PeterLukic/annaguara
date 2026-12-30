"use server";

import {createHash} from "node:crypto";
import {headers} from "next/headers";
import {checkRateLimit} from "@/lib/security/rate-limit";
import {bookingRequest} from "@/lib/validation/booking";
import {createGuestBooking} from "./database";
import {reportBookingFailure, type BookingStage} from "./diagnostics";

export async function submitGuestBooking(input: unknown) {
  let stage: BookingStage = "request";
  try {
    const ip = process.env.VERCEL === "1" ? (await headers()).get("x-vercel-forwarded-for") : null;
    const bucket = createHash("sha256").update(ip?.split(",")[0].trim() || "local").digest("hex");
    if (!checkRateLimit("booking:" + bucket, {limit: 12, windowMs: 60000}).allowed) {
      return {error: "limited"} as const;
    }
    stage = "validate";
    const result = bookingRequest.safeParse(input);
    if (!result.success) return {error: "invalid"} as const;
    return await createGuestBooking(result.data.key, result.data.quote);
  } catch (error) {
    return reportBookingFailure(stage, error);
  }
}
