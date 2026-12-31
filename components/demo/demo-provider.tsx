"use client";

import {createContext, useContext, useRef, useState, useSyncExternalStore, type ReactNode} from "react";

import {bookingPrice, validCapacity, validParticipantCount} from "@/lib/demo/capacity";
import {
  activeReservationsForSlot, appointmentStart, deriveAppointments, findAppointmentConflict, initialAdminSlots,
  isActiveReservation, seedDemoReservations, serviceDurationConflict, todayInLjubljana,
  type Appointment, type AppointmentConflict, type DemoReservation, type DemoSlot, type SlotReservation, type ReservationSelection, type ReservationStatus,
} from "@/lib/demo/data";
import {meditationCheckoutSchema, type MeditationSale} from "@/lib/demo/meditation-sales";
import {meditationTextFields, validateMeditationDraft} from "@/lib/demo/meditation-validation";
import {defaultMeditationCover, demoMeditations} from "@/lib/demo/meditations";
import {
  applyPaymentAction, firstDemoPaymentId, initialPaymentSettings, paymentAfterClosure, paymentFromBooking, seedDemoPayments,
  type DemoPayment, type PaymentAction, type PaymentMethod, type PaymentSettings,
} from "@/lib/demo/payments";
import {defaultServiceImage, serviceTextFields, validateServiceDraft} from "@/lib/demo/service-validation";
import {initialServices, placeService, type DemoService, type ServiceDraft} from "@/lib/demo/services";
import type {StaffLedger} from "@/lib/reservations/staff-ledger";
import type {Meditation, MeditationDraft} from "@/lib/meditations";

export type ReservationActionResult =
  | {ok: true; status: ReservationStatus; refunded: boolean; disposition: "released" | "removed" | "unavailable" | "retained" | null}
  | {ok: false; reason: "notFound" | "invalidTransition"};

export type SlotDisposition = "release" | "remove";
export type SlotSaveResult =
  | {ok: true}
  | {ok: false; reason: "invalid" | "past" | "occupied" | "notFound" | "invalidCapacity"}
  | {ok: false; reason: "belowOccupancy"; minimum: number}
  | {ok: false; reason: "conflict"; conflict: AppointmentConflict};

const DemoContext = createContext<{
  today: string;
  now: number;
  services: DemoService[];
  persistentServices: boolean;
  persistentAppointments: boolean;
  persistentReservations: boolean;
  catalogUnavailable: boolean;
  saveService: (service: ServiceDraft, id?: string) => boolean;
  checkServiceDuration: (id: string, duration: number) => AppointmentConflict | undefined;
  removeService: (id: string) => boolean;
  serviceInUse: (id: string) => boolean;
  meditations: Meditation[];
  saveMeditation: (draft: MeditationDraft, id?: string) => boolean;
  removeMeditation: (id: string) => boolean;
  meditationSales: MeditationSale[];
  unlockedMeditationIds: ReadonlySet<string>;
  purchaseMeditation: (id: string, priceCents: number, email: string, accepted: boolean) => boolean;
  refundMeditation: (reference: string) => boolean;
  appointments: Appointment[];
  slotReservations: SlotReservation[];
  saveSlot: (slot: DemoSlot) => SlotSaveResult;
  removeSlot: (id: string) => boolean;
  settings: PaymentSettings;
  setSettings: (settings: PaymentSettings) => void;
  reservations: DemoReservation[];
  records: DemoPayment[];
  addReservation: (selection: ReservationSelection, method: PaymentMethod | null) => DemoReservation | null;
  updateReservationStatus: (reference: string, status: ReservationStatus, disposition?: SlotDisposition, confirmedRefundCents?: number) => ReservationActionResult;
  confirmPaymentAction: (reference: string, action: PaymentAction, confirmedAmountCents: number) => boolean;
} | null>(null);

function assignMeditationPositions(items: Meditation[]) {
  return items.map((item, index) => item.displayOrder === index + 1 ? item : {...item, displayOrder: index + 1});
}

function subscribeClock(notify: () => void) {
  const timer = window.setInterval(notify, 1000);
  window.addEventListener("focus", notify);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("focus", notify);
  };
}

