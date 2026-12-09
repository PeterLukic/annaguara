"use client";

import {useTranslations} from "next-intl";
import {useId, useState} from "react";

import {MeditationCard} from "@/components/meditations/meditation-card";
import type {PublicMeditation} from "@/lib/meditations";

const filters = ["all", "free", "paid"] as const;

export function MeditationCatalog({items}: {items: PublicMeditation[]}) {
  const t = useTranslations("Meditations");
  const groupName = useId();
  const [filter, setFilter] = useState<(typeof filters)[number]>("all");
  const visible = filter === "all" ? items : items.filter((item) => filter === "free" ? item.priceCents === 0 : item.priceCents > 0);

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
      <p className="mt-3 text-sm text-[#68584d]" role="status">{t("results", {count: visible.length})}</p>
      {visible.length > 0 && (
        <ul className="mt-5 grid gap-5 sm:grid-cols-2 sm:gap-6 lg:gap-8">
          {visible.map((meditation) => <li className="min-w-0" key={meditation.id}><MeditationCard meditation={meditation} /></li>)}
        </ul>
      )}
    </div>
  );
}
