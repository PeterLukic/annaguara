import "server-only";

import {appointmentsDataMode} from "@/lib/appointments/mode";
import {getServerEnvironment} from "@/lib/server/environment";
import {getSupabaseConfig} from "@/lib/supabase/config";

export function reservationsDataMode() {
  const mode = process.env.RESERVATIONS_DATA_MODE ?? "demo";
  if (mode !== "demo" && mode !== "supabase") throw new Error("Invalid RESERVATIONS_DATA_MODE");
  if (mode === "supabase" && appointmentsDataMode() !== "supabase") {
    throw new Error("Persistent reservations require persistent appointments and services");
  }
  return mode;
}

function poolUrl(value: string | undefined, role: string, project: string) {
  // Parse without including a malformed secret in an exception or log.
  const url = value && URL.canParse(value) ? new URL(value) : null;
  if (!url || !["postgresql:", "postgres:"].includes(url.protocol) || !url.password ||
      url.username !== role + "." + project || !url.hostname.endsWith(".pooler.supabase.com") ||
      url.port !== "6543" || url.pathname !== "/postgres" || url.search || url.hash) {
    throw new Error("Booking pooler configuration unavailable");
  }
  return url.href;
}

export function bookingConnections() {
  const deployment = getServerEnvironment();
  const api = getSupabaseConfig();
  const project = api && /^https:\/\/([a-z0-9]+)\.supabase\.co\/?$/.exec(api.url)?.[1];
  if (reservationsDataMode() !== "supabase" || !deployment || !project) throw new Error("Booking unavailable");
  const guest = poolUrl(process.env.BOOKING_DATABASE_URL, "annaguara_booking_guest", project);
  const cardSecret = process.env.QA_CARD_DATABASE_URL;
  const qa = deployment.vercelHosted && deployment.appEnv === "qa";
  if (cardSecret && !qa) throw new Error("QA simulator requires the qa Preview deployment");
  return {guest, card: cardSecret ? poolUrl(cardSecret, "annaguara_qa_card", project) : null, qa};
}