function currentMinute() {
  return Math.floor(Date.now() / 60000) * 60000;
}

function useDemoStore(seedDate: string) {
  const now = useSyncExternalStore(subscribeClock, currentMinute, () => appointmentStart({date: seedDate, time: "00:00"}));
  const today = todayInLjubljana(new Date(now));
  const [services, setServices] = useState(initialServices);
  const servicesRef = useRef(services);
  const [meditations, setMeditations] = useState(() => assignMeditationPositions([...demoMeditations].sort((a, b) => a.displayOrder - b.displayOrder)));
  const [meditationSales, setMeditationSales] = useState<MeditationSale[]>([]);
  const unlockedMeditationIds = new Set(meditationSales.filter((sale) => sale.status === "paid").map((sale) => sale.meditationId));
  const slotSequenceRef = useRef(0);
  const serviceSequenceRef = useRef(0);
  const meditationSequenceRef = useRef(0);
  const meditationSaleSequenceRef = useRef(0);
  const [settings, setSettings] = useState(initialPaymentSettings);
  const [bookings, setBookings] = useState(() => ({
    slots: initialAdminSlots(seedDate),
    reservations: seedDemoReservations(seedDate), records: seedDemoPayments(seedDate),
  }));
  const bookingsRef = useRef(bookings);
  const nextIdRef = useRef(firstDemoPaymentId + bookings.records.filter((payment) => /^DEMO-\d+$/.test(payment.reference)).length);
  return {today, now, services, setServices, servicesRef, meditations, setMeditations, meditationSales, setMeditationSales,
    unlockedMeditationIds, slotSequenceRef, serviceSequenceRef, meditationSequenceRef, meditationSaleSequenceRef, settings, setSettings,
    bookings, setBookings, bookingsRef, nextIdRef};
}

const SharedDemo = createContext<ReturnType<typeof useDemoStore> | null>(null);

export function DemoProvider({children, today}: {children: ReactNode; today: string}) {
  const store = useDemoStore(today);
  return <SharedDemo.Provider value={store}>{children}</SharedDemo.Provider>;
}

