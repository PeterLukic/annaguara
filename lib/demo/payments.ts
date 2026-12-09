import {addDays, sampleTimesFor, type DemoReservation} from "@/lib/demo/data";
import {seedServices, type ServiceText} from "@/lib/demo/services";

export const paymentMethods = ["card", "appointment"] as const;
export const paymentStatuses = ["pending", "paid", "unpaid", "refunded", "cancelled"] as const;
export const firstDemoPaymentId = 1001;
export type PaymentMethod = (typeof paymentMethods)[number];
export type PaymentStatus = (typeof paymentStatuses)[number];

export const initialPaymentSettings = {
  methods: {card: true, appointment: true} satisfies Record<PaymentMethod, boolean>,
  policy: {sl: "", en: ""},
};

export type PaymentSettings = typeof initialPaymentSettings;

export type DemoPayment = {
  reference: string;
  customer: string | null;
  serviceId: string;
  serviceName: ServiceText;
  date: string;
  time: string;
  priceCents: number;
  method: PaymentMethod;
  status: PaymentStatus;
  receivedCents: number;
  refundedCents: number;
};

export function euros(cents: number, locale: string) {
  return Intl.NumberFormat(locale, {style: "currency", currency: "EUR"}).format(cents / 100);
}

export function setExampleStatus(payment: DemoPayment, status: PaymentStatus): DemoPayment {
  if (status === "refunded") {
    if (payment.receivedCents <= payment.refundedCents) return payment;
    return {...payment, status, refundedCents: payment.receivedCents};
  }
  const receivedCents = status === "paid" ? payment.priceCents : 0;
  return {...payment, status, receivedCents, refundedCents: 0};
}

export function paymentFromBooking(reservation: DemoReservation, method: PaymentMethod): DemoPayment {
  const {reference, serviceId, serviceName, date, time, priceCents} = reservation;
  const status = method === "appointment" ? "unpaid" : "paid";
  return setExampleStatus({
    reference, serviceId, serviceName, date, time, priceCents, method, customer: null,
    status: "unpaid", receivedCents: 0, refundedCents: 0,
  }, status);
}

export function seedDemoPayments(today: string) {
  const examples = [
    {customer: "Maja Primer", service: seedServices[0], method: "card", status: "paid"},
    {customer: "Luka Vzorec", service: seedServices[3], method: "card", status: "pending"},
    {customer: "Nina Primer", service: seedServices[2], method: "appointment", status: "paid"},
    {customer: "Ana Vzorec", service: seedServices[1], method: "appointment", status: "unpaid"},
    {customer: "Eva Primer", service: seedServices[3], method: "card", status: "refunded"},
    {customer: "Tim Vzorec", service: seedServices[0], method: "appointment", status: "cancelled"},
  ] as const;

  return examples.map((item, index) => {
    const payment: DemoPayment = {
      reference: `DEMO-${firstDemoPaymentId + index}`, customer: item.customer, serviceId: item.service.id,
      serviceName: item.service.name, date: addDays(today, index + 1), time: sampleTimesFor(item.service.id)[0], priceCents: item.service.priceCents,
      method: item.method, status: "unpaid", receivedCents: 0, refundedCents: 0,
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
    if (payment.status === "paid") totals.paid++;
    if (payment.status === "unpaid") totals.unpaid++;
    if (payment.status === "pending") totals.pending++;
    return totals;
  }, {revenue: 0, refunds: 0, paid: 0, unpaid: 0, pending: 0});
}
