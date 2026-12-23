"use client";

import {ChevronLeft, ChevronRight} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";
import {useId, useState} from "react";

import {calendarDate, dayKey} from "@/lib/demo/data";

type Props = {
  today: string;
  date: string;
  onSelect: (date: string) => void;
  availableDates: ReadonlySet<string>;
  occupiedDates?: ReadonlySet<string>;
  firstDate?: string;
  lastDate?: string;
};

export function DemoCalendar({today, date, onSelect, availableDates, occupiedDates, firstDate, lastDate}: Props) {
  const locale = useLocale();
  const t = useTranslations("Demo");
  const labelId = useId();
  const [offset, setOffset] = useState(0);
  const base = calendarDate(today);
  const year = base.getUTCFullYear();
  const month = base.getUTCMonth() + offset;
  const start = new Date(Date.UTC(year, month, 1));
  const end = new Date(Date.UTC(year, month + 1, 0));
  const mondayFirst = (start.getUTCDay() + 6) % 7;
  const monthLabel = new Intl.DateTimeFormat(locale, {month: "long", year: "numeric", timeZone: "UTC"}).format(start);
  const weekday = new Intl.DateTimeFormat(locale, {weekday: "short", timeZone: "UTC"});
  const fullWeekday = new Intl.DateTimeFormat(locale, {weekday: "long", timeZone: "UTC"});
  const fullDate = new Intl.DateTimeFormat(locale, {dateStyle: "full", timeZone: "UTC"});
  const navClass = "grid size-10 shrink-0 place-items-center rounded-full border border-[#493426]/18 bg-white text-[#493426] hover:bg-[#f3e5d2] disabled:opacity-35";
  const previousDisabled = Boolean(firstDate && firstDate.slice(0, 7) >= dayKey(start).slice(0, 7));
  const nextDisabled = Boolean(lastDate && lastDate.slice(0, 7) <= dayKey(start).slice(0, 7));

  return (
    <section aria-labelledby={labelId} className="rounded-2xl border border-[#493426]/12 bg-[#fffcf7] p-2.5 sm:p-4">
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
          const occupied = occupiedDates?.has(key) ?? false;
          const marked = available || occupied;
          const selected = date === key;
          // A bounded calendar shows only bookable dates as actionable.
          const disabled = Boolean(firstDate && !marked);
          const tone = selected
            ? "bg-[#493426] text-white"
            : available
              ? "bg-[#f3e5d2] font-semibold hover:bg-[#eddbc2]"
              : occupied ? "bg-[#f4dfb9] font-semibold text-[#6d491f] hover:bg-[#ecd29f]" : "hover:bg-[#f3e5d2]";

          return (
            <button
              aria-current={key === today ? "date" : undefined}
              aria-label={available ? t("availableDay", {date: fullDate.format(day)}) : occupied ? t("occupiedDay", {date: fullDate.format(day)}) : fullDate.format(day)}
              aria-pressed={selected}
              className={`min-h-10 rounded-lg text-sm transition-colors disabled:bg-transparent disabled:text-[#78675b] ${tone}`}
              disabled={disabled}
              key={key}
              onClick={() => onSelect(key)}
              type="button"
            >
              {index + 1}
            </button>
          );
        })}
      </div>
    </section>
  );
}
