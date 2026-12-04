import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {getTranslations, setRequestLocale} from "next-intl/server";

import {AdminDemoSection} from "@/components/admin/admin-demo-section";
import type {AppLocale} from "@/i18n/routing";
import {isDemoAdminSection} from "@/lib/demo/admin-sections";

type Props = {params: Promise<{locale: AppLocale; section: string}>};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale, section} = await params;
  if (!isDemoAdminSection(section)) notFound();
  const t = await getTranslations({locale, namespace: "AdminDemo"});
  return {title: t(section), robots: {index: false, follow: false}};
}

export default async function AdminSectionPage({params}: Props) {
  const {locale, section} = await params;
  if (!isDemoAdminSection(section)) notFound();
  setRequestLocale(locale);
  return <AdminDemoSection section={section} />;
}
