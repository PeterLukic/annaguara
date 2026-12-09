import type {Metadata} from "next";
import {hasLocale} from "next-intl";
import {connection} from "next/server";
import {notFound} from "next/navigation";
import {getTranslations, setRequestLocale} from "next-intl/server";
import type {ReactNode} from "react";

import {AdminDemoShell} from "@/components/admin/admin-demo-shell";
import {routing} from "@/i18n/routing";

type Props = {params: Promise<{locale: string}>; children: ReactNode};

export async function generateMetadata({params}: Pick<Props, "params">): Promise<Metadata> {
  const {locale} = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({locale, namespace: "AdminDemo"});
  return {title: t("administration"), robots: {index: false, follow: false}};
}

export default async function AdminLayout({params, children}: Props) {
  const {locale} = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  await connection();
  return <AdminDemoShell>{children}</AdminDemoShell>;
}
