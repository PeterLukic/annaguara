import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {getTranslations, setRequestLocale} from "next-intl/server";

import {ServiceScope} from "@/components/demo/demo-provider";
import {appointmentsDataMode} from "@/lib/appointments/mode";
import {getStaffSchedule} from "@/lib/appointments/schedule";
import {getAdministrativeServices} from "@/lib/services/catalog";
import {servicesDataMode} from "@/lib/services/mode";
import {AdminDemoSection} from "@/components/admin/admin-demo-section";
import {AdminDemoShell} from "@/components/admin/admin-demo-shell";
import {requireStaff} from "@/lib/admin/access";
import type {AppLocale} from "@/i18n/routing";
import {isDemoAdminSection} from "@/lib/demo/admin-sections";
import {validDateKey} from "@/lib/demo/data";

type Props = {params: Promise<{locale: AppLocale; section: string}>; searchParams: Promise<{date?: string | string[]}>};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale, section} = await params;
  if (!isDemoAdminSection(section)) notFound();
  const t = await getTranslations({locale, namespace: "AdminDemo"});
  return {title: t(section), robots: {index: false, follow: false}};
}

export default async function AdminSectionPage({params, searchParams}: Props) {
  const {locale, section} = await params;
  if (!isDemoAdminSection(section)) notFound();
  setRequestLocale(locale);
  await requireStaff(locale, section);
  const {date} = section === "availability" ? await searchParams : {};
  const initialDate = typeof date === "string" && validDateKey(date) ? date : undefined;
  const persistentAppointments = appointmentsDataMode() === "supabase";
  const independent = ["meditations", "meditation-sales", "gallery", "settings"].includes(section);
  const catalog = servicesDataMode() === "demo" ? undefined
    : independent ? [] : await getAdministrativeServices().catch(() => null);
  if (catalog === null) {
    const t = await getTranslations({locale, namespace: "Services"});
    return (
      <ServiceScope catalog={[]} unavailable>
        <AdminDemoShell><p className="demo-panel" role="alert">{t("unavailable")}</p></AdminDemoShell>
      </ServiceScope>
    );
  }
  const slots = persistentAppointments && !independent
    ? await getStaffSchedule(catalog ?? []).catch(() => null) : undefined;
  if (slots === null) {
    const t = await getTranslations({locale, namespace: "BookingDemo"});
    return <ServiceScope catalog={catalog} databaseSlots={[]}>
      <AdminDemoShell><p className="demo-panel" role="alert">{t("scheduleUnavailable")}</p></AdminDemoShell>
    </ServiceScope>;
  }
  return (
    <ServiceScope catalog={catalog} databaseSlots={slots}>
      <AdminDemoShell persistentAppointments={persistentAppointments}><AdminDemoSection section={section} initialDate={initialDate} /></AdminDemoShell>
    </ServiceScope>
  );
}
