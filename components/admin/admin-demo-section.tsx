"use client";

import {CalendarDays, Clock3, ListChecks, Users} from "lucide-react";
import Image from "next/image";
import {useLocale, useTranslations} from "next-intl";
import {useState} from "react";

import {AppointmentSummary} from "@/components/admin/appointment-display";
import {ReservationButtons, ReservationDetails, ReservationStatusBadge, useReservationActions} from "@/components/admin/reservation-actions";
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
  addDays, appointmentRange, appointmentStart, appointmentTimeLabel, displayDate, isActiveReservation, reservationStatuses,
  type Appointment, type AppointmentStatus, type DemoReservation, type ReservationStatus,
} from "@/lib/demo/data";
import {euros} from "@/lib/demo/payments";
import type {StoredBookingSettings} from "@/lib/reservations/settings";
import type {StaffPaymentTotals} from "@/lib/reservations/staff-ledger";
import {seedServices} from "@/lib/demo/services";

export function AdminDemoSection({section, initialDate, paymentSettings, totals}: {
  section: DemoAdminSection; initialDate?: string; paymentSettings?: StoredBookingSettings; totals?: StaffPaymentTotals;
}) {
  const t = useTranslations("AdminDemo");
  const {persistentReservations} = useDemo();
  const ledgerIntro = persistentReservations && ["dashboard", "payments", "bookings", "availability"].includes(section);

  return (
    <>
      <header className="mb-6 mt-7 sm:mb-8">
        <h1 className="text-balance font-serif text-4xl leading-tight tracking-tight sm:text-5xl">{t(section)}</h1>
        <p className="mt-2 max-w-2xl leading-7 text-[#68584d]">{t(ledgerIntro ? `ledgerIntro_${section}` : `${section}Intro`)}</p>
      </header>
      {section === "dashboard" && <Dashboard totals={totals} />}
      {section === "calendar" && <CalendarView />}
      {section === "availability" && <DemoAvailability initialDate={initialDate} key={initialDate ?? "all"} />}
      {section === "bookings" && <Reservations />}
      {section === "payments" && <DemoPayments />}
      {section === "services" && <DemoServices />}
      {section === "meditations" && <DemoMeditations />}
      {section === "meditation-sales" && <DemoMeditationSales />}
      {section === "workshops" && <Workshops />}
      {section === "gallery" && <Gallery />}
      {section === "settings" && <><Settings />{(!persistentReservations || paymentSettings) && <DemoPaymentSettings stored={paymentSettings} />}</>}
    </>
  );
}

function Dashboard({totals}: {totals?: StaffPaymentTotals}) {
  const {now, appointments, services, reservations} = useDemo();
  const t = useTranslations("AdminDemo");
  const common = useTranslations("Common");
  const payments = useTranslations("Payments");
  const locale = useLocale();
  const openSlots = appointments.filter((item) => item.bookable);
  const active = reservations.filter((item) => isActiveReservation(item, now));
  const stats = [
    {label: "appointmentCount", value: appointments.length, icon: CalendarDays, href: "/admin/availability"},
    {label: "activeReservations", value: active.length, icon: ListChecks, href: "/admin/bookings"},
    {label: "participantCount", value: active.reduce((sum, item) => sum + item.participantCount, 0), icon: Users, href: "/admin/bookings"},
    {label: "availablePlaces", value: openSlots.reduce((sum, item) => sum + item.availablePlaces, 0), icon: Users, href: "/admin/availability"},
    {label: "upcomingSlots", value: openSlots.length, icon: Clock3, href: "/admin/availability"},
    {label: "pendingReservations", value: active.filter((item) => item.status === "pending").length, icon: Clock3, href: "/admin/bookings"},
    {label: "confirmedReservations", value: active.filter((item) => item.status === "confirmed" && appointmentStart(item) > now).length, icon: ListChecks, href: "/admin/bookings"},
    {label: "activeServices", value: services.filter((item) => item.active).length, icon: CalendarDays, href: "/admin/services"},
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
      {totals && <section className="demo-panel mt-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl">{payments("metricsTitle")}</h2>
          <Link className={buttonStyles("secondary")} href="/admin/payments">{t("payments")}</Link>
        </div>
        <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {([["grossMetric", totals.gross_cents], ["refundMetric", totals.refunded_cents],
            ["revenueMetric", totals.gross_cents - totals.refunded_cents], ["outstanding", totals.outstanding_cents]] as const)
            .map(([label, cents]) => <div key={label}><dt className="text-sm text-[#68584d]">{payments(label)}</dt>
              <dd className="font-serif text-3xl tabular-nums">{euros(cents, locale)}</dd></div>)}
        </dl>
        {totals.includes_simulated && <p className="mt-3 text-sm text-[#68584d]">{payments("simulatedTotals")}</p>}
      </section>}
      <section className="demo-panel mt-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl">{t("upcomingSlots")}</h2>
          <Link className={buttonStyles("secondary")} href="/admin/availability">{t("manageSlots")}</Link>
        </div>
        <AppointmentList appointments={openSlots.slice(0, 4)} />
      </section>
      <section className="demo-panel mt-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl">{t("recentReservations")}</h2>
          <Link className={buttonStyles("secondary")} href="/admin/bookings">{common("viewAll")}</Link>
        </div>
        <ReservationList reservations={active.slice(0, 4)} active quick />
      </section>
    </>
  );
}

