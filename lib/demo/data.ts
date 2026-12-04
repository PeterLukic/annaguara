import {BUSINESS_TIME_ZONE} from "@/lib/site";

export const demoServices = [
  {id: "individual", image: "/images/individual-session.png", duration: 60, priceCents: 6000, times: ["09:00", "11:00", "15:30"]},
  {id: "children", image: "/images/creative-children.png", duration: 75, priceCents: 3000, times: ["10:00", "14:00", "16:30"]},
  {id: "growth", image: "/images/personal-growth.png", duration: 90, priceCents: 5000, times: ["09:30", "13:00", "17:00"]},
  {id: "harmony", image: "/images/relaxation-harmony.png", duration: 45, priceCents: 4500, times: ["10:30", "12:30", "16:00"]},
] as const;

export type DemoService = (typeof demoServices)[number];
export type DemoSlot = {id: string; date: string; time: string; serviceId: DemoService["id"]};

// Date keys represent calendar days in Ljubljana. UTC methods do date-only arithmetic.
export function todayInLjubljana(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: BUSINESS_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (key: string) => parts.find((value) => value.type === key)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function calendarDate(key: string) {
  return new Date(`${key}T12:00:00Z`);
}

export function addDays(key: string, days: number) {
  const date = calendarDate(key);
  date.setUTCDate(date.getUTCDate() + days);
  return dayKey(date);
}

export function displayDate(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {dateStyle: "long", timeZone: "UTC"}).format(calendarDate(date));
}

export function demoSlotsFor(today: string, service: DemoService) {
  const result: DemoSlot[] = [];

  for (let offset = 1; offset <= 45; offset++) {
    const date = addDays(today, offset);
    const weekday = calendarDate(date).getUTCDay();
    if (weekday === 0 || weekday === 6 || (offset + service.duration) % 4 === 0) continue;

    for (const [index, time] of service.times.entries()) {
      if ((offset + index) % 3 === 0) continue;
      result.push({id: `${service.id}-${date}-${time}`, date, time, serviceId: service.id});
    }
  }

  return result;
}

export function initialAdminSlots(today: string) {
  return demoServices.flatMap((service, index) => demoSlotsFor(today, service).slice(index * 2, index * 2 + 3));
}
