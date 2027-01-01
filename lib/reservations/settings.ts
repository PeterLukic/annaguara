import "server-only";

import {z} from "zod";
import {publicClient} from "@/lib/services/catalog";
import {bookingConnections} from "./config";

const row = z.object({
  card_enabled: z.boolean(), appointment_enabled: z.boolean(),
  policy_en: z.string(), policy_sl: z.string(), version: z.int().positive(),
});

export async function getStoredBookingSettings() {
  const {data, error} = await (await publicClient()).rpc("read_booking_settings").single();
  const settings = row.safeParse(data);
  if (error || !settings.success) throw new Error("Booking settings unavailable");
  const value = settings.data;
  return {version: value.version, methods: {card: value.card_enabled, appointment: value.appointment_enabled},
    policy: {en: value.policy_en, sl: value.policy_sl}};
}

export type StoredBookingSettings = Awaited<ReturnType<typeof getStoredBookingSettings>>;

export async function getBookingSettings() {
  const {card, qa} = bookingConnections();
  const settings = await getStoredBookingSettings();
  return {...settings, qa, methods: {...settings.methods, card: !!card && settings.methods.card}};
}

export type PublicBookingSettings = Awaited<ReturnType<typeof getBookingSettings>>;