function CalendarView() {
  const {today, appointments} = useDemo();
  const [date, setDate] = useState(today);
  const locale = useLocale();
  const t = useTranslations("AdminDemo");
  const dayStatuses = new Map<string, Set<AppointmentStatus>>();
  for (const appointment of appointments) {
    const statuses = dayStatuses.get(appointment.date) ?? new Set<AppointmentStatus>();
    statuses.add(appointment.status);
    dayStatuses.set(appointment.date, statuses);
  }
  const selected = appointments.filter((appointment) => appointment.date === date);
  const href = {pathname: "/admin/availability", query: {date}};

  return (
    <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
      <DemoCalendar
        availableDates={new Set()}
        date={date}
        dayStatuses={dayStatuses}
        onSelect={setDate}
        today={today}
      />
      <section className="demo-panel">
        <h2 className="mb-4 font-serif text-2xl">{displayDate(date, locale)}</h2>
        <AppointmentList appointments={selected} showDate={false} />
        <Link className={`${buttonStyles("secondary")} mt-5`} href={href}>{t(selected.length ? "manageSlots" : "addSlot")}</Link>
      </section>
    </div>
  );
}

function AppointmentList({appointments, showDate = true}: {appointments: Appointment[]; showDate?: boolean}) {
  const t = useTranslations("AdminDemo");
  if (!appointments.length) return <p className="text-sm text-[#68584d]" role="status">{t("noAppointments")}</p>;
  return (
    <ul className="divide-y divide-[#493426]/12">
      {appointments.map((appointment) => (
        <li className="py-3 first:pt-0 last:pb-0" key={appointment.slotId}>
          <AppointmentSummary appointment={appointment} showDate={showDate} />
        </li>
      ))}
    </ul>
  );
}

function Reservations() {
  const {reservations, now} = useDemo();
  const t = useTranslations("AdminDemo");
  const [tab, setTab] = useState<"active" | "history">("active");
  const [filter, setFilter] = useState<"all" | ReservationStatus>("all");
  const active = reservations.filter((reservation) => isActiveReservation(reservation, now));
  const history = reservations.filter((reservation) => !isActiveReservation(reservation, now));
  const list = (tab === "active" ? active : history).filter((reservation) => filter === "all" || reservation.status === filter);

  return (
    <section className="demo-panel">
      <div className="mb-5 grid gap-2 sm:grid-cols-2" role="group" aria-label={t("reservationGroup")}>
        {(["active", "history"] as const).map((value) => (
          <button aria-pressed={tab === value} className={`min-h-12 rounded-xl border px-3 py-2 text-sm font-semibold ${tab === value ? "border-[#493426] bg-[#493426] text-white" : "border-[#493426]/15 bg-[#fffaf3] hover:border-[#c9a96e]"}`} key={value} onClick={() => {setTab(value); setFilter("all");}} type="button">
            {t(value === "active" ? "activeReservations" : "reservationHistory")} ({value === "active" ? active.length : history.length})
          </button>
        ))}
      </div>
      <label className="mb-5 block max-w-xs">
        <span className="field-label">{t("statusFilter")}</span>
        <SelectField onChange={(event) => {
          const value = event.target.value;
          setFilter(value === "all" ? "all" : reservationStatuses.find((status) => status === value) ?? "all");
        }} value={filter}>
          {["all", ...reservationStatuses].map((item) => <option key={item} value={item}>{t(item)}</option>)}
        </SelectField>
      </label>
      <ReservationList reservations={list} active={tab === "active"} />
    </section>
  );
}

