"use client";

import {createContext, useContext, useRef, useState, type Dispatch, type ReactNode, type SetStateAction} from "react";

import {exampleReservations, initialAdminSlots, type DemoSlot} from "@/lib/demo/data";
import {
  firstDemoPaymentId, initialPaymentSettings, paymentFromBooking, seedDemoPayments, setExampleStatus,
  type DemoPayment, type NewDemoPayment, type PaymentSettings, type PaymentStatus,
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
  records: DemoPayment[];
  addPayment: (payment: NewDemoPayment) => string;
  updateStatus: (reference: string, status: PaymentStatus) => void;
} | null>(null);

export function DemoProvider({children, today}: {children: ReactNode; today: string}) {
  const [services, setServices] = useState(seedServices);
  const [slots, setSlots] = useState(() => initialAdminSlots(today));
  const slotSequence = useRef(0);
  const serviceSequence = useRef(0);
  const [settings, setSettings] = useState(initialPaymentSettings);
  const [records, setRecords] = useState(() => seedDemoPayments(today));
  const nextId = useRef(firstDemoPaymentId + records.length);

  function serviceInUse(id: string) {
    return slots.some((slot) => slot.serviceId === id)
      || exampleReservations.some((booking) => booking.serviceId === id)
      // Only bookings made in this tab have the anonymous customer label.
      || records.some((record) => record.serviceId === id && record.customer === null && record.date >= today);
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

  function addPayment(payment: NewDemoPayment) {
    const reference = `DEMO-${nextId.current++}`;
    const record = paymentFromBooking(payment, reference);
    setRecords((items) => [record, ...items]);
    return reference;
  }

  function updateStatus(reference: string, status: PaymentStatus) {
    setRecords((items) => items.map((item) => item.reference === reference ? setExampleStatus(item, status) : item));
  }

  return (
    <DemoContext.Provider value={{
      today, services, saveService, removeService, serviceInUse, slots, setSlots,
      nextSlotId: () => `example-added-${++slotSequence.current}`,
      settings, setSettings, records, addPayment, updateStatus,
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
