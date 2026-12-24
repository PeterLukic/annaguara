import {addDays, sampleTimesFor, seedDemoReservations, type DemoReservation} from "@/lib/demo/data";
import {seedServices, type ServiceText} from "@/lib/demo/services";

export const paymentMethods = ["card", "appointment"] as const;
export const paymentStatuses = ["pending", "paid", "unpaid", "refunded", "cancelled"] as const;
export const firstDemoPaymentId = 1001;
export type PaymentMethod = (typeof paymentMethods)[number];
export type PaymentStatus = (typeof paymentStatuses)[number];
export type PaymentStatusHistoryEntry = {
  status: PaymentStatus;
  changedAt: string;
};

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
  participantCount: number;
  date: string;
  time: string;
  priceCents: number;
  method: PaymentMethod;
  status: PaymentStatus;
  receivedCents: number;
  refundedCents: number;
  history: PaymentStatusHistoryEntry[];
};

export function euros(cents: number, locale: string) {
  return Intl.NumberFormat(locale, {style: "currency", currency: "EUR"}).format(cents / 100);
}

export function setExampleStatus(payment: DemoPayment, status: PaymentStatus, changedAt = new Date().toISOString()): DemoPayment {
  if (payment.status === status || payment.status === "refunded") return payment;
  if (payment.status === "paid" && status !== "refunded") return payment;
  if (status === "refunded") {
    if (payment.receivedCents <= payment.refundedCents) return payment;
    return {
      ...payment,
      status,
      refundedCents: payment.receivedCents,
      history: [...payment.history, {status, changedAt}],
    };
  }
  const receivedCents = status === "paid" ? payment.priceCents : 0;
  return {
    ...payment,
    status,
    receivedCents,
    refundedCents: 0,
    history: [...payment.history, {status, changedAt}],
  };
}

type PaymentBooking = Pick<DemoReservation, "reference" | "serviceId" | "serviceName" | "date" | "time" | "participantCount" | "totalPriceCents">;

export function paymentFromBooking(reservation: PaymentBooking, method: PaymentMethod, changedAt: string): DemoPayment {
  const {reference, serviceId, serviceName, date, time, participantCount, totalPriceCents: priceCents} = reservation;
  const status = method === "appointment" ? "unpaid" : "paid";
  return {
    reference, serviceId, serviceName, date, time, participantCount, priceCents, method, customer: null,
    status,
    receivedCents: status === "paid" ? priceCents : 0,
    refundedCents: 0,
    history: [{status, changedAt}],
  };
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

  // Keep the independent ledger examples outside the seeded appointment schedule.
  const standalone = examples.map((item, index) => {
    const date = addDays(today, index - 10);
    const payment: DemoPayment = {
      reference: `DEMO-${firstDemoPaymentId + index}`, customer: item.customer, serviceId: item.service.id,
      serviceName: item.service.name, date, time: sampleTimesFor(item.service.id)[0], priceCents: item.service.priceCents,
      participantCount: 1, method: item.method, status: "unpaid", receivedCents: 0, refundedCents: 0,
      history: [{status: "unpaid", changedAt: `${date}T08:00:00.000Z`}],
    };
    return item.status === "refunded"
      ? setExampleStatus(setExampleStatus(payment, "paid", `${date}T09:00:00.000Z`), "refunded", `${date}T10:00:00.000Z`)
      : setExampleStatus(payment, item.status, `${date}T09:00:00.000Z`);
  });
  const linked = seedDemoReservations(today).filter((reservation) => reservation.totalPriceCents > 0).map((reservation) => {
    const paid = reservation.status === "confirmed" || reservation.status === "cancelled";
    const payment = paymentFromBooking(reservation, paid ? "card" : "appointment", reservation.history[0].changedAt);
    return reservation.status === "cancelled" ? setExampleStatus(payment, "refunded", reservation.history.at(-1)!.changedAt) : payment;
  });
  return [...linked, ...standalone];
}

export function paymentMetrics(records: DemoPayment[], reservations: DemoReservation[] = []) {
  const closedReservations = new Set(reservations.filter((reservation) => (
    reservation.status === "rejected" || reservation.status === "cancelled"
  )).map((reservation) => reservation.reference));

  return records.reduce((totals, payment) => {
    const net = payment.receivedCents - payment.refundedCents;
    totals.revenue += net;
    totals.refunds += payment.refundedCents;
    if (payment.status === "paid") totals.paid++;
    if (payment.status === "unpaid" && !closedReservations.has(payment.reference)) totals.unpaid++;
    if (payment.status === "pending" && !closedReservations.has(payment.reference)) totals.pending++;
    return totals;
  }, {revenue: 0, refunds: 0, paid: 0, unpaid: 0, pending: 0});
}
