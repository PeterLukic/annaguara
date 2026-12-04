"use client";

import {CalendarDays, Clock3, ListChecks} from "lucide-react";
import Image from "next/image";
import {useLocale, useTranslations} from "next-intl";
import {useState} from "react";

import {useAdminDemo} from "@/components/admin/admin-demo-shell";
import {DemoAvailability} from "@/components/admin/demo-availability";
import {DemoPayments} from "@/components/admin/demo-payments";
import {DemoPaymentSettings} from "@/components/admin/demo-payment-settings";
import {DemoCalendar} from "@/components/demo/calendar";
import {buttonStyles} from "@/components/ui/button-styles";
import {SelectField} from "@/components/ui/select-field";
import {Link} from "@/i18n/navigation";
import type {DemoAdminSection} from "@/lib/demo/admin-sections";
import {addDays, demoServices, displayDate, type DemoSlot} from "@/lib/demo/data";

const exampleReservations = [
  {id: "A", days: 2, time: "10:00", service: "individual", status: "confirmed"},
  {id: "B", days: 4, time: "15:30", service: "harmony", status: "pending"},
  {id: "C", days: 7, time: "09:30", service: "growth", status: "confirmed"},
] as const;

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
      {section === "services" && <Services />}
      {section === "workshops" && <Workshops />}
      {section === "gallery" && <Gallery />}
      {section === "settings" && <><Settings /><DemoPaymentSettings /></>}
    </>
  );
}

function Dashboard() {
  const {slots} = useAdminDemo();
  const t = useTranslations("AdminDemo");
  const nextSlots = [...slots].sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)).slice(0, 4);
  const stats = [
    {label: "availability", value: slots.length, icon: Clock3},
    {label: "bookings", value: exampleReservations.length, icon: ListChecks},
    {label: "services", value: demoServices.length, icon: CalendarDays},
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
    </>
  );
}

function CalendarView() {
  const {today, slots} = useAdminDemo();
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
  const service = useTranslations("Services");
  const locale = useLocale();

  if (!slots.length) return <p className="text-sm text-[#68584d]">{t("noSlots")}</p>;

  return (
    <ul className="divide-y divide-[#493426]/12">
      {slots.map((slot) => (
        <li className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0" key={slot.id}>
          <span className="font-semibold">{service(`${slot.serviceId}Name`)}</span>
          <span className="text-sm tabular-nums text-[#68584d]">{displayDate(slot.date, locale)} · {slot.time}</span>
        </li>
      ))}
    </ul>
  );
}

function Reservations() {
  const {today} = useAdminDemo();
  const t = useTranslations("AdminDemo");
  const service = useTranslations("Services");
  const locale = useLocale();
  const [filter, setFilter] = useState("all");

  return (
    <section className="demo-panel">
      <label className="mb-5 block max-w-xs">
        <span className="field-label">{t("statusFilter")}</span>
        <SelectField onChange={(event) => setFilter(event.target.value)} value={filter}>
          {["all", "confirmed", "pending"].map((item) => <option key={item} value={item}>{t(item)}</option>)}
        </SelectField>
      </label>
      <ul className="divide-y divide-[#493426]/12">
        {exampleReservations.filter((reservation) => filter === "all" || reservation.status === filter).map((reservation) => (
          <li className="flex flex-wrap items-start justify-between gap-2 py-4 first:pt-0 last:pb-0" key={reservation.id}>
            <div>
              <p className="font-semibold">{service(`${reservation.service}Name`)}</p>
              <p className="mt-0.5 text-sm text-[#68584d]">{t("sampleVisitor", {id: reservation.id})} · {displayDate(addDays(today, reservation.days), locale)} · {reservation.time}</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-sm font-medium ${reservation.status === "confirmed" ? "bg-[#eee9d9]" : "bg-[#f8e6df]"}`}>{t(reservation.status)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Services() {
  const serviceText = useTranslations("Services");
  const demo = useTranslations("Demo");
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {demoServices.map((service) => (
        <li className="demo-panel" key={service.id}>
          <h2 className="font-serif text-2xl">{serviceText(`${service.id}Name`)}</h2>
          <p className="mt-2 text-sm font-semibold text-[#79523b]">{demo("minutes", {count: service.duration})}</p>
          <p className="mt-2 leading-7 text-[#68584d]">{serviceText(`${service.id}Description`)}</p>
        </li>
      ))}
    </ul>
  );
}

function Workshops() {
  const t = useTranslations("AdminDemo");
  const service = useTranslations("Services");
  const {today} = useAdminDemo();
  const locale = useLocale();

  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {(["children", "growth"] as const).map((item, index) => (
        <li className="demo-panel" key={item}>
          <h2 className="font-serif text-2xl">{service(`${item}Name`)}</h2>
          <p className="mt-2 leading-7 text-[#68584d]">{displayDate(addDays(today, 9 + index * 6), locale)} · {index ? "17:00" : "15:00"}</p>
          <p className="mt-1 text-sm font-semibold text-[#79523b]">{t("places", {count: index ? 8 : 6})}</p>
        </li>
      ))}
    </ul>
  );
}

function Gallery() {
  const service = useTranslations("Services");
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {demoServices.map((item) => (
        <li className="overflow-hidden rounded-2xl border border-[#493426]/12 bg-white" key={item.id}>
          <div className="relative aspect-[4/3] bg-[#f3e5d2]">
            <Image alt={service(`${item.id}Alt`)} className="object-cover" fill sizes="(max-width: 1279px) 50vw, 25vw" src={item.image} />
          </div>
          <p className="p-3 text-sm font-medium">{service(`${item.id}Name`)}</p>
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
