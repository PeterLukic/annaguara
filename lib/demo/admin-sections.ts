export const demoAdminSections = [
  "dashboard",
  "calendar",
  "availability",
  "bookings",
  "payments",
  "services",
  "meditations",
  "meditation-sales",
  "workshops",
  "gallery",
  "settings",
] as const;

export type DemoAdminSection = (typeof demoAdminSections)[number];

export function isDemoAdminSection(value: string): value is DemoAdminSection {
  return demoAdminSections.some((section) => section === value);
}
