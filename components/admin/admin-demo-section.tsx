"use client";

import {CalendarDays, Clock3, ListChecks} from "lucide-react";
import Image from "next/image";
import {useLocale, useTranslations} from "next-intl";
import {useState} from "react";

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
import {addDays, displayDate, type DemoReservation, type DemoSlot} from "@/lib/demo/data";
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
  const {slots, services, reservations} = useDemo();
  const t = useTranslations("AdminDemo");
  const common = useTranslations("Common");
  const nextSlots = [...slots].sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)).slice(0, 4);
  const stats = [
    {label: "availability", value: slots.length, icon: Clock3},
    {label: "bookings", value: reservations.length, icon: ListChecks},
    {label: "services", value: services.length, icon: CalendarDays},
  ] as const;

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        {stats.map(({label, value, icon: Icon}) => (
          <Link className="demo-panel flex items-center gap-3 !p-4 transition hover:border-[#c9a96e] hover:bg-[#fffcf7]" href={`/admin/${label}`} key={label}>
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
        <ReservationList reservations={reservations.slice(0, 4)} />
      </section>
    </>
  );
}

function CalendarView() {
  const {today, slots} = useDemo();
  const [date, setDate] = useState(today);
  const locale = useLocale();
  const t = useTranslations("AdminDemo");

  return (
    <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
      <DemoCalendar availableDates={new Set(slots.map((slot) => slot.date))} date={date} onSelect={setDate} today={today} />
      <section aria-live="polite" className="demo-panel">
        <h2 className="mb-4 font-serif text-2xl">{displayDate(date, locale)}</h2>
        <SlotList slots={slots.filter((slot) => slot.date === date).sort((a, b) => a.time.localeCompare(b.time))} />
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

function Reservations() {
  const {reservations} = useDemo();
  const t = useTranslations("AdminDemo");
  const [filter, setFilter] = useState("all");

  return (
    <section className="demo-panel">
      <label className="mb-5 block max-w-xs">
        <span className="field-label">{t("statusFilter")}</span>
        <SelectField onChange={(event) => setFilter(event.target.value)} value={filter}>
          {["all", "confirmed", "pending"].map((item) => <option key={item} value={item}>{t(item)}</option>)}
        </SelectField>
      </label>
      <ReservationList reservations={reservations.filter((reservation) => filter === "all" || reservation.status === filter)} />
    </section>
  );
}

function ReservationList({reservations}: {reservations: DemoReservation[]}) {
  const {services} = useDemo();
  const t = useTranslations("AdminDemo");
  const common = useTranslations("Common");
  const locale = useLocale();
  const language = locale === "sl" ? "sl" : "en";

  return (
    <ul className="divide-y divide-[#493426]/12">
      {reservations.map((reservation) => (
        <li className="flex flex-wrap items-start justify-between gap-2 py-4 first:pt-0 last:pb-0" key={reservation.reference}>
          <div className="min-w-0">
            <p className="font-semibold break-words">{(services.find((service) => service.id === reservation.serviceId)?.name ?? reservation.serviceName)[language]}</p>
            <p className="mt-0.5 text-sm text-[#68584d]">{t("sampleVisitor", {id: reservation.reference})} · {displayDate(reservation.date, locale)} · {reservation.time}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {reservation.priceCents === 0 && <span className="rounded-full bg-[#f3e5d2] px-3 py-1 text-sm font-medium">{common("free")}</span>}
            <span className={`rounded-full px-3 py-1 text-sm font-medium ${reservation.status === "confirmed" ? "bg-[#eee9d9]" : "bg-[#f8e6df]"}`}>{t(reservation.status)}</span>
          </div>
        </li>
      ))}
    </ul>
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