// Both route groups share the same in-tab booking ledger, with a catalog scoped to the viewer.
export function ServiceScope({children, catalog: scopedCatalog, databaseSlots, staffLedger, unavailable = false}: {
  children: ReactNode; catalog?: DemoService[]; databaseSlots?: DemoSlot[]; staffLedger?: StaffLedger; unavailable?: boolean;
}) {
  const outer = useContext(DemoContext);
  const catalog = scopedCatalog ?? (outer?.persistentServices ? outer.services : undefined);
  const store = useContext(SharedDemo);
  if (!store) throw new Error("Missing demo store");
  const {today, now: clock, setServices, servicesRef, meditations, setMeditations, meditationSales, setMeditationSales,
    unlockedMeditationIds, slotSequenceRef, serviceSequenceRef, meditationSequenceRef, meditationSaleSequenceRef, settings, setSettings,
    bookings, setBookings, bookingsRef, nextIdRef} = store;
  // The shared demo clock hydrates from midnight. Staff history starts at the actual read time.
  const now = Math.max(clock, staffLedger?.asOf ?? 0);
  const services = catalog ?? store.services;
  const currentServices = () => catalog ?? servicesRef.current;
  const {slots} = bookings;
  const {reservations, records} = staffLedger ?? bookings;
  const occupancy = staffLedger?.slotReservations ?? staffLedger?.reservations ?? (databaseSlots ? [] : reservations);
  const appointments = deriveAppointments(databaseSlots ?? slots, occupancy, services, now);

  function commitBookings(next: typeof bookings) {
    bookingsRef.current = next;
    setBookings(next);
  }

  function serviceInUse(id: string) {
    if (catalog && initialServices.some(service => service.id === id)) return true;
    if (databaseSlots) return appointments.some(item => item.serviceId === id);
    const current = bookingsRef.current;
    return current.slots.some((slot) => slot.serviceId === id && appointmentStart(slot) > Date.now())
      || current.reservations.some((reservation) => reservation.serviceId === id && isActiveReservation(reservation, Date.now()));
  }

  function checkServiceDuration(id: string, duration: number) {
    const current = bookingsRef.current;
    if (databaseSlots) return serviceDurationConflict(id, duration, appointments);
    return serviceDurationConflict(id, duration, deriveAppointments(current.slots, current.reservations, currentServices(), Date.now()));
  }

  function saveService(draft: ServiceDraft, id?: string) {
    if (catalog || Object.keys(validateServiceDraft(draft)).length) return false;
    const existing = servicesRef.current.find((service) => service.id === id);
    if (id && !existing) return false;
    if (existing && existing.serviceType !== draft.serviceType && serviceInUse(existing.id)) return false;
    if (existing && existing.duration !== draft.duration && checkServiceDuration(existing.id, draft.duration)) return false;

    const serviceId = id ?? `example-service-${++serviceSequenceRef.current}`;
    const cleaned = {...draft};
    for (const field of serviceTextFields) {
      cleaned[field] = {sl: draft[field].sl.trim(), en: draft[field].en.trim()};
    }

    const current = servicesRef.current;
    const next = placeService(current, {
      ...cleaned,
      id: serviceId,
      image: draft.image?.trim() || existing?.image || defaultServiceImage,
      active: draft.active ?? existing?.active ?? true,
      order: draft.order ?? existing?.order ?? current.length + 1,
    });
    servicesRef.current = next;
    setServices(next);
    return true;
  }

  function removeService(id: string) {
    if (catalog || serviceInUse(id)) return false;
    const next = servicesRef.current.filter((service) => service.id !== id).map((service, index) => (
      service.order === index + 1 ? service : {...service, order: index + 1}
    ));
    servicesRef.current = next;
    setServices(next);
    return true;
  }

  function saveMeditation(draft: MeditationDraft, id?: string) {
    const existing = meditations.find((item) => item.id === id);
    if (id && !existing) return false;
    const lastOrder = existing ? meditations.length : meditations.length + 1;
    if (Object.keys(validateMeditationDraft(draft, lastOrder)).length) return false;

    const item: Meditation = {
      ...draft,
      id: id ?? `demo-meditation-${++meditationSequenceRef.current}`,
      cover: draft.cover ?? existing?.cover ?? defaultMeditationCover,
      audio: draft.audio ?? existing?.audio,
    };
    for (const field of meditationTextFields) {
      item[field] = {sl: draft[field].sl.trim(), en: draft[field].en.trim()};
    }

    setMeditations((current) => {
      const next = current.filter((entry) => entry.id !== item.id);
      next.splice(item.displayOrder - 1, 0, item);
      return assignMeditationPositions(next);
    });
    return true;
  }

  function removeMeditation(id: string) {
    if (!meditations.some((item) => item.id === id)) return false;
    setMeditations((current) => assignMeditationPositions(current.filter((item) => item.id !== id)));
    return true;
  }

  function purchaseMeditation(id: string, priceCents: number, email: string, accepted: boolean) {
    const checkout = meditationCheckoutSchema.safeParse({email, accepted});
    const item = meditations.find((meditation) => meditation.id === id && meditation.active);
    if (!checkout.success || !item || item.priceCents <= 0 || item.priceCents !== priceCents) return false;
    if (unlockedMeditationIds.has(id)) return true;

    const sale: MeditationSale = {
      reference: `MED-DEMO-${++meditationSaleSequenceRef.current}`,
      meditationId: id,
      title: {...item.title},
      email: checkout.data.email,
      purchasedAt: Date.now(),
      priceCents: item.priceCents,
      status: "paid",
    };
    setMeditationSales((current) => current.some((existing) => existing.meditationId === id && existing.status === "paid")
      ? current
      : [sale, ...current]);
    return true;
  }

  function refundMeditation(reference: string) {
    if (!meditationSales.some((sale) => sale.reference === reference && sale.status === "paid")) return false;
    setMeditationSales((current) => current.map((sale) => sale.reference === reference && sale.status === "paid"
      ? {...sale, status: "refunded"}
      : sale));
    return true;
  }

  function saveSlot(draft: DemoSlot): SlotSaveResult {
    if (databaseSlots) return {ok: false, reason: "invalid"};
    const current = bookingsRef.current;
    const time = Date.now();
    const existing = current.slots.find((item) => item.id === draft.id);
    if (draft.id && !existing) return {ok: false, reason: "notFound"};
    const service = currentServices().find((item) => item.id === draft.serviceId && (item.active || existing?.serviceId === item.id));
    const start = appointmentStart(draft);
    if (!service || !Number.isFinite(start)) return {ok: false, reason: "invalid"};
    const schedule = deriveAppointments(current.slots, current.reservations, currentServices(), time);
    const appointment = schedule.find((item) => item.slotId === draft.id);
    if (!validCapacity(service.serviceType, draft.capacity)) return {ok: false, reason: "invalidCapacity"};
    if (appointment?.occupiedPlaces) {
      if (appointment.serviceType !== "group" || appointment.serviceId !== draft.serviceId
        || appointment.date !== draft.date || appointment.time !== draft.time) return {ok: false, reason: "occupied"};
      if (draft.capacity < appointment.occupiedPlaces) return {ok: false, reason: "belowOccupancy", minimum: appointment.occupiedPlaces};
    } else {
      if (start <= time || (existing && appointmentStart(existing) <= time)) return {ok: false, reason: "past"};
      const conflict = findAppointmentConflict({...draft, duration: service.duration}, schedule, existing?.id);
      if (conflict) return {ok: false, reason: "conflict", conflict};
    }
    const slot = {...draft, id: existing?.id ?? `example-added-${++slotSequenceRef.current}`};
    commitBookings({...current, slots: existing ? current.slots.map((item) => item.id === slot.id ? slot : item) : [...current.slots, slot]});
    return {ok: true};
  }

  function removeSlot(id: string) {
    if (databaseSlots) return false;
    const current = bookingsRef.current;
    const slot = current.slots.find((item) => item.id === id);
    if (!slot || activeReservationsForSlot(current.reservations, id, Date.now()).length) return false;
    commitBookings({...current, slots: current.slots.filter((item) => item.id !== id)});
    return true;
  }

  function addReservation(selection: ReservationSelection, method: PaymentMethod | null) {
    if (staffLedger) return null;
    const current = bookingsRef.current;
    const time = Date.now();
    const service = currentServices().find((item) => item.id === selection.serviceId && item.active);
    const schedule = deriveAppointments(databaseSlots ?? current.slots, databaseSlots ? [] : current.reservations, currentServices(), time);
    const slot = schedule.find((item) => item.slotId === selection.slotId);
    if (!service || !slot?.bookable || slot.serviceId !== service.id || slot.date !== selection.date || slot.time !== selection.time) return null;
    const {participantCount} = selection;
    if (!validParticipantCount(service.serviceType, participantCount, slot.availablePlaces)) return null;
    if (findAppointmentConflict(slot, schedule, slot.slotId)) return null;

    const price = bookingPrice(service, participantCount);
    const requiresPayment = price.totalPriceCents > 0;
    if (requiresPayment && (!method || !settings.methods[method])) return null;

    const snapshot = {
      slotId: databaseSlots ? `preview-${slot.slotId}` : slot.slotId, date: slot.date, time: slot.time, serviceId: service.id,
      participantCount, participantTerm: service.participantTerm, ...price,
      reference: `DEMO-${nextIdRef.current++}`,
      serviceName: {...service.name}, duration: slot.duration,
    };
    const changedAt = new Date(time).toISOString();
    const payment = requiresPayment && method ? paymentFromBooking(snapshot, method, changedAt) : null;
    const status: ReservationStatus = payment?.status === "paid" ? "confirmed" : "pending";
    const reservation: DemoReservation = {...snapshot, status, history: [{status, changedAt}]};
    commitBookings({
      ...current,
      reservations: [reservation, ...current.reservations],
      records: payment ? [payment, ...current.records] : current.records,
    });
    return reservation;
  }

  function updateReservationStatus(
    reference: string, status: ReservationStatus, disposition: SlotDisposition = "release", confirmedRefundCents = 0,
  ): ReservationActionResult {
    if (staffLedger) return {ok: false, reason: "invalidTransition"};
    const current = bookingsRef.current;
    const reservation = current.reservations.find((item) => item.reference === reference);
    if (!reservation) return {ok: false, reason: "notFound"};

    const allowed = reservation.status === "pending"
      ? status === "confirmed" || status === "rejected"
      : reservation.status === "confirmed" && status === "cancelled";
    const time = Date.now();
    if (!allowed || !isActiveReservation(reservation, time)) return {ok: false, reason: "invalidTransition"};

    const changedAt = new Date(time).toISOString();
    const nextReservation: DemoReservation = {
      ...reservation,
      status,
      history: [...reservation.history, {status, changedAt}],
    };
    const nextReservations = current.reservations.map((item) => item.reference === reference ? nextReservation : item);
    let nextRecords = current.records;
    let refunded = false;
    if (status !== "confirmed" && reservation.totalPriceCents > 0) {
      const payment = current.records.find((item) => item.reference === reference);
      const next = payment && paymentAfterClosure(payment, nextReservation, confirmedRefundCents, changedAt);
      if (!next) return {ok: false, reason: "invalidTransition"};
      refunded = next !== payment && next.status === "refunded";
      nextRecords = current.records.map((item) => item === payment ? next : item);
    }
    let nextSlots = current.slots;
    let outcome: "released" | "removed" | "unavailable" | "retained" | null = null;
    if (status !== "confirmed" && activeReservationsForSlot(nextReservations, reservation.slotId, time).length) {
      // Even a stale remove request must leave the other customers' interval intact.
      if (disposition === "remove") return {ok: false, reason: "invalidTransition"};
      outcome = "retained";
    } else if (status !== "confirmed") {
      const slot = current.slots.find((item) => item.id === reservation.slotId);
      const service = currentServices().find((item) => item.id === slot?.serviceId);
      const canRelease = slot && service && appointmentStart(slot) > time
        && !findAppointmentConflict({...slot, duration: service.duration}, deriveAppointments(current.slots, nextReservations, currentServices(), time), slot.id);
      if (disposition === "remove" || !canRelease) {
        nextSlots = current.slots.filter((item) => item.id !== reservation.slotId);
        outcome = disposition === "remove" ? "removed" : "unavailable";
      } else {
        outcome = "released";
      }
    }
    commitBookings({
      slots: nextSlots,
      reservations: nextReservations,
      records: nextRecords,
    });
    return {ok: true, status, refunded, disposition: outcome};
  }

  function confirmPaymentAction(reference: string, action: PaymentAction, confirmedAmountCents: number) {
    if (staffLedger) return false;
    const current = bookingsRef.current;
    const payment = current.records.find((item) => item.reference === reference);
    if (!payment) return false;
    const reservation = current.reservations.find((item) => item.reference === reference);
    const next = applyPaymentAction(payment, reservation, action, confirmedAmountCents, new Date().toISOString());
    if (!next) return false;
    commitBookings({
      ...current,
      records: current.records.map((item) => item.reference === reference ? next : item),
    });
    return true;
  }

  return (
    <DemoContext.Provider value={{
      today, now, services, persistentServices: !!catalog, persistentAppointments: databaseSlots !== undefined, persistentReservations: !!staffLedger, catalogUnavailable: unavailable || !!outer?.catalogUnavailable, saveService, checkServiceDuration, removeService, serviceInUse, appointments, slotReservations: staffLedger?.slotReservations ?? reservations, saveSlot, removeSlot,
      meditations, saveMeditation, removeMeditation,
      meditationSales, unlockedMeditationIds, purchaseMeditation, refundMeditation,
      settings, setSettings, reservations, records, addReservation, updateReservationStatus, confirmPaymentAction,
    }}>
      {children}
    </DemoContext.Provider>
  );
}

export function useDemo() {
  const context = useContext(DemoContext);
  if (!context) throw new Error("Missing demo state");
  return context;
}
