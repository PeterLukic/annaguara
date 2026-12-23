import {BUSINESS_TIME_ZONE} from "@/lib/site";
import {seedServices, type DemoService, type ServiceText} from "@/lib/demo/services";

export type ReservationSelection = Pick<DemoSlot, "serviceId" | "date" | "time">;
export const reservationStatuses = ["pending", "confirmed", "rejected", "cancelled"] as const;
export type ReservationStatus = (typeof reservationStatuses)[number];
export type ReservationStatusHistoryEntry = {
  status: ReservationStatus;
  changedAt: string;
};
export type DemoReservation = ReservationSelection & {
  reference: string;
  serviceName: ServiceText;
  priceCents: number;
  status: ReservationStatus;
  history: ReservationStatusHistoryEntry[];
};

export function seedDemoReservations(today: string): DemoReservation[] {
  const examples = [
    {reference: "A", days: 2, time: "10:00", service: seedServices[0], status: "confirmed"},
    {reference: "B", days: 4, time: "15:30", service: seedServices[3], status: "pending"},
    {reference: "C", days: 7, time: "09:30", service: seedServices[2], status: "confirmed"},
    {reference: "D", days: 9, time: "14:00", service: seedServices[1], status: "rejected"},
    {reference: "E", days: 10, time: "12:30", service: seedServices[3], status: "cancelled"},
  ] as const;

  return examples.map(({reference, days, time, service, status}) => ({
    reference, date: addDays(today, days), time, serviceId: service.id,
    serviceName: service.name, priceCents: service.priceCents, status,
    history: [{status, changedAt: `${today}T08:00:00.000Z`}],
  }));
}

const sampleTimes: Record<string, readonly string[]> = {
  individual: ["09:00", "11:00", "15:30"],
  children: ["10:00", "14:00", "16:30"],
  growth: ["09:30", "13:00", "17:00"],
  harmony: ["10:30", "12:30", "16:00"],
};

export function sampleTimesFor(serviceId: string) {
  return sampleTimes[serviceId] ?? sampleTimes.individual;
}

export type DemoSlot = {id: string; date: string; time: string; serviceId: string};

export function reservationBlocksSlot(reservation: DemoReservation) {
  return reservation.status === "pending" || reservation.status === "confirmed";
}

export function blockingReservationForSlot(reservations: DemoReservation[], slot: Pick<DemoSlot, "date" | "time">) {
  return reservations.find((reservation) => (
    reservation.date === slot.date && reservation.time === slot.time && reservationBlocksSlot(reservation)
  ));
}

export function availableDemoSlots(slots: DemoSlot[], reservations: DemoReservation[], today: string, serviceId?: string) {
  return slots.filter((slot) => (
    slot.date >= today
    && (!serviceId || slot.serviceId === serviceId)
    && !blockingReservationForSlot(reservations, slot)
  ));
}

// Date keys represent calendar days in Ljubljana. UTC methods do date-only arithmetic.
export function todayInLjubljana(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: BUSINESS_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (key: string) => parts.find((value) => value.type === key)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function calendarDate(key: string) {
  return new Date(`${key}T12:00:00Z`);
}

export function addDays(key: string, days: number) {
  const date = calendarDate(key);
  date.setUTCDate(date.getUTCDate() + days);
  return dayKey(date);
}

export function displayDate(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {dateStyle: "long", timeZone: "UTC"}).format(calendarDate(date));
}

export function demoSlotsFor(today: string, service: DemoService) {
  const result: DemoSlot[] = [];
  const times = sampleTimesFor(service.id);

  for (let offset = 1; offset <= 45; offset++) {
    const date = addDays(today, offset);
    const weekday = calendarDate(date).getUTCDay();
    if (weekday === 0 || weekday === 6 || (offset + service.duration) % 4 === 0) continue;

    for (const [index, time] of times.entries()) {
      if ((offset + index) % 3 === 0) continue;
      result.push({id: `${service.id}-${date}-${time}`, date, time, serviceId: service.id});
    }
  }

  return result;
}

export function initialAdminSlots(today: string) {
  const reservationSlots = seedDemoReservations(today).map((reservation) => ({
    id: `example-reservation-${reservation.reference}`,
    date: reservation.date,
    time: reservation.time,
    serviceId: reservation.serviceId,
  }));
  const availableSlots = seedServices.flatMap((service, index) => demoSlotsFor(today, service).slice(index * 2, index * 2 + 3));

  return [...reservationSlots, ...availableSlots].filter((slot, index, entries) => (
    entries.findIndex((entry) => entry.date === slot.date && entry.time === slot.time) === index
  ));
}
