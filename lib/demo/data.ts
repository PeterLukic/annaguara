import {BUSINESS_TIME_ZONE} from "@/lib/site";
import {bookingPrice} from "@/lib/demo/capacity";
import {initialServices, type DemoService, type ParticipantTerm, type PricingMode, type ServiceText, type ServiceType} from "@/lib/demo/services";

export type ReservationSelection = Pick<DemoSlot, "serviceId" | "date" | "time"> & {
  slotId: string;
  participantCount: number;
};
export const reservationStatuses = ["pending", "confirmed", "rejected", "cancelled"] as const;
export type ReservationStatus = (typeof reservationStatuses)[number];
export const closureOutcomes = ["retained", "released", "removed", "unavailable"] as const;
export type ClosureOutcome = (typeof closureOutcomes)[number];
export type ReservationStatusHistoryEntry = {
  status: ReservationStatus;
  changedAt: string;
  disposition?: ClosureOutcome | null;
};
export type DemoReservation = ReservationSelection & {
  id?: string;
  reference: string;
  serviceName: ServiceText;
  contact?: {name: string | null; email: string | null; phone: string | null};
  participantTerm: ParticipantTerm;
  unitPriceCents: number;
  totalPriceCents: number;
  pricingMode: PricingMode;
  duration: number;
  status: ReservationStatus;
  history: ReservationStatusHistoryEntry[];
};

export type SlotReservation = Pick<DemoReservation,
  "reference" | "slotId" | "date" | "time" | "duration" | "participantCount" | "participantTerm" | "status">;

