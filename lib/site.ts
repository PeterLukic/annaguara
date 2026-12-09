export const SITE_NAME = "AnnaGuara";
export const BUSINESS_TIME_ZONE = "Europe/Ljubljana";
export const SITE_LOCALES = ["sl", "en"] as const;

export function getSiteUrl() {
  const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return new URL(configuredUrl || "http://localhost:3000");
}

export const publicRoutes = [
  "",
  "/about",
  "/services",
  "/meditations",
  "/gallery",
  "/contact",
  "/booking",
  "/privacy",
  "/terms",
] as const;
