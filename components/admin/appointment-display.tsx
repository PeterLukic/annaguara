"use client";

import {useLocale, useTranslations} from "next-intl";
import {useDemo} from "@/components/demo/demo-provider";
import {appointmentRange, appointmentStart, displayDate, type Appointment, type AppointmentStatus} from "@/lib/demo/data";

export const appointmentColors: Record<AppointmentStatus, {badge: string; dot: string}> = {
  available: {badge: "bg-[#e6ebdf] text-[#395136]", dot: "bg-[#50764a]"},
  pending: {badge: "bg-[#f7ebd8] text-[#6d491f]", dot: "bg-[#b57b21]"},
  booked: {badge: "bg-[#f8e6df] text-[#842f22]", dot: "bg-[#a13c30]"},
  partial: {badge: "bg-[#f7ebd8] text-[#6d491f]", dot: "bg-[#b57b21]"},
  full: {badge: "bg-[#f8e6df] text-[#842f22]", dot: "bg-[#a13c30]"},
};

export function AppointmentBadge({status}: {status: AppointmentStatus}) {
  const t = useTranslations("AdminDemo");
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${appointmentColors[status].badge}`}><span aria-hidden="true" className={`size-2 rounded-full ${appointmentColors[status].dot}`} />{t(`appointment_${status}`)}</span>;
}

export function AppointmentSummary({appointment, showDate = true}: {appointment: Appointment; showDate?: boolean}) {
  const locale = useLocale();
  const demo = useTranslations("Demo");
  const serviceText = useTranslations("ServiceManagement");
  const {services, now} = useDemo();
  const capacity = useTranslations("Capacity");
  const inactive = services.some((item) => item.id === appointment.serviceId && !item.active);
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="font-semibold break-words">{appointment.serviceName[locale === "sl" ? "sl" : "en"]}</p>
        {inactive && <p className="mt-1 text-xs font-medium text-[#68584d]">{serviceText("inactive")}</p>}
        {appointmentStart(appointment) <= now && <p className="mt-1 text-xs font-medium text-[#68584d]">{capacity("ongoing")}</p>}
        {showDate && <p className="mt-1 text-sm text-[#68584d]">{displayDate(appointment.date, locale)}</p>}
        <p className="mt-1 text-sm tabular-nums text-[#68584d]">
          {appointmentRange(appointment, locale)} · {demo("minutes", {count: appointment.duration})}
        </p>
      </div>
      <AppointmentBadge status={appointment.status} />
      {appointment.serviceType === "group" && <div className="w-full min-w-0 space-y-2 text-sm">
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
          <strong className="tabular-nums">{capacity("occupied")} {appointment.occupiedPlaces} / {appointment.capacity}</strong>
          <span>{capacity("activeCount", {count: appointment.activeReservations.length})}</span>
        </div>
        <div aria-label={capacity("occupied")} aria-valuemax={appointment.capacity} aria-valuemin={0} aria-valuenow={appointment.occupiedPlaces} className="h-2 overflow-hidden rounded-full bg-[#eee5d9]" role="progressbar">
          <div className={`h-full rounded-full ${appointmentColors[appointment.status].dot}`} style={{width: `${100 * appointment.occupiedPlaces / appointment.capacity}%`}} />
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[#68584d]">
          <span>{capacity("confirmedPlaces", {count: appointment.confirmedPlaces})}</span>
          <span>{capacity("pendingPlaces", {count: appointment.pendingPlaces})}</span>
          <span>{capacity(appointment.bookable ? "remaining" : "unoccupied", {count: appointment.availablePlaces})}</span>
        </div>
      </div>}
    </div>
  );
}
