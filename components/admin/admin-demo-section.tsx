"use client";

import {CalendarDays, Check, Clock3, ListChecks, X} from "lucide-react";
import Image from "next/image";
import {useLocale, useTranslations} from "next-intl";
import {useEffect, useRef, useState} from "react";

import {DemoAvailability} from "@/components/admin/demo-availability";
import {DemoMeditationSales} from "@/components/admin/demo-meditation-sales";
import {DemoMeditations} from "@/components/admin/demo-meditations";
import {DemoPayments} from "@/components/admin/demo-payments";
import {DemoPaymentSettings} from "@/components/admin/demo-payment-settings";
import {DemoServices} from "@/components/admin/demo-services";
import {DemoCalendar} from "@/components/demo/calendar";
import {useDemo} from "@/components/demo/demo-provider";
import {buttonStyles} from "@/components/ui/button-styles";
import {SelectField} from "@/components/ui/select-field";
import {Link} from "@/i18n/navigation";
import type {DemoAdminSection} from "@/lib/demo/admin-sections";
import {
  addDays, availableDemoSlots, displayDate, reservationBlocksSlot, reservationStatuses,
  type DemoReservation, type DemoSlot, type ReservationStatus,
} from "@/lib/demo/data";
import {euros, type DemoPayment} from "@/lib/demo/payments";
import {seedServices} from "@/lib/demo/services";

export function AdminDemoSection({section}: {section: DemoAdminSection}) {
  const t = useTranslations("AdminDemo");

  return (
    <>
      <header className="mb-6 mt-7 sm:mb-8">
        <h1 className="text-balance font-serif text-4xl leading-tight tracking-tight sm:text-5xl">{t(section)}</h1>
        <p className="mt-2 max-w-2xl leading-7 text-[#68584d]">{t(`${section}Intro`)}</p>
      </header>
      {section === "dashboard" && <Dashboard />}
      {section === "calendar" && <CalendarView />}
      {section === "availability" && <DemoAvailability />}
      {section === "bookings" && <Reservations />}
      {section === "payments" && <DemoPayments />}
      {section === "services" && <DemoServices />}
      {section === "meditations" && <DemoMeditations />}
      {section === "meditation-sales" && <DemoMeditationSales />}
      {section === "workshops" && <Workshops />}
      {section === "gallery" && <Gallery />}
      {section === "settings" && <><Settings /><DemoPaymentSettings /></>}
    </>
  );
}

function Dashboard() {
  const {today, slots, services, reservations} = useDemo();
  const t = useTranslations("AdminDemo");
  const common = useTranslations("Common");
  const openSlots = availableDemoSlots(slots, reservations, today);
  const nextSlots = [...openSlots].sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)).slice(0, 4);
  const pendingCount = reservations.filter((reservation) => reservation.status === "pending").length;
  const stats = [
    {label: "availability", value: openSlots.length, icon: Clock3, href: "/admin/availability"},
    {label: "bookings", value: reservations.length, icon: ListChecks, href: "/admin/bookings"},
    {label: "pendingReservations", value: pendingCount, icon: Clock3, href: "/admin/bookings"},
    {label: "services", value: services.length, icon: CalendarDays, href: "/admin/services"},
  ] as const;

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({label, value, icon: Icon, href}) => (
          <Link className="demo-panel flex items-center gap-3 !p-4 transition hover:border-[#c9a96e] hover:bg-[#fffcf7]" href={href} key={label}>
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#f3e5d2]"><Icon aria-hidden="true" size={18} /></span>
            <div className="min-w-0">
              <p className="font-serif text-3xl leading-tight">{value}</p>
              <p className="text-sm leading-5 text-[#68584d]">{t(label)}</p>
            </div>
          </Link>
        ))}
      </div>
      <section className="demo-panel mt-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl">{t("upcomingSlots")}</h2>
          <Link className={buttonStyles("secondary")} href="/admin/availability">{t("manageSlots")}</Link>
        </div>
        <SlotList slots={nextSlots} />
      </section>
      <section className="demo-panel mt-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl">{t("recentReservations")}</h2>
          <Link className={buttonStyles("secondary")} href="/admin/bookings">{common("viewAll")}</Link>
        </div>
        <ReservationList actionMode="confirm" reservations={reservations.slice(0, 4)} />
      </section>
    </>
  );
}

