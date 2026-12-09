"use client";

import {createContext, useContext, useRef, useState, type Dispatch, type ReactNode, type SetStateAction} from "react";

import {exampleReservations, initialAdminSlots, type DemoSlot} from "@/lib/demo/data";
import {
  firstDemoPaymentId, initialPaymentSettings, paymentFromBooking, seedDemoPayments, setExampleStatus,
  type DemoPayment, type NewDemoPayment, type PaymentSettings, type PaymentStatus,
} from "@/lib/demo/payments";
import {placeService, seedServices, type DemoService, type ServiceDraft} from "@/lib/demo/services";

const DemoContext = createContext<{
  today: string;
  services: DemoService[];
  saveService: (service: ServiceDraft, id?: string) => void;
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

  function saveService(service: ServiceDraft, id = `example-service-${++serviceSequence.current}`) {
    setServices((current) => placeService(current, {...service, id}));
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
