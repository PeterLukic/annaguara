import {redirect} from "@/i18n/navigation";
import type {AppLocale} from "@/i18n/routing";
import {requireStaff} from "@/lib/admin/access";

export default async function AdminPage({params}: {params: Promise<{locale: AppLocale}>}) {
  const {locale} = await params;
  await requireStaff(locale);
  redirect({href: "/admin/dashboard", locale});
}