function CalendarView() {
  const {today, slots, reservations} = useDemo();
  const [date, setDate] = useState(today);
  const locale = useLocale();
  const t = useTranslations("AdminDemo");
  const openSlots = availableDemoSlots(slots, reservations, today);
  const activeReservations = reservations.filter(reservationBlocksSlot);

  return (
    <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
      <DemoCalendar
        availableDates={new Set(openSlots.map((slot) => slot.date))}
        date={date}
        occupiedDates={new Set(activeReservations.map((reservation) => reservation.date))}
        onSelect={setDate}
        today={today}
      />
      <section aria-live="polite" className="demo-panel">
        <h2 className="mb-4 font-serif text-2xl">{displayDate(date, locale)}</h2>
        <CalendarDaySchedule
          reservations={activeReservations.filter((reservation) => reservation.date === date)}
          slots={openSlots.filter((slot) => slot.date === date)}
        />
        <Link className={`${buttonStyles("secondary")} mt-5`} href="/admin/availability">{t("manageSlots")}</Link>
      </section>
    </div>
  );
}

function SlotList({slots}: {slots: DemoSlot[]}) {
  const t = useTranslations("AdminDemo");
  const {services} = useDemo();
  const locale = useLocale();
  const language = locale === "sl" ? "sl" : "en";

  if (!slots.length) return <p className="text-sm text-[#68584d]">{t("noSlots")}</p>;

  return (
    <ul className="divide-y divide-[#493426]/12">
      {slots.map((slot) => (
        <li className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0" key={slot.id}>
          <span className="font-semibold break-words">{services.find((service) => service.id === slot.serviceId)?.name[language]}</span>
          <span className="text-sm tabular-nums text-[#68584d]">{displayDate(slot.date, locale)} · {slot.time}</span>
        </li>
      ))}
    </ul>
  );
}

const reservationStatusColors: Record<ReservationStatus, string> = {
  pending: "bg-[#f7ebd8] text-[#6d491f]",
  confirmed: "bg-[#e6ebdf] text-[#395136]",
  rejected: "bg-[#f8e6df] text-[#842f22]",
  cancelled: "bg-[#f0ece8] text-[#594b42]",
};

