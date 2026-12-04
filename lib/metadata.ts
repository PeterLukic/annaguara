import type {Metadata} from "next";

import type {AppLocale} from "@/i18n/routing";

export function localizedMetadata({
  locale,
  title,
  description,
  path,
}: {
  locale: AppLocale;
  title: string;
  description: string;
  path: string;
}): Metadata {
  const suffix = path === "/" ? "" : path;

  return {
    title,
    description,
    alternates: {
      canonical: `/${locale}${suffix}`,
      languages: {
        sl: `/sl${suffix}`,
        en: `/en${suffix}`,
        "x-default": `/sl${suffix}`,
      },
    },
    openGraph: {
      title,
      description,
      url: `/${locale}${suffix}`,
      locale: locale === "sl" ? "sl_SI" : "en_GB",
    },
  };
}
