"use client";

import {useAdminGuard} from "./use-admin-guard";
import {Check, X} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";
import {useEffect, useId, useRef, useState} from "react";

import {useRouter} from "@/i18n/navigation";
import {transitionReservation} from "@/lib/reservations/staff-actions";
import {PaymentStatusBadge} from "@/components/admin/payment-status-badge";
import {useDemo, type SlotDisposition} from "@/components/demo/demo-provider";
import {buttonStyles} from "@/components/ui/button-styles";
import {appointmentRange, businessTimestamp, displayDate, isActiveReservation, type DemoReservation, type ReservationStatus} from "@/lib/demo/data";
import {euros, outstandingCents, type DemoPayment} from "@/lib/demo/payments";

const colors: Record<ReservationStatus, string> = {
  pending: "bg-[#f7ebd8] text-[#6d491f]",
  confirmed: "bg-[#e6ebdf] text-[#395136]",
  rejected: "bg-[#f8e6df] text-[#842f22]",
  cancelled: "bg-[#f0ece8] text-[#594b42]",
};

export function ReservationStatusBadge({status}: {status: ReservationStatus}) {
  const t = useTranslations("AdminDemo");
  return <span className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${colors[status]}`}>{t(status)}</span>;
}

type Action = "confirmed" | "rejected" | "cancelled" | "details";
type RequestAction = (reservation: DemoReservation, action: Action) => void;
type ReviewedDisposition = SlotDisposition | "shared";

export function ReservationButtons({reservation, onAction, quick = false, busy = false}: {
  reservation: DemoReservation; onAction: RequestAction; quick?: boolean; busy?: boolean;
}) {
  const t = useTranslations("AdminDemo");
  return (
    <div className="flex flex-wrap gap-2">
      {reservation.status === "pending" && (
        <button disabled={busy} className={`${buttonStyles()} gap-2`} onClick={() => onAction(reservation, "confirmed")} type="button"><Check aria-hidden="true" size={16} />{t("confirmReservation")}</button>
      )}
      {!quick && reservation.status === "pending" && <button disabled={busy} className={buttonStyles("secondary")} onClick={() => onAction(reservation, "rejected")} type="button">{t("rejectReservation")}</button>}
      {!quick && reservation.status === "confirmed" && <button disabled={busy} className={buttonStyles("secondary")} onClick={() => onAction(reservation, "cancelled")} type="button">{t("cancelReservation")}</button>}
      {!quick && <button className={buttonStyles("secondary")} onClick={() => onAction(reservation, "details")} type="button">{t("viewReservationDetails")}</button>}
    </div>
  );
}

export function ReservationDetails({reservation, payment, showHistory = true}: {reservation: DemoReservation; payment?: DemoPayment; showHistory?: boolean}) {
  const t = useTranslations("AdminDemo");
  const p = useTranslations("Payments");
  const demo = useTranslations("Demo");
  const capacity = useTranslations("Capacity");
  const locale = useLocale();
  const language = locale === "sl" ? "sl" : "en";
  const visitor = useTranslations("BookingDemo");
  const details = [
    ...(reservation.contact ? (["name", "email", "phone"] as const).map(field => ({label: visitor(field), value: reservation.contact?.[field] ?? "—"})) : []),
    {label: t("service"), value: reservation.serviceName[language]},
    {label: t("reservationReference"), value: reservation.reference},
    {label: t("date"), value: displayDate(reservation.date, locale)},
    {label: t("time"), value: appointmentRange(reservation, locale)},
    {label: t("duration"), value: demo("minutes", {count: reservation.duration})},
    {label: capacity(reservation.participantTerm), value: reservation.participantCount},
    {label: capacity(reservation.pricingMode), value: euros(reservation.unitPriceCents, locale)},
    {label: t("originalPrice"), value: euros(reservation.totalPriceCents, locale)},
    {label: t("paymentStatus"), value: payment ? <PaymentStatusBadge status={payment.status} /> : t(reservation.totalPriceCents === 0 ? "noPaymentNeeded" : "noPaymentRecord")},
    ...(payment ? [
      {label: t("paymentReference"), value: payment.id ?? payment.reference},
      {label: p("method"), value: payment.provider === "qa_simulator"
        ? <>{p("simulatedCard")}<span className="block font-normal">{p("simulatedNotice")}</span></> : p(payment.method)},
      {label: p("received"), value: euros(payment.receivedCents, locale)},
      {label: p("refundedAmount"), value: euros(payment.refundedCents, locale)},
      ...(payment.provider ? [{label: p("netReceived"), value: euros(payment.receivedCents - payment.refundedCents, locale)}] : []),
      {label: p("outstanding"), value: euros(outstandingCents(payment, reservation), locale)},
    ] : []),
  ];
  return (
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      {details.map(({label, value}) => <div key={label} className="min-w-0"><dt className="text-[#68584d]">{label}</dt><dd className="break-words font-semibold">{value}</dd></div>)}
      {showHistory && <div className="sm:col-span-2">
        <dt className="mb-2 text-[#68584d]">{t("statusHistory")}</dt>
        <dd><ol className="space-y-2 border-l-2 border-[#c9a96e]/45 pl-3">
          {reservation.history.map((entry, index) => <li key={index}><ReservationStatusBadge status={entry.status} /> <span className="text-[#68584d]">{businessTimestamp(entry.changedAt, locale)}</span>
            {entry.disposition && <p>{t(`disposition_${entry.disposition}`)}</p>}
          </li>)}
        </ol></dd>
      </div>}
      {showHistory && payment && <div className="sm:col-span-2">
        <dt className="mb-2 text-[#68584d]">{p("paymentHistory")}</dt>
        <dd><ol className="space-y-1 border-l-2 border-[#c9a96e]/45 pl-3">
          {payment.history.map((entry, index) => <li key={index}>{p(entry.status)} · {businessTimestamp(entry.changedAt, locale)}</li>)}
        </ol></dd>
      </div>}
    </dl>
  );
}

export function useReservationActions() {
  const verifyStaff = useAdminGuard();
  const {updateReservationStatus, records, slotReservations, now, persistentReservations} = useDemo();
  const router = useRouter();
  const t = useTranslations("AdminDemo");
  const [dialog, setDialog] = useState<{reservation: DemoReservation; payment?: DemoPayment;
    shared: boolean; action: Exclude<Action, "confirmed">}>();
  const [feedback, setFeedback] = useState<{message: string; error?: boolean}>();
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);

  async function apply(reservation: DemoReservation, status: Exclude<Action, "details">, disposition: ReviewedDisposition = "release", refundCents = 0, reimbursed = false) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      let result;
      if (persistentReservations) {
        const id = reservation.id;
        if (!id) throw new Error("Missing reservation ID");
        result = await transitionReservation(status === "confirmed" ? {id, action: "confirm"} : {
          id, action: status === "rejected" ? "reject" : "cancel", disposition, refundCents, reimbursed,
        });
      } else {
        if (!await verifyStaff()) return;
        result = updateReservationStatus(reservation.reference, status, disposition === "shared" ? "release" : disposition, refundCents);
      }
      if (!result.ok) {
        const messages = {notFound: "reservationNotFound", invalidTransition: "invalidStatusChange",
          stale: "closureChanged", forbidden: "transitionForbidden", unavailable: "transitionUnavailable"} as const;
        setFeedback({message: t(messages[result.reason]), error: true});
        if (persistentReservations) router.refresh();
        return;
      }
      const messages = [t(status === "confirmed" ? "reservationConfirmed" : status === "rejected" ? "reservationRejected" : "reservationCancelled")];
      if (result.disposition) messages.push(t(`disposition_${result.disposition}`));
      if (result.refunded) messages.push(t(persistentReservations ? "ledgerRefundRecorded" : "refundRecorded"));
      setFeedback({message: messages.join(" ")});
    } catch {
      setFeedback({message: t("transitionUnavailable"), error: true});
      if (persistentReservations) router.refresh();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function request(reservation: DemoReservation, action: Action) {
    setFeedback(undefined);
    if (action === "confirmed") void apply(reservation, action);
    else setDialog({reservation, action, payment: records.find(item => item.reference === reservation.reference),
      shared: slotReservations.some(item => item.slotId === reservation.slotId &&
        item.reference !== reservation.reference && isActiveReservation(item, now))});
  }

  return {
    request,
    busy,
    feedback: feedback && <p className={`mb-4 rounded-xl px-4 py-3 text-sm ${feedback.error ? "bg-[#f8e6df] text-[#842f22]" : "bg-[#e6ebdf] text-[#395136]"}`} role={feedback.error ? "alert" : "status"}>{feedback.message}</p>,
    dialog: dialog && <ReservationDialog
      {...dialog}
      onClose={() => setDialog(undefined)}
      onConfirm={(disposition, confirmedRefundCents, reimbursed) => {
        if (dialog.action !== "details") void apply(dialog.reservation, dialog.action, disposition, confirmedRefundCents, reimbursed);
        setDialog(undefined);
      }}
    />,
  };
}

function ReservationDialog({action, reservation, payment, shared, onClose, onConfirm}: {
  action: Exclude<Action, "confirmed">; reservation: DemoReservation; payment?: DemoPayment;
  shared: boolean; onClose: () => void; onConfirm: (disposition: ReviewedDisposition, confirmedRefundCents: number, reimbursed: boolean) => void;
}) {
  const t = useTranslations("AdminDemo");
  const locale = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [disposition, setDisposition] = useState<SlotDisposition>("release");
  const refundable = payment?.status === "paid" ? payment.receivedCents - payment.refundedCents : 0;
  const detailsOnly = action === "details";
  const {persistentReservations} = useDemo();
  const onSiteRefund = persistentReservations && refundable > 0 && payment?.provider === "on_site";
  const [reimbursed, setReimbursed] = useState(false);
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);
  function close() {
    dialog.current?.close();
    onClose();
  }
  return (
    <dialog aria-labelledby={titleId} className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-3xl border border-[#c9a96e]/45 bg-[#fffaf3] p-5 text-[#493426] shadow-xl backdrop:bg-[#38271e]/65 sm:p-7" onCancel={(event) => {event.preventDefault(); close();}} ref={dialog}>
      <header className="mb-5 flex items-start justify-between gap-3">
        <h2 className="font-serif text-3xl" id={titleId}>{t(detailsOnly ? "viewReservationDetails" : action === "rejected" ? "rejectReservation" : "cancelReservation")}</h2>
        <button aria-label={t("closeReservationDialog")} className="grid size-11 shrink-0 place-items-center rounded-full border border-[#493426]/15 hover:bg-[#f3e5d2]" onClick={close} type="button"><X aria-hidden="true" size={20} /></button>
      </header>
      <ReservationDetails reservation={reservation} payment={payment} showHistory={detailsOnly} />
      {!detailsOnly && <>
        <p className="mt-5 font-semibold">{t(action === "rejected" ? "rejectQuestion" : "cancelQuestion")}</p>
        {(payment?.status === "unpaid" || payment?.status === "pending") && <p className="mt-2 text-sm text-[#68584d]">{t("voidPaymentNotice")}</p>}
        {payment?.status === "refunded" && <p className="mt-2 text-sm text-[#68584d]">{t("alreadyRefunded")}</p>}
        {refundable > 0 && <div className="mt-3 rounded-xl bg-[#f7ebd8] px-4 py-3 text-sm leading-6">
          <p className="font-semibold">{t(persistentReservations ? "ledgerRefundAmount" : "fullRefundAmount", {amount: euros(refundable, locale)})}</p>
          {onSiteRefund ? <label className="flex items-center gap-2">
            <input type="checkbox" checked={reimbursed} onChange={event => setReimbursed(event.target.checked)} />
            {t("confirmReimbursement")}
          </label> : <p>{t(persistentReservations ? "qaRefundNotice" : "simulatedRefundNotice")}</p>}
        </div>}
        {shared ? <p className="mt-5 rounded-xl bg-[#eee9d9] px-4 py-3 text-sm">{t("sharedAppointment")}</p> : <fieldset className="mt-5 space-y-2">
          <legend className="mb-1 font-semibold">{t("appointmentAfterAction")}</legend>
          {(["release", "remove"] as const).map((option) => (
            <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border border-[#493426]/15 bg-white p-3 text-sm" key={option}>
              <input checked={disposition === option} className="mt-1 accent-[#493426]" name={titleId} onChange={() => setDisposition(option)} type="radio" value={option} />
              {t(option === "release" ? "releaseAppointment" : "removeAppointment")}
            </label>
          ))}
          <p className="text-sm text-[#68584d]">{t("releaseConditions")}</p>
        </fieldset>}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button className={buttonStyles("secondary")} onClick={close} type="button">{t("keepReservation")}</button>
          <button disabled={onSiteRefund && !reimbursed} className={buttonStyles()} onClick={() => {dialog.current?.close(); onConfirm(shared ? "shared" : disposition, refundable, reimbursed);}} type="button">{t(action === "rejected" ? "confirmReject" : "confirmCancellation")}</button>
        </div>
      </>}
    </dialog>
  );
}
