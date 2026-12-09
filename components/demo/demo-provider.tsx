"use client";

import {createContext, useContext, useRef, useState, type Dispatch, type ReactNode, type SetStateAction} from "react";

import {demoSlotsFor, initialAdminSlots, seedDemoReservations, type DemoReservation, type DemoSlot, type ReservationSelection} from "@/lib/demo/data";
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
  updateStatus: (reference: string, status: PaymentStatus) => void;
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
      meditations, saveMeditation, removeMeditation,
      meditationSales, unlockedMeditationIds, purchaseMeditation, refundMeditation,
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