function ReservationList({reservations, active, quick = false}: {
  reservations: DemoReservation[]; active: boolean; quick?: boolean;
}) {
  const {records, persistentReservations} = useDemo();
  const t = useTranslations("AdminDemo");
  const common = useTranslations("Common");
  const demo = useTranslations("Demo");
  const locale = useLocale();
  const language = locale === "sl" ? "sl" : "en";
  const actions = useReservationActions();
  const capacity = useTranslations("Capacity");
  return (
    <>
      {actions.feedback}
      {!reservations.length && <p className="text-sm text-[#68584d]">{t("noReservations")}</p>}
      <ul className="divide-y divide-[#493426]/12">
        {reservations.map((reservation) => (
          <li className="py-4 first:pt-0 last:pb-0" key={reservation.reference}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold break-words">{reservation.serviceName[language]}</p>
                <p className="mt-1 text-sm text-[#68584d]">{persistentReservations ? [reservation.contact?.name, reservation.reference].filter(Boolean).join(" · ") : t("sampleVisitor", {id: reservation.reference})} · {displayDate(reservation.date, locale)} · {appointmentRange(reservation, locale)} · {demo("minutes", {count: reservation.duration})}</p>
                <p className="mt-1 text-sm font-semibold">{capacity(`${reservation.participantTerm}Count`, {count: reservation.participantCount})} · {reservation.totalPriceCents === 0 ? common("free") : euros(reservation.totalPriceCents, locale)}</p>
              </div>
              <ReservationStatusBadge status={reservation.status} />
            </div>
            {active && (!quick || reservation.status === "pending") && <div className="mt-3"><ReservationButtons reservation={reservation} onAction={actions.request} quick={quick} busy={actions.busy} /></div>}
            {!quick && !active && <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-semibold text-[#68584d]">{t("viewReservationDetails")}</summary>
              <div className="mt-3"><ReservationDetails reservation={reservation} payment={records.find((item) => item.reference === reservation.reference)} /></div>
            </details>}
          </li>
        ))}
      </ul>
      {actions.dialog}
    </>
  );
}

function Workshops() {
  const t = useTranslations("AdminDemo");
  const {today, services, appointments, persistentServices, persistentAppointments} = useDemo();
  const locale = useLocale();
  const language = locale === "sl" ? "sl" : "en";

  const workshops = persistentAppointments
    ? appointments.filter(item => item.serviceId === "children" || item.serviceId === "growth").map(item => ({
      id: item.slotId, name: item.serviceName, date: item.date, time: item.time, places: item.bookable ? item.availablePlaces : 0,
    }))
    : ["children", "growth"].map((id, index) => ({
      id, name: (services.find(service => service.id === id) ?? (!persistentServices ? seedServices.find(service => service.id === id) : undefined))?.name,
      date: addDays(today, 9 + index * 6), time: index ? "17:00" : "15:00", places: index ? 8 : 6,
    }));
  if (!workshops.length) return <p role="status">{t("noAppointments")}</p>;
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {workshops.map(item => (
        <li className="demo-panel" key={item.id}>
          <h2 className="font-serif text-2xl break-words">{item.name?.[language]}</h2>
          <p className="mt-2 leading-7 text-[#68584d]">{displayDate(item.date, locale)} · {appointmentTimeLabel(item)}</p>
          <p className="mt-1 text-sm font-semibold text-[#79523b]">{t("places", {count: item.places})}</p>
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
