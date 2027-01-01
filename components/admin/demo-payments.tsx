"use client";

import {useAdminGuard} from "./use-admin-guard";
import { Banknote, CalendarDays, CircleCheck, Clock3, RotateCcw, Wallet, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { PaymentStatusBadge } from "@/components/admin/payment-status-badge";
import { ReservationStatusBadge, useReservationActions } from "@/components/admin/reservation-actions";
import { useDemo } from "@/components/demo/demo-provider";
import { buttonStyles } from "@/components/ui/button-styles";
import { SelectField } from "@/components/ui/select-field";
import { Link, useRouter } from "@/i18n/navigation";
import { recordPayment } from "@/lib/reservations/staff-actions";
import { appointmentRange, appointmentTimeLabel, businessTimestamp, displayDate, isActiveReservation, type DemoReservation } from "@/lib/demo/data";
import {
  availablePaymentAction, euros, outstandingCents, paymentMethods, paymentMetrics, paymentStatuses,
  type DemoPayment, type PaymentAction,
} from "@/lib/demo/payments";

export function DemoPayments() {
  const { records, reservations, persistentReservations } = useDemo();
  const recordsHeading = useRef<HTMLHeadingElement>(null);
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
    ...(persistentReservations ? [{label: "grossMetric", value: euros(totals.gross, locale), icon: Banknote}] as const : []),
    { label: "revenueMetric", value: euros(totals.revenue, locale), icon: Banknote },
    { label: "outstanding", value: euros(totals.outstanding, locale), icon: Wallet },
    { label: "refundMetric", value: euros(totals.refunds, locale), icon: RotateCcw },
    { label: "paidMetric", value: totals.paid, icon: CircleCheck },
    { label: "unpaidMetric", value: totals.unpaid, icon: CalendarDays },
    { label: "pendingMetric", value: totals.pending, icon: Clock3 },
  ] as const;
  const headers = ["bookingReference", "customer", "service", "appointmentDate", "amount", "method", "status", "actions"] as const;

  function rowValues(payment: DemoPayment) {
    return [
      payment.reference,
      payment.customer ?? t("visitor", { reference: payment.reference }),
      payment.serviceName[locale === "sl" ? "sl" : "en"],
      displayDate(payment.date, locale),
      euros(payment.priceCents, locale),
      t(payment.provider === "qa_simulator" ? "simulatedCard" : payment.method),
      <PaymentStatusBadge key="status" status={payment.status} />,
      <button aria-label={t("detailsFor", { reference: payment.reference })} className="min-h-11 rounded-lg px-2 text-sm font-semibold underline decoration-[#c9a96e] underline-offset-4 hover:bg-[#f3e5d2]" key="actions" onClick={() => setSelected(payment.reference)} type="button">{t("details")}</button>,
    ];
  }

  return (
    <div className="space-y-5">
      <section aria-label={t("metricsTitle")} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {records.some(payment => payment.provider === "qa_simulator") &&
          <p className="text-sm text-[#68584d] sm:col-span-2 xl:col-span-3">{t("simulatedTotals")}</p>}
        {metrics.map(({ label, value, icon: Icon }) => (
          <div className="demo-panel flex items-start gap-3" key={label}>
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#f3e5d2]"><Icon aria-hidden="true" size={18} /></span>
            <div className="min-w-0">
              <p className="text-sm leading-5 text-[#68584d]">{t(label)}</p>
              <p className="mt-1 break-words font-serif text-3xl leading-tight tabular-nums">{value}</p>
            </div>
          </div>
        ))}
      </section>

      <section className="demo-panel">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-2xl" ref={recordsHeading} tabIndex={-1}>{t("recordsTitle")}</h2>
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
          <button className={buttonStyles("secondary")} disabled={!method && !status && !date} onClick={() => { setMethod(""); setStatus(""); setDate(""); }} type="button">{t("clearFilters")}</button>
        </div>
        <p aria-live="polite" className="mb-4 mt-4 text-sm text-[#68584d]">{t("filterCount", { count: filtered.length })}</p>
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

      {record && <PaymentDetails
        key={record.reference}
        payment={record}
        reservation={reservations.find((item) => item.reference === record.reference)}
        onClose={() => {
          setSelected(undefined);
          // A status filter can remove the original details button during a payment change.
          if (!filtered.includes(record)) recordsHeading.current?.focus();
        }}
      />}
    </div>
  );
}

