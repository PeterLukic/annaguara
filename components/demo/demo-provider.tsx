"use client";

import {createContext, useContext, useRef, useState, type Dispatch, type ReactNode, type SetStateAction} from "react";

import {demoSlotsFor, initialAdminSlots, seedDemoReservations, type DemoReservation, type DemoSlot, type ReservationSelection} from "@/lib/demo/data";
import {
  firstDemoPaymentId, initialPaymentSettings, paymentFromBooking, seedDemoPayments, setExampleStatus,
  type DemoPayment, type PaymentMethod, type PaymentSettings, type PaymentStatus,
} from "@/lib/demo/payments";
import {defaultServiceImage, serviceTextFields, validateServiceDraft} from "@/lib/demo/service-validation";
import {placeService, seedServices, type DemoService, type ServiceDraft} from "@/lib/demo/services";

const DemoContext = createContext<{
  today: string;
  services: DemoService[];
  saveService: (service: ServiceDraft, id?: string) => boolean;
  removeService: (id: string) => boolean;
  serviceInUse: (id: string) => boolean;
  slots: DemoSlot[];
  setSlots: Dispatch<SetStateAction<DemoSlot[]>>;
  nextSlotId: () => string;
  settings: PaymentSettings;
  setSettings: (settings: PaymentSettings) => void;
  reservations: DemoReservation[];
  records: DemoPayment[];
  addReservation: (selection: ReservationSelection, method: PaymentMethod | null) => DemoReservation | null;
  updateStatus: (reference: string, status: PaymentStatus) => void;
} | null>(null);

export function DemoProvider({children, today}: {children: ReactNode; today: string}) {
  const [services, setServices] = useState(seedServices);
  const [slots, setSlots] = useState(() => initialAdminSlots(today));
  const slotSequence = useRef(0);
  const serviceSequence = useRef(0);
  const [settings, setSettings] = useState(initialPaymentSettings);
  const [{reservations, records}, setBookings] = useState(() => ({
    reservations: seedDemoReservations(today), records: seedDemoPayments(today),
  }));
  const nextId = useRef(firstDemoPaymentId + records.length);

  function serviceInUse(id: string) {
    return slots.some((slot) => slot.serviceId === id)
      || reservations.some((reservation) => reservation.serviceId === id && reservation.date >= today);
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

  function addReservation(selection: ReservationSelection, method: PaymentMethod | null) {
    const service = services.find((item) => item.id === selection.serviceId && item.active);
    if (!service || !demoSlotsFor(today, service).some((slot) => slot.date === selection.date && slot.time === selection.time)) return null;

    const requiresPayment = service.priceCents > 0;
    if (requiresPayment && (!method || !settings.methods[method])) return null;

    const reservation: DemoReservation = {
      ...selection, reference: `DEMO-${nextId.current++}`, status: "confirmed",
      serviceName: service.name, priceCents: service.priceCents,
    };
    const payment = requiresPayment && method ? paymentFromBooking(reservation, method) : null;
    setBookings((current) => ({
      reservations: [reservation, ...current.reservations],
      records: payment ? [payment, ...current.records] : current.records,
    }));
    return reservation;
  }

  function updateStatus(reference: string, status: PaymentStatus) {
    setBookings((current) => ({
      ...current,
      records: current.records.map((item) => item.reference === reference ? setExampleStatus(item, status) : item),
    }));
  }

  return (
    <DemoContext.Provider value={{
      today, services, saveService, removeService, serviceInUse, slots, setSlots,
      nextSlotId: () => `example-added-${++slotSequence.current}`,
      settings, setSettings, reservations, records, addReservation, updateStatus,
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
