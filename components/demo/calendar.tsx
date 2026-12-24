"use client";

import {ChevronLeft, ChevronRight} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";
import {useId, useState} from "react";

import {appointmentStatuses, calendarDate, dayKey, type AppointmentStatus} from "@/lib/demo/data";

type Props = {
  today: string;
  date: string;
  onSelect: (date: string) => void;
  availableDates: ReadonlySet<string>;
  dayStatuses?: ReadonlyMap<string, ReadonlySet<AppointmentStatus>>;
  firstDate?: string;
  lastDate?: string;
};

const dots: Record<AppointmentStatus, string> = {
  available: "bg-[#50764a]", pending: "bg-[#b57b21]", booked: "bg-[#a13c30]",
  partial: "border-2 border-[#b57b21] bg-white", full: "border-2 border-[#a13c30] bg-white",
};

export function DemoCalendar({today, date, onSelect, availableDates, dayStatuses, firstDate, lastDate}: Props) {
  const locale = useLocale();
  const t = useTranslations("Demo");
  const admin = useTranslations("AdminDemo");
  const labelId = useId();
  const [offset, setOffset] = useState(() => {
    const selected = date ? calendarDate(date) : calendarDate(today);
    const base = calendarDate(today);
    return (selected.getUTCFullYear() - base.getUTCFullYear()) * 12 + selected.getUTCMonth() - base.getUTCMonth();
  });
  const base = calendarDate(today);
  const year = base.getUTCFullYear();
  const month = base.getUTCMonth() + offset;
  const start = new Date(Date.UTC(year, month, 1));
  const end = new Date(Date.UTC(year, month + 1, 0));
  const mondayFirst = (start.getUTCDay() + 6) % 7;
  const monthLabel = new Intl.DateTimeFormat(locale, {month: "long", year: "numeric", timeZone: "UTC"}).format(start);
  const weekday = new Intl.DateTimeFormat(locale, {weekday: "short", timeZone: "UTC"});
  const fullWeekday = new Intl.DateTimeFormat(locale, {weekday: "long", timeZone: "UTC"});
  const fullDate = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, {dateStyle: "full", timeZone: "UTC"});
  const navClass = firstDate
    ? "grid size-10 shrink-0 place-items-center rounded-full border border-[#ddc6a9] bg-[#fffdf9] text-[#75452f] transition-colors enabled:hover:border-[#ad7558] enabled:hover:bg-[#f3e5d2] disabled:opacity-40"
    : "grid size-10 shrink-0 place-items-center rounded-full border border-[#493426]/18 bg-white text-[#493426] hover:bg-[#f3e5d2] disabled:opacity-35";
  const previousDisabled = Boolean(firstDate && firstDate.slice(0, 7) >= dayKey(start).slice(0, 7));
  const nextDisabled = Boolean(lastDate && lastDate.slice(0, 7) <= dayKey(start).slice(0, 7));

  return (
    <section aria-labelledby={labelId} className={firstDate
      ? "min-w-0 rounded-[1.25rem] border border-[#e9dac7] bg-[#fffcf7] p-2.5 sm:p-4"
      : "rounded-2xl border border-[#493426]/12 bg-[#fffcf7] p-2.5 sm:p-4"}>
      <div className="mb-3 flex items-center justify-between gap-1">
        <button aria-label={t("previousMonth")} className={navClass} disabled={previousDisabled} onClick={() => setOffset(offset - 1)} type="button"><ChevronLeft aria-hidden="true" size={18} /></button>
        <h3 aria-live="polite" className="text-center font-serif text-lg capitalize sm:text-2xl" id={labelId}>{monthLabel}</h3>
        <button aria-label={t("nextMonth")} className={navClass} disabled={nextDisabled} onClick={() => setOffset(offset + 1)} type="button"><ChevronRight aria-hidden="true" size={18} /></button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center sm:gap-1">
        {Array.from({length: 7}, (_, index) => new Date(Date.UTC(2024, 0, index + 1))).map((day) => (
          <abbr className="py-2 text-xs font-semibold text-[#68584d] no-underline sm:text-sm" key={day.getUTCDate()} title={fullWeekday.format(day)}>{weekday.format(day)}</abbr>
        ))}
        {Array.from({length: mondayFirst}, (_, index) => <span aria-hidden="true" key={`blank-${index}`} />)}
        {Array.from({length: end.getUTCDate()}, (_, index) => {
          const day = new Date(Date.UTC(year, month, index + 1));
          const key = dayKey(day);
          const available = availableDates.has(key);
          const statuses = appointmentStatuses.filter((status) => dayStatuses?.get(key)?.has(status));
          const selected = date === key;
          // A bounded calendar shows only bookable dates as actionable.
          const disabled = Boolean(firstDate && !available);
          const tone = selected
            ? "bg-[#493426] text-white"
            : available && !dayStatuses
              ? "bg-[#f3e5d2] font-semibold text-[#593a29] hover:bg-[#e8cdb5]"
              : "hover:bg-[#f3e5d2]";

          return (
            <button
              aria-current={key === today ? "date" : undefined}
              aria-label={dayStatuses ? [fullDate.format(day), ...statuses.map((status) => admin(`appointment_${status}`))].join(", ") : available ? t("availableDay", {date: fullDate.format(day)}) : fullDate.format(day)}
              aria-pressed={selected}
              className={`min-h-10 text-sm transition-colors disabled:bg-transparent disabled:text-[#78675b] ${tone} ${dayStatuses ? "flex flex-col items-center justify-center gap-1 rounded-lg py-1" : "rounded-xl tabular-nums duration-200 sm:min-h-11"}`}
              disabled={disabled}
              key={key}
              onClick={() => onSelect(key)}
              type="button"
            >
              {index + 1}
              {dayStatuses && <span aria-hidden="true" className="flex min-h-2 max-w-full flex-wrap items-center justify-center gap-0.5">
                {statuses.map((status) => <span className={`size-1.5 rounded-full sm:size-2 ${dots[status]} ${selected ? "ring-1 ring-white" : ""}`} key={status} />)}
              </span>}
            </button>
          );
        })}
      </div>
      {dayStatuses && <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-[#493426]/12 pt-3 text-xs">
        {appointmentStatuses.map((status) => <span className="inline-flex items-center gap-1.5" key={status}><span aria-hidden="true" className={`size-2 rounded-full ${dots[status]}`} />{admin(`appointment_${status}`)}</span>)}
      </div>}
    </section>
  );
}
