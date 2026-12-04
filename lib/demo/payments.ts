import {addDays, demoServices, type DemoService} from "@/lib/demo/data";

export const paymentMethods = ["card", "appointment"] as const;
export const paymentStatuses = ["pending", "paid", "unpaid", "partiallyPaid", "refunded", "cancelled"] as const;
export const firstDemoPaymentId = 1001;
export type PaymentMethod = (typeof paymentMethods)[number];
export type PaymentStatus = (typeof paymentStatuses)[number];
export type PaymentPlan = "full" | "deposit" | "atAppointment";

export const initialPaymentSettings = {
  methods: {card: true, appointment: true} satisfies Record<PaymentMethod, boolean>,
  depositEnabled: true,
  depositKind: "percentage" as "percentage" | "fixed",
  depositPercent: 30,
  depositFixedCents: 1500,
  policy: {sl: "", en: ""},
};

export type PaymentSettings = typeof initialPaymentSettings;

export type DemoPayment = {
  reference: string;
  customer: string | null;
  serviceId: DemoService["id"];
  date: string;
  time: string;
  priceCents: number;
  method: PaymentMethod;
  plan: PaymentPlan;
  depositCents: number;
  status: PaymentStatus;
  receivedCents: number;
  refundedCents: number;
};

export type NewDemoPayment = Pick<DemoPayment, "serviceId" | "date" | "time" | "priceCents" | "method" | "plan" | "depositCents">;

export function euros(cents: number, locale: string) {
  return Intl.NumberFormat(locale, {style: "currency", currency: "EUR"}).format(cents / 100);
}

export function depositFor(priceCents: number, settings: PaymentSettings) {
  if (!settings.depositEnabled) return 0;
  const amount = settings.depositKind === "percentage"
    ? Math.round(priceCents * settings.depositPercent / 100)
    : settings.depositFixedCents;
  return amount > 0 && amount < priceCents ? amount : 0;
}

export function setExampleStatus(payment: DemoPayment, status: PaymentStatus): DemoPayment {
  if (status === "refunded") {
    if (payment.receivedCents <= payment.refundedCents) return payment;
    return {...payment, status, refundedCents: payment.receivedCents};
  }
  const partialAmount = payment.depositCents || Math.round(payment.priceCents / 2);
  const receivedCents = status === "paid" ? payment.priceCents : status === "partiallyPaid" ? partialAmount : 0;
  return {...payment, status, receivedCents, refundedCents: 0};
}

export function paymentFromBooking(payment: NewDemoPayment, reference: string): DemoPayment {
  const {serviceId, date, time, priceCents, method, plan, depositCents} = payment;
  const status = method === "appointment" ? "unpaid"
    : plan === "deposit" ? "partiallyPaid" : "paid";
  return setExampleStatus({
    reference, customer: null, serviceId, date, time, priceCents, method, plan, depositCents,
    status: "unpaid", receivedCents: 0, refundedCents: 0,
  }, status);
}

export function seedDemoPayments(today: string) {
  const examples = [
    {customer: "Maja Primer", service: demoServices[0], method: "card", plan: "full", status: "paid"},
    {customer: "Luka Vzorec", service: demoServices[3], method: "card", plan: "full", status: "pending"},
    {customer: "Nina Primer", service: demoServices[2], method: "card", plan: "deposit", status: "partiallyPaid"},
    {customer: "Ana Vzorec", service: demoServices[1], method: "appointment", plan: "atAppointment", status: "unpaid"},
    {customer: "Eva Primer", service: demoServices[3], method: "card", plan: "full", status: "refunded"},
    {customer: "Tim Vzorec", service: demoServices[0], method: "appointment", plan: "atAppointment", status: "cancelled"},
  ] as const;

  return examples.map((item, index) => {
    const depositCents = item.plan === "deposit" ? depositFor(item.service.priceCents, initialPaymentSettings) : 0;
    const payment: DemoPayment = {
      reference: `DEMO-${firstDemoPaymentId + index}`, customer: item.customer, serviceId: item.service.id,
      date: addDays(today, index + 1), time: item.service.times[0], priceCents: item.service.priceCents,
      method: item.method, plan: item.plan, depositCents, status: "unpaid", receivedCents: 0, refundedCents: 0,
    };
    return item.status === "refunded"
      ? setExampleStatus(setExampleStatus(payment, "paid"), "refunded")
      : setExampleStatus(payment, item.status);
  });
}

export function paymentMetrics(records: DemoPayment[]) {
  return records.reduce((totals, payment) => {
    const net = payment.receivedCents - payment.refundedCents;
    totals.revenue += net;
    totals.refunds += payment.refundedCents;
    totals.deposits += Math.min(net, payment.depositCents);
    if (payment.status === "paid") totals.paid++;
    if (payment.status === "unpaid") totals.unpaid++;
    if (payment.status === "pending") totals.pending++;
    return totals;
  }, {revenue: 0, refunds: 0, deposits: 0, paid: 0, unpaid: 0, pending: 0});
}
