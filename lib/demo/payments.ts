import {addDays, sampleTimesFor, seedDemoReservations, type DemoReservation} from "@/lib/demo/data";
import {seedServices, type ServiceText} from "@/lib/demo/services";

export const paymentMethods = ["card", "appointment"] as const;
export const paymentProviders = ["on_site", "qa_simulator"] as const;
export const paymentStatuses = ["pending", "paid", "unpaid", "refunded", "cancelled"] as const;
export const firstDemoPaymentId = 1001;
export type PaymentMethod = (typeof paymentMethods)[number];
export type PaymentStatus = (typeof paymentStatuses)[number];
export type PaymentStatusHistoryEntry = {
  status: PaymentStatus;
  changedAt: string;
};

export type PaymentSettings = {
  methods: Record<PaymentMethod, boolean>;
  policy: {sl: string; en: string};
};

export const initialPaymentSettings: PaymentSettings = {
  methods: {card: true, appointment: true},
  policy: {sl: "", en: ""},
};

export type DemoPayment = {
  id?: string;
  reference: string;
  customer: string | null;
  serviceId: string;
  serviceName: ServiceText;
  participantCount: number;
  date: string;
  time: string;
  priceCents: number;
  method: PaymentMethod;
  provider?: (typeof paymentProviders)[number];
  status: PaymentStatus;
  receivedCents: number;
  refundedCents: number;
  refunds?: {state: "requested" | "processing" | "succeeded" | "failed"; cents: number; requestedAt: string}[];
  history: PaymentStatusHistoryEntry[];
};

export function euros(cents: number, locale: string) {
  return Intl.NumberFormat(locale, {style: "currency", currency: "EUR"}).format(cents / 100);
}

export type PaymentAction = "markAppointmentPaymentReceived" | "refundPayment";

function reservationClosed(reservation?: DemoReservation) {
  return reservation?.status === "cancelled" || reservation?.status === "rejected";
}

// A pending on-site booking has a balance, but collection waits for reservation approval.
export function outstandingCents(payment: DemoPayment, reservation?: DemoReservation) {
  return payment.method === "appointment" && payment.status === "unpaid" && !reservationClosed(reservation)
    ? payment.priceCents : 0;
}

export function availablePaymentAction(payment: DemoPayment, reservation?: DemoReservation): PaymentAction | null {
  if (!Number.isSafeInteger(payment.priceCents) || payment.priceCents <= 0 || payment.refundedCents !== 0) return null;
  if (reservation && (reservation.reference !== payment.reference || reservation.totalPriceCents !== payment.priceCents)) return null;
  if (payment.status === "paid" && payment.receivedCents === payment.priceCents) return "refundPayment";
  // A completed, confirmed visit can still be settled. The end time only limits cancellation.
  if (outstandingCents(payment, reservation) > 0 && payment.receivedCents === 0
    && (!reservation || reservation.status === "confirmed")) return "markAppointmentPaymentReceived";
  return null;
}

export function applyPaymentAction(
  payment: DemoPayment, reservation: DemoReservation | undefined, action: PaymentAction,
  confirmedAmountCents: number, changedAt: string,
): DemoPayment | null {
  const allowed = availablePaymentAction(payment, reservation);
  if (!allowed || action !== allowed || confirmedAmountCents !== payment.priceCents) return null;
  const status = action === "refundPayment" ? "refunded" : "paid";
  return {
    ...payment, status, receivedCents: payment.priceCents,
    refundedCents: status === "refunded" ? payment.priceCents : 0,
    history: [...payment.history, {status, changedAt}],
  };
}

function cancelUnpaidPayment(payment: DemoPayment, changedAt: string): DemoPayment | null {
  if ((payment.status !== "unpaid" && payment.status !== "pending")
    || payment.receivedCents !== 0 || payment.refundedCents !== 0) return null;
  return {...payment, status: "cancelled", history: [...payment.history, {status: "cancelled", changedAt}]};
}

// Only a confirmed reservation closure can void an uncollected payment.
export function paymentAfterClosure(
  payment: DemoPayment, reservation: DemoReservation, confirmedRefundCents: number, changedAt: string,
): DemoPayment | null {
  if (payment.reference !== reservation.reference || !reservationClosed(reservation)) return null;
  if (payment.status === "paid") {
    return applyPaymentAction(payment, reservation, "refundPayment", confirmedRefundCents, changedAt);
  }
  if (confirmedRefundCents !== 0) return null;
  if (payment.status === "refunded" || payment.status === "cancelled") return payment;
  return cancelUnpaidPayment(payment, changedAt);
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
    const status = item.status === "refunded" ? "paid" : item.status === "cancelled" ? "unpaid" : item.status;
    const history: PaymentStatusHistoryEntry[] = [];
    if (item.method === "appointment" && status === "paid") history.push({status: "unpaid", changedAt: `${date}T08:00:00.000Z`});
    history.push({status, changedAt: `${date}T09:00:00.000Z`});
    const payment: DemoPayment = {
      reference: `DEMO-${firstDemoPaymentId + index}`, customer: item.customer, serviceId: item.service.id,
      serviceName: item.service.name, date, time: sampleTimesFor(item.service.id)[0], priceCents: item.service.priceCents,
      participantCount: 1, method: item.method, status, receivedCents: status === "paid" ? item.service.priceCents : 0,
      refundedCents: 0, history,
    };
    const changedAt = `${date}T10:00:00.000Z`;
    if (item.status === "cancelled") return cancelUnpaidPayment(payment, changedAt)!;
    if (item.status === "refunded") return applyPaymentAction(payment, undefined, "refundPayment", payment.priceCents, changedAt)!;
    return payment;
  });
  const linked = seedDemoReservations(today).filter((reservation) => reservation.totalPriceCents > 0).map((reservation) => {
    // L is a completed visit where the on-site payment is still outstanding.
    const paid = reservation.reference !== "L" && (reservation.status === "confirmed" || reservation.status === "cancelled");
    const payment = paymentFromBooking(reservation, paid ? "card" : "appointment", reservation.history[0].changedAt);
    if (!reservationClosed(reservation)) return payment;
    return paymentAfterClosure(payment, reservation, payment.receivedCents, reservation.history.at(-1)!.changedAt)!;
  });
  return [...linked, ...standalone];
}

export function paymentMetrics(records: DemoPayment[], reservations: DemoReservation[] = []) {
  const byReference = new Map(reservations.map((item) => [item.reference, item]));
  return records.reduce((totals, payment) => {
    const reservation = byReference.get(payment.reference);
    const balance = outstandingCents(payment, reservation);
    totals.gross += payment.receivedCents;
    totals.revenue += payment.receivedCents - payment.refundedCents;
    totals.refunds += payment.refundedCents;
    totals.outstanding += balance;
    if (payment.status === "paid") totals.paid++;
    if (balance > 0) totals.unpaid++;
    if (payment.status === "pending" && !reservationClosed(reservation)) totals.pending++;
    return totals;
  }, {gross: 0, revenue: 0, outstanding: 0, refunds: 0, paid: 0, unpaid: 0, pending: 0});
}
