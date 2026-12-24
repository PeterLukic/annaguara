import {Check, Clock3, Flower2, Leaf, Palette, Sparkles, Sprout, UserRound, type LucideIcon} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";

import {euros} from "@/lib/demo/payments";
import type {DemoService} from "@/lib/demo/services";

const serviceIcons: Record<string, LucideIcon> = {
  individual: UserRound,
  children: Palette,
  growth: Sprout,
  harmony: Leaf,
  "group-meditation": Flower2,
};

export function BookingServiceCards({services, selectedId, onSelect}: {
  services: DemoService[];
  selectedId: string;
  onSelect: (service: DemoService) => void;
}) {
  const t = useTranslations("BookingDemo");
  const common = useTranslations("Common");
  const demo = useTranslations("Demo");
  const capacity = useTranslations("Capacity");
  const locale = useLocale();

  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 text-sm font-semibold">{t("selectService")}</legend>
      <div className="grid gap-3 sm:auto-rows-fr sm:grid-cols-2 lg:grid-cols-3">
        {services.map((service) => {
          const Icon = serviceIcons[service.id] ?? Sparkles;
          const selected = service.id === selectedId;
          return (
            <label className="relative min-w-0 cursor-pointer" key={service.id}>
              <input
                checked={selected}
                className="peer sr-only"
                name="booking-service"
                onChange={() => onSelect(service)}
                type="radio"
                value={service.id}
              />
              <span className={`relative grid h-full grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 rounded-[1.125rem] border p-3.5 shadow-[0_3px_10px_rgb(73_52_38/0.04)] transition duration-200 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-[#493426] sm:flex sm:flex-col sm:items-start sm:gap-2.5 sm:p-4 ${selected
                ? "border-[#995f43] bg-[#f8ecdc] ring-1 ring-inset ring-[#995f43]"
                : "border-[#e5d6c5] bg-[#fffdf9] hover:border-[#c9a96e] hover:shadow-[0_6px_16px_rgb(73_52_38/0.08)] motion-safe:hover:-translate-y-0.5"}`}>
                <span className={`row-span-2 grid size-9 shrink-0 place-items-center rounded-full text-[#8b5339] ${selected ? "bg-[#f0d7bc]" : "bg-[#f8efdf]"}`}>
                  <Icon aria-hidden="true" size={21} strokeWidth={1.6} />
                </span>
                <span aria-hidden="true" className={`absolute right-3.5 top-3.5 grid size-5 place-items-center rounded-full border transition-colors ${selected ? "border-[#895237] bg-[#895237] text-white" : "border-[#c9b29a] bg-white"}`}>
                  {selected && <Check size={14} strokeWidth={2.5} />}
                </span>
                <span className="min-w-0 max-w-full pr-6 font-serif text-lg leading-tight text-pretty [overflow-wrap:anywhere] sm:pr-0">
                  {service.name[locale === "sl" ? "sl" : "en"]}
                </span>
                <span className="mt-auto flex w-full flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm tabular-nums">
                  <span className="inline-flex items-center gap-1 text-xs text-[#68584d]">
                    <Clock3 aria-hidden="true" size={14} />
                    <span className="sr-only">{common("duration")}</span>
                    {demo("minutes", {count: service.duration})}
                  </span>
                  <span className="font-semibold text-[#79452e]">
                    <span className="sr-only">{service.serviceType === "group" ? capacity(service.pricingMode) : common("price")} </span>
                    {service.priceCents === 0 ? common("free") : euros(service.priceCents, locale)}
                  </span>
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
