"use client";

import {useLocale, useTranslations} from "next-intl";
import {useId, useState} from "react";

import {useDemo} from "@/components/demo/demo-provider";
import {MeditationCard} from "@/components/meditations/meditation-card";
import type {PublicMeditation} from "@/lib/meditations";

const filters = ["all", "free", "paid"] as const;

export function MeditationCatalog() {
  const t = useTranslations("Meditations");
  const language = useLocale() === "sl" ? "sl" : "en";
  const {meditations, unlockedMeditationIds} = useDemo();
  const groupName = useId();
  const [filter, setFilter] = useState<(typeof filters)[number]>("all");
  const active = meditations.filter((item) => item.active);
  const visible: PublicMeditation[] = active
    .filter((item) => filter === "all" || (filter === "free" ? item.priceCents === 0 : item.priceCents > 0))
    .map(({id, title, description, category, cover, durationMinutes, priceCents, audio}) => {
      const purchased = unlockedMeditationIds.has(id);
      return {
        id, title: title[language], description: description[language], category: category[language],
        cover: {src: cover.src, alt: cover.alt[language]}, durationMinutes, priceCents, purchased,
        recording: priceCents === 0 || purchased ? audio?.full : audio?.preview,
      };
    });

  return (
    <div className="mt-8 sm:mt-10">
      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-semibold text-[#493426]">{t("filterLabel")}</legend>
        <div className="flex flex-wrap gap-2">
          {filters.map((option) => (
            <label className="cursor-pointer" key={option}>
              <input checked={filter === option} className="peer sr-only" name={groupName} onChange={() => setFilter(option)} type="radio" value={option} />
              <span className="inline-flex min-h-11 items-center rounded-full border border-[#493426]/20 bg-white/80 px-4 py-2 text-sm font-semibold text-[#493426] hover:border-[#9d6047] peer-checked:border-[#493426] peer-checked:bg-[#493426] peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2">
                {t(`filter.${option}`)}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="mt-3 text-sm text-[#68584d]" role="status">{active.length ? t("results", {count: visible.length}) : t("empty")}</p>
      {visible.length > 0 && (
        <ul className="mt-5 grid gap-5 sm:grid-cols-2 sm:gap-6 lg:gap-8">
          {visible.map((meditation) => <li className="min-w-0" key={meditation.id}><MeditationCard meditation={meditation} /></li>)}
        </ul>
      )}
    </div>
  );
}