function PaymentDetails({ payment, reservation, onClose }: {
  payment: DemoPayment; reservation?: DemoReservation; onClose: () => void;
}) {
  const t = useTranslations("Payments");
  const capacity = useTranslations("Capacity");
  const locale = useLocale();
  const verifyStaff = useAdminGuard();
  const router = useRouter();
  const { now, confirmPaymentAction, persistentReservations } = useDemo();
  const cancellation = useReservationActions();
  const dialog = useRef<HTMLDialogElement>(null);
  const summary = useRef<HTMLDivElement>(null);
  const [confirmation, setConfirmation] = useState<{ action: PaymentAction; amount: number }>();
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{key: string; error?: boolean}>();
  const action = availablePaymentAction(payment, reservation);
  const active = reservation && isActiveReservation(reservation, now);
  const canCancel = active && reservation.status === "confirmed";
  const total = reservation?.totalPriceCents ?? payment.priceCents;
  const amount = euros(total, locale);
  const count = reservation?.participantCount ?? payment.participantCount;
  const appointment = reservation ?? payment;
  const time = reservation ? appointmentRange(reservation, locale) : appointmentTimeLabel(payment);
  const balances = [
    { label: "received", cents: payment.receivedCents },
    { label: "refundedAmount", cents: payment.refundedCents },
    ...(persistentReservations ? [{label: "netReceived", cents: payment.receivedCents - payment.refundedCents}] as const : []),
    { label: "outstanding", cents: outstandingCents(payment, reservation) },
  ] as const;
  const awaitingApproval = payment.status === "unpaid" && reservation?.status === "pending";
  const statusMessages = {
    pending: "pendingCard",
    paid: "paidNotice",
    unpaid: awaitingApproval ? "approvalRequired" : "unpaidNotice",
    refunded: active ? "refundedActive" : "refundedNotice",
    cancelled: "cancelledNotice",
  } as const;

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    else summary.current?.focus();
  }, [payment.status]);

  function close() {
    dialog.current?.close();
    onClose();
  }

  async function confirm(reimbursed: boolean) {
    if (!confirmation || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setFeedback(undefined);
    setConfirmation(undefined);
    try {
      if (persistentReservations) {
        if (!reservation?.id) throw new Error("Missing reservation ID");
        const refund = confirmation.action === "refundPayment";
        const result = await recordPayment({id: reservation.id, action: refund ? "refund" : "collect",
          amount: confirmation.amount, reimbursed});
        if (result.ok) setFeedback({key: refund ? "refundSaved" : "receiptSaved"});
        else {
          setFeedback({key: result.reason === "forbidden" ? "writeForbidden" :
            result.reason === "unavailable" ? "paymentUnavailable" : "actionFailed", error: true});
          router.refresh();
        }
      } else if (await verifyStaff() && !confirmPaymentAction(payment.reference, confirmation.action, confirmation.amount)) {
        setFeedback({key: "actionFailed", error: true});
      }
    } catch {
      setFeedback({key: "paymentUnavailable", error: true});
      if (persistentReservations) router.refresh();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <dialog aria-labelledby="payment-title" aria-describedby="payment-reference" className="payment-detail fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-3xl border border-[#c9a96e]/45 bg-[#fffaf3] p-4 text-[#493426] shadow-xl backdrop:bg-[#38271e]/65 sm:p-7" onCancel={(event) => { event.preventDefault(); close(); }} ref={dialog}>
        <header className="mb-4 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="break-words font-serif text-3xl" id="payment-title">{t("detailsTitle")}</h2>
            <p className="mt-1 break-words text-sm text-[#68584d]" id="payment-reference">{t("bookingReference")} · {payment.reference}</p>
          </div>
          <button aria-label={t("closeDetails")} className="grid size-11 shrink-0 place-items-center rounded-full border border-[#493426]/15 hover:bg-[#f3e5d2]" onClick={close} type="button"><X aria-hidden="true" size={20} /></button>
        </header>

        <div className="rounded-2xl border border-[#c9a96e]/50 bg-white p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79523b] sm:p-5" ref={summary} tabIndex={-1}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm text-[#68584d]">{t("originalTotal")}</p>
              <p className="break-words font-serif text-3xl tabular-nums sm:text-4xl">{amount}</p>
            </div>
            <div><span className="sr-only">{t("status")} </span><PaymentStatusBadge status={payment.status} /></div>
          </div>
          <p className={`mt-2 text-sm leading-6 ${payment.status === "paid" ? "font-semibold text-[#395136]" : "text-[#68584d]"}`} role="status">{t(statusMessages[payment.status])}</p>
          {payment.provider === "qa_simulator" && <p className="text-sm">{t("simulatedNotice")}</p>}
          {awaitingApproval && <Link className="inline-flex min-h-11 items-center text-sm font-semibold underline decoration-[#c9a96e] underline-offset-4" href="/admin/bookings">{t("openReservations")}</Link>}
          <dl className="mt-3 grid gap-2 border-t border-[#493426]/12 pt-3 text-sm sm:grid-cols-3">
            {balances.map(({ label, cents }) => (
              <div className="flex min-w-0 flex-wrap justify-between gap-x-2 sm:block" key={label}>
                <dt className="text-[#68584d]">{t(label)}</dt>
                <dd className="break-words font-semibold tabular-nums">{euros(cents, locale)}</dd>
              </div>
            ))}
          </dl>
        </div>

        <dl className="my-5 grid gap-x-5 gap-y-3 break-words text-sm sm:grid-cols-2">
          <div><dt className="text-[#68584d]">{t("customer")}</dt><dd className="font-semibold">{payment.customer ?? t("visitor", { reference: payment.reference })}</dd></div>
          <div><dt className="text-[#68584d]">{t("method")}</dt><dd className="font-semibold">{t(payment.provider === "qa_simulator" ? "simulatedCard" : payment.method)}</dd></div>
          <div><dt className="text-[#68584d]">{t("service")}</dt><dd className="font-semibold">{appointment.serviceName[locale === "sl" ? "sl" : "en"]}</dd></div>
          <div><dt className="text-[#68584d]">{t("appointmentDate")}</dt><dd className="font-semibold">{displayDate(appointment.date, locale)} · {time}</dd></div>
          <div><dt className="text-[#68584d]">{t("participantCount")}</dt><dd className="font-semibold">{count}</dd></div>
          {reservation && <>
            <div><dt className="mb-1 text-[#68584d]">{t("reservationStatus")}</dt><dd><ReservationStatusBadge status={reservation.status} /></dd></div>
            <div className="sm:col-span-2">
              <dt className="text-[#68584d]">{capacity(reservation.pricingMode)}</dt>
              <dd className="font-semibold tabular-nums">{reservation.pricingMode === "perParticipant"
                ? `${count} × ${euros(reservation.unitPriceCents, locale)} = ${amount}`
                : t("fixedPrice", { participants: capacity("participantsCount", { count }), amount: euros(reservation.unitPriceCents, locale) })}</dd>
            </div>
          </>}
        </dl>

        <details className="rounded-xl border border-[#493426]/15 px-4 text-sm" open={payment.status === "refunded"}>
          <summary className="cursor-pointer py-3 font-semibold">{t("paymentHistory")}</summary>
          <ol className="mb-3 space-y-2 border-l-2 border-[#c9a96e]/50 pl-3">
            {payment.history.map((entry, index) => (
              <li className="flex flex-wrap items-center justify-between gap-2" key={index}>
                <PaymentStatusBadge status={entry.status} />
                <time className="text-[#68584d]" dateTime={entry.changedAt}>{businessTimestamp(entry.changedAt, locale)}</time>
              </li>
            ))}
          </ol>
        </details>

        {busy && <p className="mt-4 text-sm" role="status">{t("recording")}</p>}
        {feedback && <p className={`mt-4 rounded-xl p-3 text-sm ${feedback.error ? "bg-[#f8e6df] text-[#842f22]" : "bg-[#e6ebdf]"}`} role={feedback.error ? "alert" : "status"}>{t(feedback.key)}</p>}
        {cancellation.feedback && <div className="mt-4">{cancellation.feedback}</div>}
        {action === "markAppointmentPaymentReceived" && (
          <button disabled={busy} className={`${buttonStyles()} mt-5 w-full sm:w-auto`} onClick={() => setConfirmation({ action, amount: outstandingCents(payment, reservation) })} type="button">{t("markPaid")}</button>
        )}
        {action === "refundPayment" && (
          <div className="mt-5 grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {active && <p className="flex-1 basis-56 text-sm leading-6 text-[#68584d]">{t("keepReservationHint")}</p>}
              <button disabled={busy || cancellation.busy} className={buttonStyles("secondary")} onClick={() => setConfirmation({ action, amount: payment.receivedCents - payment.refundedCents })} type="button">{t(active ? "refundOnly" : "refundPayment")}</button>
            </div>
            {canCancel && <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#493426]/12 pt-3">
              <p className="flex-1 basis-56 text-sm leading-6 text-[#68584d]">{t("cancelAndRefundHint")}</p>
              <button
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-red-300 bg-red-50 px-5 py-3 text-sm font-medium text-red-800 transition hover:border-red-400 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                onClick={() => cancellation.request(reservation, "cancelled")}
                disabled={busy || cancellation.busy}
                type="button"
              >
                {t("cancelAndRefund")}
              </button>
            </div>}
          </div>
        )}
        {payment.refunds?.map((refund, index) => <p className="mt-3 text-sm" key={index}>
          {t(`refundState_${refund.state}`)} · {euros(refund.cents, locale)} · {businessTimestamp(refund.requestedAt, locale)}
        </p>)}
        {!persistentReservations && <p className="mt-4 text-xs leading-5 text-[#68584d]">{t("detailsNotice")}</p>}
      </dialog>
      {confirmation && <PaymentConfirmation
        action={confirmation.action}
        amount={euros(confirmation.amount, locale)}
        active={!!active}
        provider={persistentReservations ? payment.provider : undefined}
        onCancel={() => setConfirmation(undefined)}
        onConfirm={confirm}
      />}
      {cancellation.dialog}
    </>
  );
}

function PaymentConfirmation({ action, amount, active, provider, onCancel, onConfirm }: {
  action: PaymentAction; amount: string; active: boolean; provider?: DemoPayment["provider"];
  onCancel: () => void; onConfirm: (reimbursed: boolean) => void;
}) {
  const t = useTranslations("Payments");
  const dialog = useRef<HTMLDialogElement>(null);
  const refund = action === "refundPayment";
  const admin = useTranslations("AdminDemo");
  const requiresReceipt = refund && provider === "on_site";
  const [reimbursed, setReimbursed] = useState(false);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  function finish(confirmed: boolean) {
    if (!dialog.current?.open) return;
    dialog.current.close();
    if (confirmed) onConfirm(reimbursed);
    else onCancel();
  }

  return (
    <dialog aria-labelledby="payment-confirm-title" aria-describedby="payment-confirm-description" className="payment-detail fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-3xl border border-[#c9a96e]/45 bg-[#fffaf3] p-5 text-[#493426] shadow-xl backdrop:bg-[#38271e]/65 sm:p-7" onCancel={(event) => { event.preventDefault(); finish(false); }} ref={dialog}>
      <h2 className="font-serif text-2xl" id="payment-confirm-title">{t(refund ? "refundQuestion" : "receiptQuestion", { amount })}</h2>
      <p className="mt-3 text-sm leading-6 text-[#68584d]" id="payment-confirm-description">
        {refund && active && <span className="block">{t("keepReservationHint")}</span>}
        {provider ? (provider === "qa_simulator" ? admin("qaRefundNotice") : t("onSiteRecord")) : t("detailsNotice")}
      </p>
      {requiresReceipt && <label className="mt-3 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={reimbursed} onChange={event => setReimbursed(event.target.checked)} />
        {admin("confirmReimbursement")}
      </label>}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button className={buttonStyles("secondary")} onClick={() => finish(false)} type="button">{t("cancel")}</button>
        <button disabled={requiresReceipt && !reimbursed} className={buttonStyles()} onClick={() => finish(true)} type="button">{t(refund ? "confirmRefund" : "confirmPayment")}</button>
      </div>
    </dialog>
  );
}
