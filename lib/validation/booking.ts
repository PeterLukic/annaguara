import {isSupportedCountry, type CountryCode} from "libphonenumber-js";
import {z} from "zod";
import {validBookingPhone} from "./booking-phone";

export const bookingDetailsSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().pipe(z.email().max(254)),
  consent: z.literal(true),
});

export const bookingRequest = bookingDetailsSchema.extend({
  key: z.uuidv4(), slot_id: z.uuid(), slug: z.string().regex(/^[a-z0-9-]{1,100}$/),
  starts_at: z.iso.datetime(), ends_at: z.iso.datetime(), count: z.int().min(1).max(1000),
  unit_cents: z.int().min(0).max(99999999), total_cents: z.int().nonnegative(),
  pricing_mode: z.enum(["perBooking", "perParticipant"]), participant_term: z.enum(["participants", "children"]),
  method: z.enum(["appointment", "card"]).nullable(), policy_version: z.int().positive(),
  locale: z.enum(["sl", "en"]), phone: z.string().max(48),
  phoneCountry: z.string().length(2).refine((value): value is CountryCode => isSupportedCountry(value)),
}).transform(({key, phoneCountry, phone, ...quote}, ctx) => {
  const number = validBookingPhone(phone, phoneCountry as CountryCode);
  if (!number || Date.parse(quote.ends_at) <= Date.parse(quote.starts_at) || (quote.method === null) !== (quote.unit_cents === 0) ||
      quote.total_cents !== quote.unit_cents * (quote.pricing_mode === "perParticipant" ? quote.count : 1)) {
    ctx.addIssue({code: "custom", message: "Invalid booking"});
    return z.NEVER;
  }
  return {key, quote: {...quote, phone: number.number}};
});

export type BookingRequest = z.input<typeof bookingRequest>;
export type BookingQuote = z.output<typeof bookingRequest>["quote"];
