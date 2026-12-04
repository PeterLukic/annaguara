import {getTranslations} from "next-intl/server";

import {demoServices} from "@/lib/demo/data";
import {ServiceCard} from "./service-card";

export async function ServiceGrid({limit}: {limit?: number}) {
  const t = await getTranslations("Services");
  const common = await getTranslations("Common");
  const demo = await getTranslations("Demo");
  const items = typeof limit === "number" ? demoServices.slice(0, limit) : demoServices;

  return (
    <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((service, index) => (
        <ServiceCard
          action={common("book")}
          alt={t(`${service.id}Alt`)}
          availability={demo("sampleService")}
          description={t(`${service.id}Description`)}
          duration={demo("minutes", {count: service.duration})}
          durationLabel={common("duration")}
          image={service.image}
          key={service.id}
          name={t(`${service.id}Name`)}
          price={common("byArrangement")}
          priceLabel={common("price")}
          priority={index < 2}
          serviceId={service.id}
        />
      ))}
    </div>
  );
}
