"use client";

import {useLocale, useTranslations} from "next-intl";

import {useDemo} from "@/components/demo/demo-provider";
import {euros} from "@/lib/demo/payments";
import {ServiceCard} from "./service-card";

export function ServiceGrid({showDetails = false}: {showDetails?: boolean}) {
  const t = useTranslations("Services");
  const common = useTranslations("Common");
  const demo = useTranslations("Demo");
  const capacity = useTranslations("Capacity");
  const locale = useLocale();
  const language = locale === "sl" ? "sl" : "en";
  const {services, catalogUnavailable} = useDemo();
  if (catalogUnavailable) return <p className="demo-panel" role="alert">{t("unavailable")}</p>;
  const items = services.filter((service) => service.active);

  if (!items.length) return <p className="demo-panel" role="status">{t("noActive")}</p>;

  return (
    <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((service, index) => (
        <ServiceCard
          action={common("book")}
          availability={demo("sampleService")}
          description={service.shortDescription[language]}
          details={showDetails ? {label: t("details"), text: service.fullDescription[language]} : undefined}
          duration={demo("minutes", {count: service.duration})}
          durationLabel={common("duration")}
          image={service.image}
          key={service.id}
          name={service.name[language]}
          price={service.priceCents === 0 ? common("free") : euros(service.priceCents, locale)}
          priceLabel={service.serviceType === "group" && service.priceCents > 0 ? capacity(service.pricingMode) : common("price")}
          preload={index < 2}
          serviceId={service.id}
        />
      ))}
    </div>
  );
}
