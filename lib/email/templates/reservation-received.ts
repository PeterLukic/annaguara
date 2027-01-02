import {createTranslator} from "next-intl";
import {z} from "zod";
import en from "@/messages/email/en.json";
import sl from "@/messages/email/sl.json";
import {BUSINESS_TIME_ZONE} from "@/lib/site";

const instant = z.iso.datetime({offset: true});
const shared = z.object({
  reference: z.string(), status: z.enum(["pending", "confirmed"]), name_en: z.string(), name_sl: z.string(),
  starts_at: instant, ends_at: instant, count: z.int().positive(), participant_term: z.enum(["participants", "children"]),
  total_cents: z.int().nonnegative(), method: z.enum(["appointment", "card"]).nullable(),
});
const customerDetails = shared.extend({policy: z.string()});
const staffDetails = shared.extend({customer_name: z.string().nullable()});

type Locale = "en" | "sl";

// Header and single-line fields cannot carry line breaks or control characters.
const line = (value: string) => value.replace(/[\p{Cc}\p{Zl}\p{Zp}\s]+/gu, " ").trim();

// Plain text needs no HTML escaping. The output depends only on the stored snapshot.
export function renderReservationReceived(audience: "customer" | "staff", locale: Locale, input: unknown) {
  const t = createTranslator({locale, messages: locale === "sl" ? sl : en, timeZone: BUSINESS_TIME_ZONE});
  const details = shared.parse(input);
  const format = (value: string, options: Intl.DateTimeFormatOptions) =>
    line(new Intl.DateTimeFormat(locale === "sl" ? "sl-SI" : "en-GB", {...options, timeZone: BUSINESS_TIME_ZONE}).format(new Date(value)));
  const service = line(locale === "sl" ? details.name_sl : details.name_en);
  const date = format(details.starts_at, {weekday: "long", day: "numeric", month: "long", year: "numeric"});
  const time = {hour: "2-digit", minute: "2-digit", hourCycle: "h23"} as const;
  const amount = line(new Intl.NumberFormat(locale === "sl" ? "sl-SI" : "en-IE", {style: "currency", currency: "EUR"}).format(details.total_cents / 100));
  const confirmed = details.status === "confirmed";
  const summary = [
    t("details.reference", {reference: details.reference}),
    t("details.service", {service}),
    t("details.date", {date}),
    t("details.time", {start: format(details.starts_at, time), end: format(details.ends_at, time)}),
    t(`details.${details.participant_term}`, {count: details.count}),
    details.method ? t(`details.${details.method}`, {amount}) : t("details.free"),
  ];

  if (audience === "staff") {
    const {customer_name} = staffDetails.parse(input);
    return {
      subject: t("staff.subject", {service, date}),
      text: [t(confirmed ? "staff.introConfirmed" : "staff.introPending"), "",
        ...(customer_name ? [t("staff.customer", {name: line(customer_name)})] : []), ...summary, "",
        t("staff.closing")].join("\n"),
    };
  }
  // The visitor controls the name field and the address. Leaving the name out keeps
  // the studio's sender from relaying a stranger's text to someone else's mailbox.
  const policy = line(customerDetails.parse(input).policy);
  return {
    subject: t(confirmed ? "customer.subjectConfirmed" : "customer.subjectPending", {service}),
    text: [t("customer.greeting"), "", t(confirmed ? "customer.introConfirmed" : "customer.introPending"), "",
      ...summary, "", ...(policy ? [t("customer.policy", {policy}), ""] : []),
      t("customer.closing"), t("customer.notYou"), "", t("signature")].join("\n"),
  };
}
