import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {getTranslations, setRequestLocale} from "next-intl/server";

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
  return <AdminDemoShell><AdminDemoSection section={section} initialDate={initialDate} /></AdminDemoShell>;
}