function ReservationStatusBadge({status}: {status: ReservationStatus}) {
  const t = useTranslations("AdminDemo");
  return <span className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${reservationStatusColors[status]}`}>{t(status)}</span>;
}

function CalendarDaySchedule({slots, reservations}: {slots: DemoSlot[]; reservations: DemoReservation[]}) {
  const {services} = useDemo();
  const t = useTranslations("AdminDemo");
  const language = useLocale() === "sl" ? "sl" : "en";

  if (!slots.length && !reservations.length) return <p className="text-sm text-[#68584d]">{t("noSchedule")}</p>;

  return (
    <div className="space-y-5">
      {reservations.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-semibold text-[#68584d]">{t("bookedAppointments")}</h3>
          <ul className="divide-y divide-[#493426]/12">
            {[...reservations].sort((a, b) => a.time.localeCompare(b.time)).map((reservation) => (
              <li className="flex flex-wrap items-center justify-between gap-2 py-3" key={reservation.reference}>
                <div>
                  <p className="font-semibold">{(services.find((service) => service.id === reservation.serviceId)?.name ?? reservation.serviceName)[language]}</p>
                  <p className="mt-0.5 text-sm tabular-nums text-[#68584d]">{reservation.time} · {reservation.reference}</p>
                </div>
                <ReservationStatusBadge status={reservation.status} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {slots.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-semibold text-[#68584d]">{t("availableAppointments")}</h3>
          <SlotList slots={[...slots].sort((a, b) => a.time.localeCompare(b.time))} />
        </section>
      )}
    </div>
  );
}

function Reservations() {
  const {reservations} = useDemo();
  const t = useTranslations("AdminDemo");
  const [filter, setFilter] = useState<"all" | ReservationStatus>("all");

  return (
    <section className="demo-panel">
      <label className="mb-5 block max-w-xs">
        <span className="field-label">{t("statusFilter")}</span>
        <SelectField onChange={(event) => {
          const value = event.target.value;
          setFilter(value === "all" ? "all" : reservationStatuses.find((status) => status === value) ?? "all");
        }} value={filter}>
          {["all", ...reservationStatuses].map((item) => <option key={item} value={item}>{t(item)}</option>)}
        </SelectField>
      </label>
      <ReservationList actionMode="all" reservations={reservations.filter((reservation) => filter === "all" || reservation.status === filter)} showHistory />
    </section>
  );
}

function ReservationList({reservations, actionMode = "none", showHistory = false}: {
  reservations: DemoReservation[];
  actionMode?: "none" | "confirm" | "all";
  showHistory?: boolean;
}) {
  const {services, records, updateReservationStatus} = useDemo();
  const t = useTranslations("AdminDemo");
  const common = useTranslations("Common");
  const locale = useLocale();
  const language = locale === "sl" ? "sl" : "en";
  const [pendingAction, setPendingAction] = useState<{reservation: DemoReservation; status: "rejected" | "cancelled"}>();
  const [feedback, setFeedback] = useState<{key: string; error?: boolean}>();
  const historyDate = new Intl.DateTimeFormat(locale, {dateStyle: "medium", timeStyle: "short"});

  function applyStatus(reference: string, status: ReservationStatus) {
    const result = updateReservationStatus(reference, status);
    if (!result.ok) {
      setFeedback({key: result.reason === "notFound" ? "reservationNotFound" : "invalidStatusChange", error: true});
      return;
    }
    setFeedback({
      key: status === "confirmed"
        ? "reservationConfirmed"
        : status === "rejected"
          ? "reservationRejected"
          : result.refunded ? "reservationCancelledRefunded" : "reservationCancelled",
    });
  }

  return (
    <>
      {feedback && <p className={`mb-4 rounded-xl px-4 py-3 text-sm ${feedback.error ? "bg-[#f8e6df] text-[#842f22]" : "bg-[#e6ebdf] text-[#395136]"}`} role={feedback.error ? "alert" : "status"}>{t(feedback.key)}</p>}
      {!reservations.length && <p className="text-sm text-[#68584d]">{t("noReservations")}</p>}
      <ul className="divide-y divide-[#493426]/12">
        {reservations.map((reservation) => (
          <li className="py-4 first:pt-0 last:pb-0" key={reservation.reference}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold break-words">{(services.find((service) => service.id === reservation.serviceId)?.name ?? reservation.serviceName)[language]}</p>
                <p className="mt-0.5 text-sm text-[#68584d]">{t("sampleVisitor", {id: reservation.reference})} · {displayDate(reservation.date, locale)} · {reservation.time}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {reservation.priceCents === 0 && <span className="rounded-full bg-[#f3e5d2] px-3 py-1 text-sm font-medium">{common("free")}</span>}
                <ReservationStatusBadge status={reservation.status} />
              </div>
            </div>
            {actionMode !== "none" && (
              <div className="mt-3 flex flex-wrap gap-2">
                {reservation.status === "pending" && (
                  <button className={`${buttonStyles()} gap-2`} onClick={() => applyStatus(reservation.reference, "confirmed")} type="button"><Check aria-hidden="true" size={16} />{t("confirmReservation")}</button>
                )}
                {actionMode === "all" && reservation.status === "pending" && (
                  <button className={buttonStyles("secondary")} onClick={() => setPendingAction({reservation, status: "rejected"})} type="button">{t("rejectReservation")}</button>
                )}
                {actionMode === "all" && reservation.status === "confirmed" && (
                  <button className={buttonStyles("secondary")} onClick={() => setPendingAction({reservation, status: "cancelled"})} type="button">{t("cancelReservation")}</button>
                )}
              </div>
            )}
            {showHistory && (
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer font-semibold text-[#68584d]">{t("statusHistory")}</summary>
                <ol className="mt-2 border-l-2 border-[#c9a96e]/45 pl-4">
                  {reservation.history.map((entry, index) => (
                    <li className="py-1" key={`${entry.changedAt}-${entry.status}-${index}`}>
                      <ReservationStatusBadge status={entry.status} /> <span className="ml-1 text-[#68584d]">{historyDate.format(new Date(entry.changedAt))}</span>
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </li>
        ))}
      </ul>
      {pendingAction && (
        <ReservationActionDialog
          action={pendingAction.status}
          onClose={() => setPendingAction(undefined)}
          onConfirm={() => {
            applyStatus(pendingAction.reservation.reference, pendingAction.status);
            setPendingAction(undefined);
          }}
          payment={records.find((record) => record.reference === pendingAction.reservation.reference)}
          reservation={pendingAction.reservation}
        />
      )}
    </>
  );
}

function ReservationActionDialog({action, reservation, payment, onClose, onConfirm}: {
  action: "rejected" | "cancelled";
  reservation: DemoReservation;
  payment?: DemoPayment;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const t = useTranslations("AdminDemo");
  const locale = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const refundable = payment?.status === "paid" ? payment.receivedCents - payment.refundedCents : 0;

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog aria-labelledby="reservation-action-title" className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-lg rounded-3xl border border-[#c9a96e]/45 bg-[#fffaf3] p-5 text-[#493426] shadow-xl backdrop:bg-[#38271e]/65 sm:p-7" onCancel={(event) => {event.preventDefault(); onClose();}} ref={dialog}>
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-3xl" id="reservation-action-title">{t(action === "rejected" ? "rejectReservation" : "cancelReservation")}</h2>
          <p className="mt-1 text-sm text-[#68584d]">{reservation.reference}</p>
        </div>
        <button aria-label={t("closeReservationDialog")} className="grid size-11 shrink-0 place-items-center rounded-full border border-[#493426]/15 hover:bg-[#f3e5d2]" onClick={onClose} type="button"><X aria-hidden="true" size={20} /></button>
      </header>
      <p className="mt-5 leading-7">{t(action === "rejected" ? "rejectQuestion" : refundable > 0 ? "cancelPaidQuestion" : "cancelQuestion", {amount: euros(refundable, locale)})}</p>
      {refundable > 0 && <p className="mt-3 rounded-xl bg-[#f7ebd8] px-4 py-3 text-sm leading-6">{t("simulatedRefundNotice")}</p>}
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button className={buttonStyles("secondary")} onClick={onClose} type="button">{t("keepReservation")}</button>
        <button className={buttonStyles()} onClick={onConfirm} type="button">{t(action === "rejected" ? "confirmReject" : "confirmCancellation")}</button>
      </div>
    </dialog>
  );
}

function Workshops() {
  const t = useTranslations("AdminDemo");
  const {today, services} = useDemo();
  const locale = useLocale();
  const language = locale === "sl" ? "sl" : "en";

  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {(["children", "growth"] as const).map((item, index) => (
        <li className="demo-panel" key={item}>
          <h2 className="font-serif text-2xl break-words">{(services.find((service) => service.id === item) ?? seedServices.find((service) => service.id === item))?.name[language]}</h2>
          <p className="mt-2 leading-7 text-[#68584d]">{displayDate(addDays(today, 9 + index * 6), locale)} · {index ? "17:00" : "15:00"}</p>
          <p className="mt-1 text-sm font-semibold text-[#79523b]">{t("places", {count: index ? 8 : 6})}</p>
        </li>
      ))}
    </ul>
  );
}

function Gallery() {
  const service = useTranslations("Services");
  const language = useLocale() === "sl" ? "sl" : "en";
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {seedServices.map((item) => (
        <li className="overflow-hidden rounded-2xl border border-[#493426]/12 bg-white" key={item.id}>
          <div className="relative aspect-[4/3] bg-[#f3e5d2]">
            <Image alt={service(`${item.id}Alt`)} className="object-cover" fill sizes="(max-width: 1279px) 50vw, 25vw" src={item.image} />
          </div>
          <p className="p-3 text-sm font-medium">{item.name[language]}</p>
        </li>
      ))}
    </ul>
  );
}

function Settings() {
  const t = useTranslations("AdminDemo");
  const demo = useTranslations("Demo");
  const settings = [
    {label: t("siteName"), value: "AnnaGuara"},
    {label: t("siteLanguages"), value: "Slovenščina · English"},
    {label: t("timeZone"), value: demo("timezone")},
    {label: t("contactSetting"), value: t("disabledInDemo")},
  ];

  return (
    <dl className="demo-panel divide-y divide-[#493426]/12">
      {settings.map(({label, value}) => (
        <div className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-2 sm:gap-4" key={label}>
          <dt className="text-[#68584d]">{label}</dt>
          <dd className="font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
