"use client";

import {Banknote, CalendarDays, CircleCheck, Clock3, RotateCcw, X} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";
import {useEffect, useRef, useState} from "react";

import {useDemo} from "@/components/demo/demo-provider";
import {buttonStyles} from "@/components/ui/button-styles";
import {SelectField} from "@/components/ui/select-field";
import {Link} from "@/i18n/navigation";
import {appointmentTimeLabel, businessTimestamp, displayDate} from "@/lib/demo/data";
import {euros, paymentMethods, paymentMetrics, paymentStatuses, type DemoPayment, type PaymentStatus} from "@/lib/demo/payments";

const statusColors: Record<PaymentStatus, string> = {
  pending: "bg-[#f3e5d2] text-[#65462f]",
  paid: "bg-[#e6ebdf] text-[#395136]",
  unpaid: "bg-[#f8e6df] text-[#782f24]",
  refunded: "bg-[#e9e9ef] text-[#4c4a61]",
  cancelled: "bg-[#f0ece8] text-[#594b42]",
};

function StatusBadge({status}: {status: PaymentStatus}) {
  const t = useTranslations("Payments");
  return <span className={`inline-block rounded-full px-3 py-1 text-sm font-medium ${statusColors[status]}`}>{t(status)}</span>;
}

export function DemoPayments() {
  const {records, reservations, updateStatus} = useDemo();
  const t = useTranslations("Payments");
  const locale = useLocale();
  const [method, setMethod] = useState("");
  const [status, setStatus] = useState("");
  const [date, setDate] = useState("");
  const [selected, setSelected] = useState<string>();
  const record = records.find((item) => item.reference === selected);
  const filtered = records.filter((payment) => (
    (!method || method === payment.method) &&
    (!status || status === payment.status) &&
    (!date || date === payment.date)
  ));
  const totals = paymentMetrics(records, reservations);
  const metrics = [
    {label: "revenueMetric", value: euros(totals.revenue, locale), icon: Banknote},
    {label: "paidMetric", value: totals.paid, icon: CircleCheck},
    {label: "unpaidMetric", value: totals.unpaid, icon: CalendarDays},
    {label: "pendingMetric", value: totals.pending, icon: Clock3},
    {label: "refundMetric", value: euros(totals.refunds, locale), icon: RotateCcw},
  ] as const;
  const headers = ["bookingReference", "customer", "service", "appointmentDate", "amount", "method", "status", "actions"] as const;

  function serviceName(payment: DemoPayment) {
    return payment.serviceName[locale === "sl" ? "sl" : "en"];
  }

  function rowValues(payment: DemoPayment) {
    return [
      payment.reference,
      payment.customer ?? t("demoCustomer"),
      serviceName(payment),
      displayDate(payment.date, locale),
      euros(payment.priceCents, locale),
      t(payment.method),
      <StatusBadge key="status" status={payment.status} />,
      <button aria-label={t("detailsFor", {reference: payment.reference})} className="min-h-11 rounded-lg px-2 text-sm font-semibold underline decoration-[#c9a96e] underline-offset-4 hover:bg-[#f3e5d2]" key="actions" onClick={() => setSelected(payment.reference)} type="button">{t("details")}</button>,
    ];
  }

  return (
    <div className="space-y-5">
      <section aria-label={t("metricsTitle")} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {metrics.map(({label, value, icon: Icon}) => (
          <div className="demo-panel flex items-start gap-3" key={label}>
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#f3e5d2]"><Icon aria-hidden="true" size={18} /></span>
            <div className="min-w-0">
              <p className="text-sm leading-5 text-[#68584d]">{t(label)}</p>
              <p className="mt-1 font-serif text-3xl leading-tight tabular-nums">{value}</p>
            </div>
          </div>
        ))}
      </section>

      <section className="demo-panel">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-2xl">{t("recordsTitle")}</h2>
          <Link className={buttonStyles("secondary")} href="/admin/settings#payment-settings">{t("settingsTitle")}</Link>
        </div>
        <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <label className="block min-w-0">
            <span className="field-label">{t("method")}</span>
            <SelectField onChange={(event) => setMethod(event.target.value)} value={method}>
              <option value="">{t("allMethods")}</option>
              {paymentMethods.map((item) => <option key={item} value={item}>{t(item)}</option>)}
            </SelectField>
          </label>
          <label className="block min-w-0">
            <span className="field-label">{t("status")}</span>
            <SelectField onChange={(event) => setStatus(event.target.value)} value={status}>
              <option value="">{t("allStatuses")}</option>
              {paymentStatuses.map((item) => <option key={item} value={item}>{t(item)}</option>)}
            </SelectField>
          </label>
          <label className="block min-w-0">
            <span className="field-label">{t("appointmentDate")}</span>
            <input className="field-input min-w-0" onChange={(event) => setDate(event.target.value)} type="date" value={date} />
          </label>
          <button className={buttonStyles("secondary")} disabled={!method && !status && !date} onClick={() => {setMethod(""); setStatus(""); setDate("");}} type="button">{t("clearFilters")}</button>
        </div>
        <p aria-live="polite" className="mb-4 mt-4 text-sm text-[#68584d]">{t("filterCount", {count: filtered.length})}</p>
        {filtered.length > 0 && (
          <>
            <div className="hidden overflow-x-auto xl:block">
              <table className="w-full border-collapse text-left text-sm">
                <caption className="sr-only">{t("recordsTitle")}</caption>
                <thead className="border-y border-[#493426]/12 bg-[#fff8ee]">
                  <tr>{headers.map((header) => <th className="px-2 py-3" key={header} scope="col">{t(header)}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-[#493426]/12">
                  {filtered.map((payment) => (
                    <tr key={payment.reference}>
                      {rowValues(payment).map((value, index) => index === 0
                        ? <th className="whitespace-nowrap px-2 py-2 font-semibold" key={headers[index]} scope="row">{value}</th>
                        : <td className="px-2 py-2" key={headers[index]}>{value}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 xl:hidden">
              {filtered.map((payment) => (
                <li className="rounded-2xl border border-[#493426]/14 bg-[#fffcf7] p-4" key={payment.reference}>
                  <h3 className="mb-3 font-semibold">{payment.reference}</h3>
                  <dl className="grid grid-cols-2 gap-3 text-sm">
                    {rowValues(payment).slice(1).map((value, index) => (
                      <div className="min-w-0" key={headers[index + 1]}>
                        <dt className="text-[#68584d]">{t(headers[index + 1])}</dt>
                        <dd className="mt-1 break-words">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {record && <PaymentDetails key={record.reference} onClose={() => setSelected(undefined)} onStatus={(next) => updateStatus(record.reference, next)} payment={record} serviceName={serviceName(record)} closedReservation={reservations.some((item) => item.reference === record.reference && (item.status === "cancelled" || item.status === "rejected"))} />}
    </div>
  );
}

function PaymentDetails({payment, serviceName, closedReservation, onClose, onStatus}: {payment: DemoPayment; serviceName: string; closedReservation: boolean; onClose: () => void; onStatus: (status: PaymentStatus) => boolean}) {
  const t = useTranslations("Payments");
  const locale = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState(payment.status);
  const [confirmRefund, setConfirmRefund] = useState(false);
  const [feedback, setFeedback] = useState<"statusUpdated" | "refundDone" | "statusNotUpdated">();
  const refundable = payment.receivedCents - payment.refundedCents;

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  function close() {
    dialog.current?.close();
    onClose();
  }

  function apply(next: PaymentStatus) {
    if (!onStatus(next)) {
      setStatus(payment.status);
      setConfirmRefund(false);
      setFeedback("statusNotUpdated");
      return;
    }
    setStatus(next);
    setConfirmRefund(false);
    setFeedback(next === "refunded" ? "refundDone" : "statusUpdated");
  }

  const details = [
    {label: "customer", value: payment.customer ?? t("demoCustomer")},
    {label: "service", value: serviceName},
    {label: "participantCount", value: payment.participantCount},
    {label: "appointmentDate", value: `${displayDate(payment.date, locale)} · ${appointmentTimeLabel(payment)}`},
    {label: "method", value: t(payment.method)},
    {label: "total", value: euros(payment.priceCents, locale)},
    {label: "received", value: euros(payment.receivedCents, locale)},
    {label: "refundedAmount", value: euros(payment.refundedCents, locale)},
  ];

  return (
    <dialog aria-labelledby="demo-payment-detail-title" className="payment-detail fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-3xl border border-[#c9a96e]/45 bg-[#fffaf3] p-5 text-[#493426] shadow-xl backdrop:bg-[#38271e]/65 sm:p-7" onCancel={(event) => {event.preventDefault(); close();}} ref={dialog}>
      <header className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-serif text-3xl" id="demo-payment-detail-title">{payment.reference}</h2>
          <p className="mt-1 text-sm text-[#68584d]">{t("detailsNotice")}</p>
        </div>
        <button aria-label={t("closeDetails")} className="grid size-11 shrink-0 place-items-center rounded-full border border-[#493426]/15 hover:bg-[#f3e5d2]" onClick={close} type="button"><X aria-hidden="true" size={20} /></button>
      </header>
      <dl className="my-5 grid gap-3 sm:grid-cols-2">
        {details.map(({label, value}) => <div key={label}><dt className="text-sm text-[#68584d]">{t(label)}</dt><dd className="font-semibold">{value}</dd></div>)}
        <div><dt className="mb-1 text-sm text-[#68584d]">{t("status")}</dt><dd><StatusBadge status={payment.status} /></dd></div>
      </dl>
      <details className="mb-5 rounded-xl border border-[#493426]/12 px-4 py-3 text-sm">
        <summary className="cursor-pointer font-semibold">{t("paymentHistory")}</summary>
        <ol className="mt-3 border-l-2 border-[#c9a96e]/45 pl-4">
          {payment.history.map((entry, index) => (
            <li className="py-1" key={`${entry.changedAt}-${entry.status}-${index}`}><StatusBadge status={entry.status} /> <span className="ml-1 text-[#68584d]">{businessTimestamp(entry.changedAt, locale)}</span></li>
          ))}
        </ol>
      </details>
      <div className="space-y-3 border-t border-[#493426]/12 pt-4">
        <label className="block">
          <span className="field-label">{t("updateStatus")}</span>
          <SelectField onChange={(event) => {
            const choice = paymentStatuses.find((item) => item === event.target.value);
            if (choice) {setStatus(choice); setConfirmRefund(false); setFeedback(undefined);}
          }} value={status}>
            {paymentStatuses.filter((item) => closedReservation || payment.status === "refunded" || payment.status === "paid" ? item === payment.status : item !== "refunded").map((item) => <option key={item} value={item}>{t(item)}</option>)}
          </SelectField>
        </label>
        <div className="flex flex-wrap gap-2">
          <button className={buttonStyles()} disabled={payment.status === status} onClick={() => apply(status)} type="button">{t("saveStatus")}</button>
          {refundable > 0 && <button aria-expanded={confirmRefund} className={buttonStyles("secondary")} onClick={() => {setConfirmRefund(!confirmRefund); setFeedback(undefined);}} type="button">{t("previewRefund")}</button>}
        </div>
        {confirmRefund && (
          <div className="rounded-xl border border-[#bc795b]/40 bg-[#f8e6df] p-4">
            <p className="font-semibold">{t("refundQuestion", {amount: euros(refundable, locale)})}</p>
            <p className="mt-1 text-sm leading-6">{t("refundNotice")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className={buttonStyles("secondary")} onClick={() => setConfirmRefund(false)} type="button">{t("keepPayment")}</button>
              <button className={buttonStyles()} onClick={() => apply("refunded")} type="button">{t("confirmRefund")}</button>
            </div>
          </div>
        )}
        {feedback && <p className="rounded-xl bg-[#eee9d9] px-4 py-3 text-sm" role="status">{t(feedback)}</p>}
      </div>
    </dialog>
  );
}