export function seedDemoReservations(today: string): DemoReservation[] {
  const [individual, children, growth, harmony, meditation] = initialServices;
  const examples = [
    {reference: "A", slot: "A", days: 2, time: "10:00", service: individual, status: "confirmed", count: 1},
    {reference: "B", slot: "B", days: 4, time: "15:30", service: harmony, status: "pending", count: 1},
    {reference: "C", slot: "C", days: 7, time: "09:30", service: growth, status: "confirmed", count: 9},
    {reference: "D", slot: "D", days: 9, time: "14:00", service: children, status: "rejected", count: 2},
    {reference: "E", slot: "E", days: 10, time: "12:30", service: harmony, status: "cancelled", count: 1},
    {reference: "F", slot: "F", days: -2, time: "11:00", service: individual, status: "confirmed", count: 1},
    {reference: "G", slot: "G", days: 3, time: "10:00", service: children, status: "confirmed", count: 3},
    {reference: "H", slot: "G", days: 3, time: "10:00", service: children, status: "pending", count: 2},
    {reference: "I", slot: "G", days: 3, time: "10:00", service: children, status: "confirmed", count: 4},
    {reference: "J", slot: "C", days: 7, time: "09:30", service: growth, status: "pending", count: 6},
    {reference: "K", slot: "K", days: 5, time: "18:00", service: meditation, status: "pending", count: 3},
    {reference: "L", slot: "L", days: -1, time: "14:00", service: individual, status: "confirmed", count: 1},
  ] as const;

  return examples.map(({reference, slot, days, time, service, status, count}) => ({
    reference, date: addDays(today, days), time, serviceId: service.id,
    slotId: `example-reservation-${slot}`, participantCount: count, participantTerm: service.participantTerm,
    serviceName: service.name, ...bookingPrice(service, count), duration: service.duration, status,
    history: status === "rejected" || status === "cancelled"
      ? [{status: status === "rejected" ? "pending" : "confirmed", changedAt: `${addDays(today, -3)}T08:00:00.000Z`}, {status, changedAt: `${addDays(today, -1)}T08:00:00.000Z`}]
      : [{status, changedAt: `${addDays(today, -3)}T08:00:00.000Z`}],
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

export type DemoSlot = {id: string; date: string; time: string; serviceId: string; capacity: number; duration?: number; version?: string};
export const appointmentStatuses = ["available", "pending", "booked", "partial", "full"] as const;
export type AppointmentStatus = (typeof appointmentStatuses)[number];
export type Appointment = Omit<DemoSlot, "id"> & {
  slotId: string;
  serviceType: ServiceType;
  serviceName: ServiceText;
  duration: number;
  status: AppointmentStatus;
  activeReservations: SlotReservation[];
  occupiedPlaces: number;
  confirmedPlaces: number;
  pendingPlaces: number;
  availablePlaces: number;
  bookable: boolean;
};
type AppointmentTime = Pick<Appointment, "date" | "time" | "duration">;

const businessClock = new Intl.DateTimeFormat("en-CA", {
  timeZone: BUSINESS_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export function localDateTime(now: number) {
  const parts = businessClock.formatToParts(now);
  const part = (key: string) => parts.find((value) => value.type === key)?.value;
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

export function validDateKey(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && dayKey(calendarDate(date)) === date;
}

// Resolve a Ljubljana wall-clock time to an instant, including daylight-saving changes.
// Nonexistent times are invalid; an ambiguous autumn time uses its earlier occurrence.
export function appointmentStart({date, time}: Pick<AppointmentTime, "date" | "time">) {
  if (!validDateKey(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return NaN;
  const local = `${date}T${time}`;
  const wall = Date.parse(`${local}Z`);
  const candidates = [-86400000, 86400000].map((shift) => {
    const probe = wall + shift;
    const offset = Date.parse(`${localDateTime(probe)}Z`) - probe;
    return wall - offset;
  }).filter((candidate) => localDateTime(candidate) === local);
  return candidates.length ? Math.min(...candidates) : NaN;
}

export function appointmentEnd(item: AppointmentTime) {
  return appointmentStart(item) + item.duration * 60000;
}

const businessOffset = new Intl.DateTimeFormat("en-GB", {
  timeZone: BUSINESS_TIME_ZONE, timeZoneName: "longOffset",
});

export function businessTimezoneAbbreviation(instant: number) {
  if (!Number.isFinite(instant)) return undefined;
  const offset = businessOffset.formatToParts(instant).find((part) => part.type === "timeZoneName")?.value;
  // The actual offset comes from the timezone database for this instant.
  if (offset === "GMT+01:00") return "CET";
  if (offset === "GMT+02:00") return "CEST";
  return offset;
}

export function appointmentTimeLabel(item: Pick<AppointmentTime, "date" | "time">) {
  const zone = businessTimezoneAbbreviation(appointmentStart(item));
  return zone ? `${item.time} (${zone})` : item.time;
}

export function appointmentRange(item: AppointmentTime, locale: string) {
  const startInstant = appointmentStart(item);
  const endInstant = appointmentEnd(item);
  if (!Number.isFinite(startInstant) || !Number.isFinite(endInstant)) return item.time;
  const startZone = businessTimezoneAbbreviation(startInstant);
  const endZone = businessTimezoneAbbreviation(endInstant);
  const end = localDateTime(endInstant);
  const endDate = end.slice(0, 10);
  const endTime = end.slice(11);
  const startLabel = startZone && startZone !== endZone ? `${item.time} (${startZone})` : item.time;
  const endLabel = endDate === item.date ? endTime : `${displayDate(endDate, locale)} ${endTime}`;
  return `${startLabel} – ${endLabel}${endZone ? ` (${endZone})` : ""}`;
}

export function businessTimestamp(value: string, locale: string) {
  const instant = Date.parse(value);
  const formatted = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, {
    dateStyle: "medium", timeStyle: "short", timeZone: BUSINESS_TIME_ZONE, hourCycle: "h23",
  }).format(instant);
  const zone = businessTimezoneAbbreviation(instant);
  return zone ? `${formatted} (${zone})` : formatted;
}

export function overlaps(a: AppointmentTime, b: AppointmentTime) {
  return appointmentStart(a) < appointmentEnd(b) && appointmentEnd(a) > appointmentStart(b);
}

export function reservationBlocksSlot(reservation: SlotReservation) {
  return reservation.status === "pending" || reservation.status === "confirmed";
}

export function isActiveReservation(reservation: SlotReservation, now: number) {
  return reservationBlocksSlot(reservation) && appointmentEnd(reservation) > now;
}

export function activeReservationsForSlot(reservations: SlotReservation[], slotId: string, now: number) {
  return reservations.filter((item) => item.slotId === slotId && isActiveReservation(item, now));
}

export function deriveAppointments(slots: DemoSlot[], reservations: SlotReservation[], services: DemoService[], now: number): Appointment[] {
  const appointments: Appointment[] = [];
  for (const {id: slotId, ...slot} of slots) {
    const service = services.find((item) => item.id === slot.serviceId);
    const start = appointmentStart(slot);
    if (!service || !Number.isFinite(start)) continue;
    const activeReservations = activeReservationsForSlot(reservations, slotId, now);
    if (start <= now && !activeReservations.length) continue;
    let pendingPlaces = 0;
    let confirmedPlaces = 0;
    for (const item of activeReservations) {
      if (item.status === "pending") pendingPlaces += item.participantCount;
      else confirmedPlaces += item.participantCount;
    }
    const occupiedPlaces = confirmedPlaces + pendingPlaces;
    const availablePlaces = slot.capacity - occupiedPlaces;
    const status = !occupiedPlaces ? "available" : service.serviceType === "individual"
      ? pendingPlaces ? "pending" : "booked"
      : availablePlaces > 0 ? "partial" : "full";
    appointments.push({
      ...slot, slotId, serviceType: service.serviceType, serviceName: service.name,
      // Everyone joining an occupied slot shares the same original interval.
      duration: activeReservations[0]?.duration ?? slot.duration ?? service.duration,
      activeReservations, occupiedPlaces, confirmedPlaces, pendingPlaces, availablePlaces, status,
      bookable: service.active && start > now && availablePlaces > 0,
    });
  }
  return appointments.sort((a, b) => appointmentStart(a) - appointmentStart(b));
}

export type AppointmentConflict = {kind: "duplicate" | "overlap"; appointment: Appointment};

export function findAppointmentConflict(candidate: AppointmentTime, appointments: Appointment[], excludeSlotId?: string): AppointmentConflict | undefined {
  const others = appointments.filter((item) => item.slotId !== excludeSlotId);
  const identical = others.find((item) => item.date === candidate.date && item.time === candidate.time);
  if (identical) return {kind: "duplicate", appointment: identical};
  const overlapping = others.find((item) => overlaps(candidate, item));
  if (overlapping) return {kind: "overlap", appointment: overlapping};
}

export function serviceDurationConflict(serviceId: string, duration: number, appointments: Appointment[]) {
  // Check available slots using their proposed duration; occupied slots retain the reservation snapshot.
  const updated = appointments.map((item) => item.serviceId === serviceId && item.status === "available"
    ? {...item, duration} : item);
  for (const item of updated) {
    if (item.serviceId !== serviceId || item.status !== "available") continue;
    const conflict = findAppointmentConflict(item, updated, item.slotId);
    if (conflict) return conflict;
  }
}

export function availableDemoSlots(appointments: Appointment[], serviceId: string) {
  return appointments.filter((item) => item.bookable && item.serviceId === serviceId);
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
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, {dateStyle: "long", timeZone: "UTC"}).format(calendarDate(date));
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
      result.push({id: `${service.id}-${date}-${time}`, date, time, serviceId: service.id, capacity: service.defaultCapacity});
    }
  }

  return result;
}

export function initialAdminSlots(today: string) {
  const result: DemoSlot[] = [
    {id: "example-harmony-1030", date: addDays(today, 10), time: "10:30", serviceId: "harmony", capacity: 1},
  ];
  for (const {slotId, date, time, serviceId} of seedDemoReservations(today)) {
    if (result.some((slot) => slot.id === slotId)) continue;
    const service = initialServices.find((item) => item.id === serviceId)!;
    result.push({id: slotId, date, time, serviceId, capacity: service.defaultCapacity});
  }
  for (const service of initialServices) {
    let added = 0;
    for (const slot of demoSlotsFor(today, service)) {
      if (result.some((existing) => overlaps(
        {...slot, duration: service.duration},
        {...existing, duration: initialServices.find((item) => item.id === existing.serviceId)!.duration},
      ))) continue;
      result.push(slot);
      if (++added === 3) break;
    }
  }
  return result;
}
