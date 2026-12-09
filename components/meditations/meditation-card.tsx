"use client";

import {Check, Clock3, Download, Play, ShoppingBag} from "lucide-react";
import Image from "next/image";
import {useFormatter, useTranslations} from "next-intl";
import {useRef, useState} from "react";

import {MeditationAudioPlayer} from "@/components/meditations/meditation-audio-player";
import {MeditationCheckout} from "@/components/meditations/meditation-checkout";
import {buttonStyles} from "@/components/ui/button-styles";
import type {PublicMeditation} from "@/lib/meditations";

export function MeditationCard({meditation}: {meditation: PublicMeditation}) {
  const t = useTranslations("Meditations");
  const audioText = useTranslations("MeditationAudio");
  const demo = useTranslations("Demo");
  const common = useTranslations("Common");
  const format = useFormatter();
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const isFree = meditation.priceCents === 0;
  const fullAccess = isFree || meditation.purchased;
  const price = isFree ? common("free") : format.number(meditation.priceCents / 100, {style: "currency", currency: "EUR"});
  const listenLabel = audioText(fullAccess ? "listenFull" : "listenPreview");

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
        <h2 className="text-balance break-words font-serif text-[1.75rem] leading-tight text-[#493426] lg:text-3xl" ref={heading} tabIndex={-1}>{meditation.title}</h2>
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
        <div className="mt-5 space-y-3">
          {!checkoutOpen && (meditation.recording ? (
            <MeditationAudioPlayer allowDownload={fullAccess} listenLabel={listenLabel} recording={meditation.recording} title={meditation.title} />
          ) : (
            <div className="space-y-3 rounded-2xl border border-[#c9a96e]/45 bg-[#fffaf3] p-3.5 sm:p-4">
              <p className="text-sm leading-6 text-[#68584d]">{audioText(fullAccess ? "missingFull" : "missingPreview")}</p>
              <div className="flex flex-wrap gap-2">
                <button className={`${buttonStyles("secondary")} gap-2`} disabled type="button"><Play aria-hidden="true" className="shrink-0" size={16} />{listenLabel}</button>
                {fullAccess && <button className={`${buttonStyles("secondary")} gap-2`} disabled type="button"><Download aria-hidden="true" className="shrink-0" size={16} />{audioText("download")}</button>}
              </div>
            </div>
          ))}
          {!isFree && (meditation.purchased ? (
            <p className="inline-flex items-center gap-2 rounded-full bg-[#e6ebdf] px-3 py-1.5 text-sm font-semibold text-[#395136]">
              <Check aria-hidden="true" className="shrink-0" size={16} />{t("purchased")}
            </p>
          ) : (
            <button aria-haspopup="dialog" aria-label={`${t("actions.purchase")} — ${meditation.title}`} className={`${buttonStyles()} gap-2`} onClick={() => setCheckoutOpen(true)} type="button">
              <ShoppingBag aria-hidden="true" className="shrink-0" size={16} />{t("actions.purchase")}
            </button>
          ))}
        </div>
      </div>
      {checkoutOpen && <MeditationCheckout meditation={meditation} onClose={() => {
        setCheckoutOpen(false);
        if (meditation.purchased) heading.current?.focus();
      }} />}
    </article>
  );
}
