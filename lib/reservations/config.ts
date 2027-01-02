import "server-only";

import {appointmentsDataMode} from "@/lib/appointments/mode";
import {getServerEnvironment} from "@/lib/server/environment";
import {poolUrl, supabaseProject} from "@/lib/server/database-pool";

export function reservationsDataMode() {
  const mode = process.env.RESERVATIONS_DATA_MODE ?? "demo";
  if (mode !== "demo" && mode !== "supabase") throw new Error("Invalid RESERVATIONS_DATA_MODE");
  if (mode === "supabase" && appointmentsDataMode() !== "supabase") {
    throw new Error("Persistent reservations require persistent appointments and services");
  }
  return mode;
}

export function bookingConnections() {
  const deployment = getServerEnvironment();
  const project = supabaseProject();
  if (reservationsDataMode() !== "supabase" || !deployment || !project) throw new Error("Booking unavailable");
  const guest = poolUrl(process.env.BOOKING_DATABASE_URL, "annaguara_booking_guest", project);
  const cardSecret = process.env.QA_CARD_DATABASE_URL;
  const qa = deployment.vercelHosted && deployment.appEnv === "qa";
  if (cardSecret && !qa) throw new Error("QA simulator requires the qa Preview deployment");
  return {guest, card: cardSecret ? poolUrl(cardSecret, "annaguara_qa_card", project) : null, qa};
}
