"use client";

import {Clock3, Download, Headphones, ShoppingBag} from "lucide-react";
import Image from "next/image";
import {useFormatter, useTranslations} from "next-intl";
import {useState} from "react";

import {buttonStyles} from "@/components/ui/button-styles";
import type {PublicMeditation} from "@/lib/meditations";

const actionIcons = {preview: Headphones, download: Download, purchase: ShoppingBag};
type Action = keyof typeof actionIcons;

export function MeditationCard({meditation}: {meditation: PublicMeditation}) {
  const t = useTranslations("Meditations");
  const demo = useTranslations("Demo");
  const common = useTranslations("Common");
  const format = useFormatter();
  const [action, setAction] = useState<Action>();
  const isFree = meditation.priceCents === 0;
  const price = isFree ? common("free") : format.number(meditation.priceCents / 100, {style: "currency", currency: "EUR"});
  const actions: Action[] = ["preview", isFree ? "download" : "purchase"];

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[2rem] border border-[#493426]/10 bg-[#fffcf7] shadow-[0_16px_50px_rgba(73,52,38,0.08)]">
      <div className="relative aspect-[16/9] overflow-hidden bg-[#f3e5d2]">
        <Image
          alt={meditation.cover.alt}
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035]"
          fill
          sizes="(max-width: 639px) 100vw, (max-width: 1152px) 50vw, 560px"
          src={meditation.cover.src}
          unoptimized={meditation.cover.src.startsWith("data:")}
        />
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#38271e]/45 to-transparent" />
        <span className="absolute bottom-4 left-4 max-w-[calc(100%-2.5rem)] break-words rounded-full bg-[#fff8ee] px-3 py-1.5 text-xs font-semibold text-[#493426] sm:left-5">
          {meditation.category}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-6 lg:p-7">
        <h2 className="text-balance break-words font-serif text-[1.75rem] leading-tight text-[#493426] lg:text-3xl">{meditation.title}</h2>
        <p className="mt-3 flex-1 text-pretty leading-7 text-[#68584d]">{meditation.description}</p>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-y border-[#c9a96e]/35 py-3 text-sm">
          <span className="inline-flex items-center gap-2 text-[#68584d]">
            <Clock3 aria-hidden="true" className="shrink-0 text-[#9d6047]" size={17} />
            {demo("minutes", {count: meditation.durationMinutes})}
          </span>
          <div className="flex flex-wrap items-center gap-2 font-semibold text-[#493426]">
            {!isFree && <span className="rounded-full bg-[#f3e5d2] px-2.5 py-1 text-xs">{t("paidStatus")}</span>}
            <span className={isFree ? "rounded-full bg-[#e6ebdf] px-2.5 py-1 text-[#395136]" : "tabular-nums"}>
              <span className="sr-only">{common("price")} </span>{price}
            </span>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2.5">
          {actions.map((option) => {
            const Icon = actionIcons[option];
            const label = t(`actions.${option}`);
            return (
              <button
                aria-label={`${label} — ${meditation.title}`}
                className={`${buttonStyles(option === "purchase" ? "primary" : "secondary")} flex-1 gap-2 text-center`}
                key={option}
                onClick={() => setAction(option)}
                type="button"
              >
                <Icon aria-hidden="true" className="shrink-0" size={16} />{label}
              </button>
            );
          })}
        </div>
        <div role="status">
          {action && <p className="mt-3 rounded-xl bg-[#f7ebd8] px-3 py-2 text-sm leading-6 text-[#493426]">{t(`feedback.${action}`)}</p>}
        </div>
      </div>
    </article>
  );
}
