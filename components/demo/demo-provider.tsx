"use client";

import {createContext, useContext, useRef, useState, useSyncExternalStore, type ReactNode} from "react";

import {
  appointmentStart, blockingReservationForSlot, deriveAppointments, findAppointmentConflict, initialAdminSlots,
  isActiveReservation, reservationBlocksSlot, seedDemoReservations, serviceDurationConflict, todayInLjubljana,
  type Appointment, type AppointmentConflict, type DemoReservation, type DemoSlot, type ReservationSelection, type ReservationStatus,
} from "@/lib/demo/data";
import {meditationCheckoutSchema, type MeditationSale} from "@/lib/demo/meditation-sales";
import {meditationTextFields, validateMeditationDraft} from "@/lib/demo/meditation-validation";
import {defaultMeditationCover, demoMeditations} from "@/lib/demo/meditations";
import {
  firstDemoPaymentId, initialPaymentSettings, paymentFromBooking, seedDemoPayments, setExampleStatus,
  type DemoPayment, type PaymentMethod, type PaymentSettings, type PaymentStatus,
} from "@/lib/demo/payments";
import {defaultServiceImage, serviceTextFields, validateServiceDraft} from "@/lib/demo/service-validation";
import {placeService, seedServices, type DemoService, type ServiceDraft} from "@/lib/demo/services";
import type {Meditation, MeditationDraft} from "@/lib/meditations";

export type ReservationActionResult =
  | {ok: true; status: ReservationStatus; refunded: boolean; disposition: "released" | "removed" | "unavailable" | null}
  | {ok: false; reason: "notFound" | "invalidTransition"};

export type SlotDisposition = "release" | "remove";
export type SlotSaveResult = {ok: true} | {ok: false; reason: "invalid" | "past" | "occupied" | "notFound"} | {ok: false; reason: "conflict"; conflict: AppointmentConflict};

