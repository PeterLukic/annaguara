"use client";

import {CalendarDays, Clock3, Headphones, Images, LayoutDashboard, ListChecks, Settings, ShoppingBag, Sparkles, Ticket, Wallet} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";
import type {ReactNode} from "react";

import {DemoNotice} from "@/components/demo/demo-notice";
import {LotusMark} from "@/components/ui/lotus-mark";
import {Link, usePathname} from "@/i18n/navigation";
import {demoAdminSections} from "@/lib/demo/admin-sections";
import {signOut} from "@/lib/admin/actions";

const icons = {
  dashboard: LayoutDashboard,
  calendar: CalendarDays,
  availability: Clock3,
  bookings: ListChecks,
  payments: Wallet,
  services: Sparkles,
  meditations: Headphones,
  "meditation-sales": ShoppingBag,
  workshops: Ticket,
  gallery: Images,
  settings: Settings,
};

export function AdminDemoShell({children, persistentAppointments = false, persistentReservations = false}: {children: ReactNode; persistentAppointments?: boolean; persistentReservations?: boolean}) {
  const t = useTranslations("AdminDemo");
  const demo = useTranslations("Demo");
  const nav = useTranslations("Navigation");
  const auth = useTranslations("AdminAuth");
  const locale = useLocale();
  const pathname = usePathname();

  return (
    <>
      <a className="fixed left-4 top-3 z-50 -translate-y-24 rounded-full bg-[#493426] px-5 py-3 text-sm font-semibold text-white focus:translate-y-0" href="#admin-main">{nav("skip")}</a>
      <header className="border-b border-[#493426]/10 bg-[#fffaf3]">
        <div className="page-shell flex min-h-17 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5">
          <Link className="inline-flex items-center gap-2 font-serif text-2xl" href="/admin/dashboard">
            <LotusMark className="size-8 text-[#bc795b]" />AnnaGuara
          </Link>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <form action={signOut}>
              <button className="min-h-11 cursor-pointer font-semibold underline underline-offset-4" type="submit">{auth("signOut")}</button>
            </form>
            <Link className="py-2 font-medium underline decoration-[#c9a96e] underline-offset-4" href="/">{t("visitWebsite")}</Link>
            <Link aria-label={locale === "sl" ? "English" : "Slovenščina"} className="rounded-full border border-[#493426]/20 px-3 py-1.5 font-semibold uppercase" href={pathname} locale={locale === "sl" ? "en" : "sl"}>
              {locale === "sl" ? "EN" : "SL"}
            </Link>
          </div>
        </div>
      </header>
      <div className="paper-texture min-h-[calc(100svh-4.25rem)]">
        <div className="page-shell grid items-start gap-6 py-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-9 lg:py-10">
          <nav aria-label={t("administration")} className="rounded-2xl border border-[#493426]/12 bg-[#fffcf7] p-3 lg:sticky lg:top-5">
            <p className="mb-2 px-2.5 pt-1.5 text-sm font-semibold text-[#68584d]">{t("administration")}</p>
            <ul className="grid grid-cols-2 gap-1 min-[600px]:grid-cols-3 lg:grid-cols-1">
              {demoAdminSections.map((section) => {
                const href = `/admin/${section}`;
                const active = pathname === href;
                const Icon = icons[section];

                return (
                  <li key={section}>
                    <Link aria-current={active ? "page" : undefined} className={`flex min-h-11 items-center gap-2 rounded-xl px-2.5 py-2 text-sm leading-5 transition lg:px-3 ${active ? "bg-[#493426] font-semibold text-white" : "text-[#493426] hover:bg-[#f3e5d2]"}`} href={href}>
                      <Icon aria-hidden="true" className="hidden shrink-0 min-[360px]:block" size={16} />{t(section)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <main className="min-w-0" id="admin-main">
            <DemoNotice title={persistentReservations ? t("administration") : demo("title")}>{t(persistentReservations ? "ledgerNotice" : persistentAppointments ? "scheduleNotice" : "notice")}</DemoNotice>
            {children}
          </main>
        </div>
      </div>
    </>
  );
}
