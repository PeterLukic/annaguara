import {getTranslations} from "next-intl/server";

import {ServiceCard} from "./service-card";

const services = [
  {id: "individual", image: "/images/individual-session.png"},
  {id: "children", image: "/images/creative-children.png"},
  {id: "growth", image: "/images/personal-growth.png"},
  {id: "harmony", image: "/images/relaxation-harmony.png"},
] as const;

export async function ServiceGrid({limit}: {limit?: number}) {
  const t = await getTranslations("Services");
  const common = await getTranslations("Common");
  const items = typeof limit === "number" ? services.slice(0, limit) : services;

  return (
    <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((service, index) => (
        <ServiceCard
          action={common("book")}
          alt={t(`${service.id}Alt`)}
          availability={common("available")}
          description={t(`${service.id}Description`)}
          duration={common("byArrangement")}
          durationLabel={common("duration")}
          image={service.image}
          key={service.id}
          name={t(`${service.id}Name`)}
          price={common("byArrangement")}
          priceLabel={common("price")}
          priority={index < 2}
        />
      ))}
    </div>
  );
}