const DemoContext = createContext<{
  today: string;
  now: number;
  services: DemoService[];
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
  saveSlot: (slot: DemoSlot) => SlotSaveResult;
  removeSlot: (id: string) => boolean;
  settings: PaymentSettings;
  setSettings: (settings: PaymentSettings) => void;
  reservations: DemoReservation[];
  records: DemoPayment[];
  addReservation: (selection: ReservationSelection, method: PaymentMethod | null) => DemoReservation | null;
  updateReservationStatus: (reference: string, status: ReservationStatus, disposition?: SlotDisposition) => ReservationActionResult;
  updateStatus: (reference: string, status: PaymentStatus) => boolean;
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

export function DemoProvider({children, today: seedDate}: {children: ReactNode; today: string}) {
  const now = useSyncExternalStore(subscribeClock, currentMinute, () => appointmentStart({date: seedDate, time: "00:00"}));
  const today = todayInLjubljana(new Date(now));
  const [services, setServices] = useState(seedServices);
  const servicesRef = useRef(services);
  const [meditations, setMeditations] = useState(() => assignMeditationPositions([...demoMeditations].sort((a, b) => a.displayOrder - b.displayOrder)));
  const [meditationSales, setMeditationSales] = useState<MeditationSale[]>([]);
  const unlockedMeditationIds = new Set(meditationSales.filter((sale) => sale.status === "paid").map((sale) => sale.meditationId));
  const slotSequence = useRef(0);
  const serviceSequence = useRef(0);
  const meditationSequence = useRef(0);
  const meditationSaleSequence = useRef(0);
  const [settings, setSettings] = useState(initialPaymentSettings);
  const [bookings, setBookings] = useState(() => ({
    slots: initialAdminSlots(seedDate),
    reservations: seedDemoReservations(seedDate), records: seedDemoPayments(seedDate),
  }));
  const bookingsRef = useRef(bookings);
  const {slots, reservations, records} = bookings;
  const appointments = deriveAppointments(slots, reservations, services, now);
  const nextId = useRef(firstDemoPaymentId + records.filter((payment) => /^DEMO-\d+$/.test(payment.reference)).length);

  function commitBookings(next: typeof bookings) {
    bookingsRef.current = next;
    setBookings(next);
  }

  function serviceInUse(id: string) {
    const current = bookingsRef.current;
    return current.slots.some((slot) => slot.serviceId === id && appointmentStart(slot) > Date.now())
      || current.reservations.some((reservation) => reservation.serviceId === id && isActiveReservation(reservation, Date.now()));
  }

  function checkServiceDuration(id: string, duration: number) {
    const current = bookingsRef.current;
    return serviceDurationConflict(id, duration, deriveAppointments(current.slots, current.reservations, servicesRef.current, Date.now()));
  }

  function saveService(draft: ServiceDraft, id?: string) {
    if (Object.keys(validateServiceDraft(draft)).length) return false;
    const existing = servicesRef.current.find((service) => service.id === id);
    if (id && !existing) return false;
    if (existing && existing.duration !== draft.duration && checkServiceDuration(existing.id, draft.duration)) return false;

    const serviceId = id ?? `example-service-${++serviceSequence.current}`;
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
    if (serviceInUse(id)) return false;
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
      id: id ?? `demo-meditation-${++meditationSequence.current}`,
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
      reference: `MED-DEMO-${++meditationSaleSequence.current}`,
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
    const current = bookingsRef.current;
    const time = Date.now();
    const existing = current.slots.find((item) => item.id === draft.id);
    if (draft.id && !existing) return {ok: false, reason: "notFound"};
    if (existing && blockingReservationForSlot(current.reservations, existing, time)) return {ok: false, reason: "occupied"};
    const service = servicesRef.current.find((item) => item.id === draft.serviceId && (item.active || existing?.serviceId === item.id));
    const start = appointmentStart(draft);
    if (!service || !Number.isFinite(start)) return {ok: false, reason: "invalid"};
    if (start <= time) return {ok: false, reason: "past"};
    const schedule = deriveAppointments(current.slots, current.reservations, servicesRef.current, time);
    const conflict = findAppointmentConflict({...draft, duration: service.duration}, schedule, existing?.id);
    if (conflict) return {ok: false, reason: "conflict", conflict};
    const slot = {...draft, id: existing?.id ?? `example-added-${++slotSequence.current}`};
    commitBookings({...current, slots: existing ? current.slots.map((item) => item.id === slot.id ? slot : item) : [...current.slots, slot]});
    return {ok: true};
  }

  function removeSlot(id: string) {
    const current = bookingsRef.current;
    const slot = current.slots.find((item) => item.id === id);
    if (!slot || blockingReservationForSlot(current.reservations, slot, Date.now())) return false;
    commitBookings({...current, slots: current.slots.filter((item) => item.id !== id)});
    return true;
  }

  function addReservation(selection: ReservationSelection, method: PaymentMethod | null) {
    const current = bookingsRef.current;
    const time = Date.now();
    const service = servicesRef.current.find((item) => item.id === selection.serviceId && item.active);
    const slot = current.slots.find((item) => (
      item.serviceId === selection.serviceId && item.date === selection.date && item.time === selection.time
    ));
    if (!service || !slot || !(appointmentStart(slot) > time) || blockingReservationForSlot(current.reservations, slot, time)) return null;
    const schedule = deriveAppointments(current.slots, current.reservations, servicesRef.current, time);
    if (findAppointmentConflict({...selection, duration: service.duration}, schedule, slot.id)) return null;

    const requiresPayment = service.priceCents > 0;
    if (requiresPayment && (!method || !settings.methods[method])) return null;

    const status: ReservationStatus = requiresPayment && method === "card" ? "confirmed" : "pending";
    const reservation: DemoReservation = {
      ...selection, slotId: slot.id, reference: `DEMO-${nextId.current++}`, status,
      serviceName: {...service.name}, priceCents: service.priceCents, duration: service.duration,
      history: [{status, changedAt: new Date().toISOString()}],
    };
    const payment = requiresPayment && method ? paymentFromBooking(reservation, method) : null;
    commitBookings({
      ...current,
      reservations: [reservation, ...current.reservations],
      records: payment ? [payment, ...current.records] : current.records,
    });
    return reservation;
  }

  function updateReservationStatus(reference: string, status: ReservationStatus, disposition: SlotDisposition = "release"): ReservationActionResult {
    const current = bookingsRef.current;
    const reservation = current.reservations.find((item) => item.reference === reference);
    if (!reservation) return {ok: false, reason: "notFound"};

    const allowed = reservation.status === "pending"
      ? status === "confirmed" || status === "rejected"
      : reservation.status === "confirmed" && status === "cancelled";
    const time = Date.now();
    if (!allowed || !isActiveReservation(reservation, time)) return {ok: false, reason: "invalidTransition"};

    const changedAt = new Date().toISOString();
    let refunded = false;
    const nextRecords = current.records.map((payment) => {
      if (status === "confirmed" || payment.reference !== reference || payment.status !== "paid") return payment;
      const next = setExampleStatus(payment, "refunded", changedAt);
      refunded = next !== payment;
      return next;
    });
    const nextReservation: DemoReservation = {
      ...reservation,
      status,
      history: [...reservation.history, {status, changedAt}],
    };
    const nextReservations = current.reservations.map((item) => item.reference === reference ? nextReservation : item);
    let nextSlots = current.slots;
    let outcome: "released" | "removed" | "unavailable" | null = null;
    if (status !== "confirmed") {
      const slot = current.slots.find((item) => item.id === reservation.slotId);
      const service = servicesRef.current.find((item) => item.id === slot?.serviceId);
      const canRelease = slot && service && appointmentStart(slot) > time
        && !findAppointmentConflict({...slot, duration: service.duration}, deriveAppointments(current.slots, nextReservations, servicesRef.current, time), slot.id);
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

  function updateStatus(reference: string, status: PaymentStatus) {
    const current = bookingsRef.current;
    const payment = current.records.find((item) => item.reference === reference);
    if (!payment) return false;
    const reservation = current.reservations.find((item) => item.reference === reference);
    if (reservation && !reservationBlocksSlot(reservation) && status !== "refunded") return false;
    const next = setExampleStatus(payment, status);
    if (next === payment) return false;
    commitBookings({
      ...current,
      records: current.records.map((item) => item.reference === reference ? next : item),
    });
    return true;
  }

  return (
    <DemoContext.Provider value={{
      today, now, services, saveService, checkServiceDuration, removeService, serviceInUse, appointments, saveSlot, removeSlot,
      meditations, saveMeditation, removeMeditation,
      meditationSales, unlockedMeditationIds, purchaseMeditation, refundMeditation,
      settings, setSettings, reservations, records, addReservation, updateReservationStatus, updateStatus,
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
