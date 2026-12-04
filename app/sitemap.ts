import type {MetadataRoute} from "next";

import {getSiteUrl, publicRoutes} from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getSiteUrl().origin;
  const lastModified = new Date();

  return publicRoutes.flatMap((path) => {
    const suffix = path || "";
    const languages = {
      sl: `${origin}/sl${suffix}`,
      en: `${origin}/en${suffix}`,
    };

    return (["sl", "en"] as const).map((locale) => ({
      url: languages[locale],
      lastModified,
      changeFrequency: path === "" ? ("weekly" as const) : ("monthly" as const),
      priority: path === "" ? 1 : path === "/services" ? 0.9 : 0.7,
      alternates: {languages},
    }));
  });
}
