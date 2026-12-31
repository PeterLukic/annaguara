"use client";

import {useAdminGuard} from "./use-admin-guard";
import {Check, X} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";
import {useEffect, useId, useRef, useState} from "react";

import {PaymentStatusBadge} from "@/components/admin/payment-status-badge";
import {useDemo, type SlotDisposition} from "@/components/demo/demo-provider";
import {buttonStyles} from "@/components/ui/button-styles";
import {appointmentRange, businessTimestamp, displayDate, type DemoReservation, type ReservationStatus} from "@/lib/demo/data";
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

export function ReservationButtons({reservation, onAction, quick = false}: {
  reservation: DemoReservation; onAction: RequestAction; quick?: boolean;
}) {
  const t = useTranslations("AdminDemo");
  const {persistentReservations} = useDemo();
  return (
    <div className="flex flex-wrap gap-2">
      {!persistentReservations && reservation.status === "pending" && (
        <button className={`${buttonStyles()} gap-2`} onClick={() => onAction(reservation, "confirmed")} type="button"><Check aria-hidden="true" size={16} />{t("confirmReservation")}</button>
      )}
      {!persistentReservations && !quick && reservation.status === "pending" && <button className={buttonStyles("secondary")} onClick={() => onAction(reservation, "rejected")} type="button">{t("rejectReservation")}</button>}
      {!persistentReservations && !quick && reservation.status === "confirmed" && <button className={buttonStyles("secondary")} onClick={() => onAction(reservation, "cancelled")} type="button">{t("cancelReservation")}</button>}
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
      {label: p("outstanding"), value: euros(outstandingCents(payment, reservation), locale)},
    ] : []),
  ];
  return (
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      {details.map(({label, value}) => <div key={label} className="min-w-0"><dt className="text-[#68584d]">{label}</dt><dd className="break-words font-semibold">{value}</dd></div>)}
      {showHistory && <div className="sm:col-span-2">
        <dt className="mb-2 text-[#68584d]">{t("statusHistory")}</dt>
        <dd><ol className="space-y-2 border-l-2 border-[#c9a96e]/45 pl-3">
          {reservation.history.map((entry, index) => <li key={index}><ReservationStatusBadge status={entry.status} /> <span className="text-[#68584d]">{businessTimestamp(entry.changedAt, locale)}</span></li>)}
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
  const {updateReservationStatus, records, reservations} = useDemo();
  const t = useTranslations("AdminDemo");
  const [dialog, setDialog] = useState<{reference: string; action: Exclude<Action, "confirmed">}>();
  const [feedback, setFeedback] = useState<{message: string; error?: boolean}>();

  async function apply(reference: string, status: ReservationStatus, disposition?: SlotDisposition, confirmedRefundCents?: number) {
    if (!await verifyStaff()) return;
    const result = updateReservationStatus(reference, status, disposition, confirmedRefundCents);
    if (!result.ok) {
      setFeedback({message: t(result.reason === "notFound" ? "reservationNotFound" : "invalidStatusChange"), error: true});
      return;
    }
    const statusMessage = t(status === "confirmed" ? "reservationConfirmed" : status === "rejected" ? "reservationRejected" : "reservationCancelled");
    const messages = [statusMessage];
    if (result.disposition) messages.push(t(`disposition_${result.disposition}`));
    if (result.refunded) messages.push(t("refundRecorded"));
    setFeedback({message: messages.join(" ")});
  }

  function request(reservation: DemoReservation, action: Action) {
    setFeedback(undefined);
    if (action === "confirmed") apply(reservation.reference, action);
    else setDialog({reference: reservation.reference, action});
  }

  const selected = reservations.find((item) => item.reference === dialog?.reference);
  return {
    request,
    feedback: feedback && <p className={`mb-4 rounded-xl px-4 py-3 text-sm ${feedback.error ? "bg-[#f8e6df] text-[#842f22]" : "bg-[#e6ebdf] text-[#395136]"}`} role={feedback.error ? "alert" : "status"}>{feedback.message}</p>,
    dialog: dialog && selected && <ReservationDialog
      key={`${selected.reference}-${dialog.action}`}
      action={dialog.action}
      reservation={selected}
      payment={records.find((item) => item.reference === selected.reference)}
      onClose={() => setDialog(undefined)}
      onConfirm={(disposition, confirmedRefundCents) => {
        if (dialog.action !== "details") apply(selected.reference, dialog.action, disposition, confirmedRefundCents);
        setDialog(undefined);
      }}
    />,
  };
}

function ReservationDialog({action, reservation, payment, onClose, onConfirm}: {
  action: Exclude<Action, "confirmed">; reservation: DemoReservation; payment?: DemoPayment;
  onClose: () => void; onConfirm: (disposition: SlotDisposition, confirmedRefundCents: number) => void;
}) {
  const t = useTranslations("AdminDemo");
  const locale = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [disposition, setDisposition] = useState<SlotDisposition>("release");
  const refundable = payment?.status === "paid" ? payment.receivedCents - payment.refundedCents : 0;
  const detailsOnly = action === "details";
  const {appointments} = useDemo();
  const shared = appointments.find((item) => item.slotId === reservation.slotId)?.activeReservations
    .some((item) => item.reference !== reservation.reference);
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
          <p className="font-semibold">{t("fullRefundAmount", {amount: euros(refundable, locale)})}</p>
          <p>{t("simulatedRefundNotice")}</p>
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
          <button className={buttonStyles()} onClick={() => {dialog.current?.close(); onConfirm(shared ? "release" : disposition, refundable);}} type="button">{t(action === "rejected" ? "confirmReject" : "confirmCancellation")}</button>
        </div>
      </>}
    </dialog>
  );
}
