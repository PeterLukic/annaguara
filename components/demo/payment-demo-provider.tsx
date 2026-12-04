"use client";

import {createContext, useContext, useRef, useState, type ReactNode} from "react";

import {
  firstDemoPaymentId, initialPaymentSettings, paymentFromBooking, seedDemoPayments, setExampleStatus,
  type DemoPayment, type NewDemoPayment, type PaymentSettings, type PaymentStatus,
} from "@/lib/demo/payments";

const PaymentContext = createContext<{
  settings: PaymentSettings;
  setSettings: (settings: PaymentSettings) => void;
  records: DemoPayment[];
  addPayment: (payment: NewDemoPayment) => string;
  updateStatus: (reference: string, status: PaymentStatus) => void;
} | null>(null);

export function PaymentDemoProvider({children, today}: {children: ReactNode; today: string}) {
  const [settings, setSettings] = useState(initialPaymentSettings);
  const [records, setRecords] = useState(() => seedDemoPayments(today));
  const nextId = useRef(firstDemoPaymentId + records.length);

  function addPayment(payment: NewDemoPayment) {
    const reference = `DEMO-${nextId.current++}`;
    const record = paymentFromBooking(payment, reference);
    setRecords((items) => [record, ...items]);
    return reference;
  }

  function updateStatus(reference: string, status: PaymentStatus) {
    setRecords((items) => items.map((item) => item.reference === reference ? setExampleStatus(item, status) : item));
  }

  return <PaymentContext.Provider value={{settings, setSettings, records, addPayment, updateStatus}}>{children}</PaymentContext.Provider>;
}

export function usePaymentDemo() {
  const context = useContext(PaymentContext);
  if (!context) throw new Error("Missing payment demo state");
  return context;
}
