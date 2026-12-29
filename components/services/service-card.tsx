import {Clock3, Euro, Sparkles} from "lucide-react";
import Image from "next/image";

import {isStoredServiceImage, serviceImageSource} from "@/lib/services/images";
import {Link} from "@/i18n/navigation";
import {buttonStyles} from "@/components/ui/button-styles";

type ServiceCardProps = {
  image: string;
  name: string;
  description: string;
  details?: {label: string; text: string};
  durationLabel: string;
  duration: string;
  priceLabel: string;
  price: string;
  availability: string;
  action: string;
  serviceId: string;
  preload?: boolean;
};

export function ServiceCard({
  image,
  name,
  description,
  details,
  durationLabel,
  duration,
  priceLabel,
  price,
  availability,
  action,
  serviceId,
  preload = false,
}: ServiceCardProps) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[2rem] border border-[#493426]/8 bg-white shadow-[0_20px_60px_rgba(73,52,38,0.08)] transition duration-500 hover:-translate-y-1.5 hover:shadow-[0_28px_70px_rgba(73,52,38,0.14)]">
      <div className="relative aspect-[4/4.7] shrink-0 overflow-hidden bg-[#f3e5d2]">
        <Image
          alt=""
          className="object-cover transition duration-700 ease-out group-hover:scale-[1.035]"
          fill
          preload={preload && !image.startsWith("data:")}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          src={serviceImageSource(image)}
          unoptimized={image.startsWith("data:") || isStoredServiceImage(image)}
        />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#493426]/40 to-transparent" />
        <span className="absolute bottom-5 left-5 inline-flex items-center gap-2 rounded-full bg-[#fff8ee]/92 px-3.5 py-2 text-xs font-semibold text-[#493426] backdrop-blur">
          <Sparkles aria-hidden="true" size={14} />
          {availability}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col break-words p-6 sm:p-7">
        <h3 className="font-serif text-[1.7rem] leading-tight text-[#493426]">{name}</h3>
        <p className="mb-5 mt-3 flex-1 text-base leading-7 text-[#68584d]">{description}</p>
        {details && (
          <details className="mb-4 text-sm leading-6 text-[#68584d]">
            <summary className="cursor-pointer font-semibold text-[#493426]">{details.label}</summary>
            <p className="mt-2 whitespace-pre-wrap">{details.text}</p>
          </details>
        )}
        <dl className="grid grid-cols-2 gap-3 border-y border-[#493426]/8 py-4 text-sm text-[#68584d]">
          <div>
            <dt className="flex items-center gap-1.5 font-semibold text-[#493426]"><Clock3 aria-hidden="true" size={14} />{durationLabel}</dt>
            <dd className="mt-1">{duration}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 font-semibold text-[#493426]"><Euro aria-hidden="true" size={14} />{priceLabel}</dt>
            <dd className="mt-1">{price}</dd>
          </div>
        </dl>
        <Link aria-label={`${action} — ${name}`} className={`${buttonStyles("secondary")} mt-6 w-full`} href={{pathname: "/booking", query: {service: serviceId}}}>
          {action}
        </Link>
      </div>
    </article>
  );
}
