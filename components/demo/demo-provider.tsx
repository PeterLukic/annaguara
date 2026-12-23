"use client";

import {createContext, useContext, useRef, useState, type Dispatch, type ReactNode, type SetStateAction} from "react";

import {
  blockingReservationForSlot, initialAdminSlots, reservationBlocksSlot, seedDemoReservations,
  type DemoReservation, type DemoSlot, type ReservationSelection, type ReservationStatus,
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
  | {ok: true; status: ReservationStatus; refunded: boolean}
  | {ok: false; reason: "notFound" | "invalidTransition"};

const DemoContext = createContext<{
  today: string;
  services: DemoService[];
  saveService: (service: ServiceDraft, id?: string) => boolean;
  removeService: (id: string) => boolean;
  serviceInUse: (id: string) => boolean;
  meditations: Meditation[];
  saveMeditation: (draft: MeditationDraft, id?: string) => boolean;
  removeMeditation: (id: string) => boolean;
  meditationSales: MeditationSale[];
  unlockedMeditationIds: ReadonlySet<string>;
  purchaseMeditation: (id: string, priceCents: number, email: string, accepted: boolean) => boolean;
  refundMeditation: (reference: string) => boolean;
  slots: DemoSlot[];
  setSlots: Dispatch<SetStateAction<DemoSlot[]>>;
  nextSlotId: () => string;
  settings: PaymentSettings;
  setSettings: (settings: PaymentSettings) => void;
  reservations: DemoReservation[];
  records: DemoPayment[];
  addReservation: (selection: ReservationSelection, method: PaymentMethod | null) => DemoReservation | null;
  updateReservationStatus: (reference: string, status: ReservationStatus) => ReservationActionResult;
  updateStatus: (reference: string, status: PaymentStatus) => boolean;
} | null>(null);

function assignMeditationPositions(items: Meditation[]) {
  return items.map((item, index) => item.displayOrder === index + 1 ? item : {...item, displayOrder: index + 1});
}

export function DemoProvider({children, today}: {children: ReactNode; today: string}) {
  const [services, setServices] = useState(seedServices);
  const [meditations, setMeditations] = useState(() => assignMeditationPositions([...demoMeditations].sort((a, b) => a.displayOrder - b.displayOrder)));
  const [meditationSales, setMeditationSales] = useState<MeditationSale[]>([]);
  const unlockedMeditationIds = new Set(meditationSales.filter((sale) => sale.status === "paid").map((sale) => sale.meditationId));
  const [slots, setSlots] = useState(() => initialAdminSlots(today));
  const slotSequence = useRef(0);
  const serviceSequence = useRef(0);
  const meditationSequence = useRef(0);
  const meditationSaleSequence = useRef(0);
  const [settings, setSettings] = useState(initialPaymentSettings);
  const [bookings, setBookings] = useState(() => ({
    reservations: seedDemoReservations(today), records: seedDemoPayments(today),
  }));
  const bookingsRef = useRef(bookings);
  const {reservations, records} = bookings;
  const nextId = useRef(firstDemoPaymentId + records.length);

  function commitBookings(next: typeof bookings) {
    bookingsRef.current = next;
    setBookings(next);
  }

  function serviceInUse(id: string) {
    return slots.some((slot) => slot.serviceId === id)
      || reservations.some((reservation) => reservation.serviceId === id && reservation.date >= today && reservationBlocksSlot(reservation));
  }

  function saveService(draft: ServiceDraft, id?: string) {
    if (Object.keys(validateServiceDraft(draft)).length) return false;
    const existing = services.find((service) => service.id === id);
    if (id && !existing) return false;

    const serviceId = id ?? `example-service-${++serviceSequence.current}`;
    const cleaned = {...draft};
    for (const field of serviceTextFields) {
      cleaned[field] = {sl: draft[field].sl.trim(), en: draft[field].en.trim()};
    }

    setServices((current) => placeService(current, {
      ...cleaned,
      id: serviceId,
      image: draft.image?.trim() || existing?.image || defaultServiceImage,
      active: draft.active ?? existing?.active ?? true,
      order: draft.order ?? existing?.order ?? current.length + 1,
    }));
    return true;
  }

  function removeService(id: string) {
    if (serviceInUse(id)) return false;
    setServices((current) => current.filter((service) => service.id !== id).map((service, index) => (
      service.order === index + 1 ? service : {...service, order: index + 1}
    )));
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

  function addReservation(selection: ReservationSelection, method: PaymentMethod | null) {
    const service = services.find((item) => item.id === selection.serviceId && item.active);
    const slot = slots.find((item) => (
      item.serviceId === selection.serviceId && item.date === selection.date && item.time === selection.time
    ));
    const current = bookingsRef.current;
    if (!service || !slot || selection.date < today || blockingReservationForSlot(current.reservations, selection)) return null;

    const requiresPayment = service.priceCents > 0;
    if (requiresPayment && (!method || !settings.methods[method])) return null;

    const status: ReservationStatus = requiresPayment && method === "card" ? "confirmed" : "pending";
    const reservation: DemoReservation = {
      ...selection, reference: `DEMO-${nextId.current++}`, status,
      serviceName: service.name, priceCents: service.priceCents,
      history: [{status, changedAt: new Date().toISOString()}],
    };
    const payment = requiresPayment && method ? paymentFromBooking(reservation, method) : null;
    commitBookings({
      reservations: [reservation, ...current.reservations],
      records: payment ? [payment, ...current.records] : current.records,
    });
    return reservation;
  }

  function updateReservationStatus(reference: string, status: ReservationStatus): ReservationActionResult {
    const current = bookingsRef.current;
    const reservation = current.reservations.find((item) => item.reference === reference);
    if (!reservation) return {ok: false, reason: "notFound"};

    const allowed = reservation.status === "pending"
      ? status === "confirmed" || status === "rejected"
      : reservation.status === "confirmed" && status === "cancelled";
    if (!allowed) return {ok: false, reason: "invalidTransition"};

    const changedAt = new Date().toISOString();
    let refunded = false;
    const nextRecords = current.records.map((payment) => {
      if (status !== "cancelled" || payment.reference !== reference || payment.status !== "paid") return payment;
      const next = setExampleStatus(payment, "refunded", changedAt);
      refunded = next !== payment;
      return next;
    });
    const nextReservation: DemoReservation = {
      ...reservation,
      status,
      history: [...reservation.history, {status, changedAt}],
    };
    commitBookings({
      reservations: current.reservations.map((item) => item.reference === reference ? nextReservation : item),
      records: nextRecords,
    });
    return {ok: true, status, refunded};
  }

  function updateStatus(reference: string, status: PaymentStatus) {
    const current = bookingsRef.current;
    const payment = current.records.find((item) => item.reference === reference);
    if (!payment) return false;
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
      today, services, saveService, removeService, serviceInUse, slots, setSlots,
      meditations, saveMeditation, removeMeditation,
      meditationSales, unlockedMeditationIds, purchaseMeditation, refundMeditation,
      nextSlotId: () => `example-added-${++slotSequence.current}`,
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
