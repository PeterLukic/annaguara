"use client";

import {useLocale, useTranslations} from "next-intl";
import {useSearchParams} from "next/navigation";
import {Suspense} from "react";

import {useDemo} from "@/components/demo/demo-provider";
import {Link, usePathname} from "@/i18n/navigation";

type Props = {mobile?: boolean; onNavigate?: () => void};

function LocaleLinks({mobile, onNavigate, service}: Props & {service?: string}) {
  const t = useTranslations("Navigation");
  const pathname = usePathname();
  const locale = useLocale();
  const href = service ? {pathname, query: {service}} : pathname;

  return (
    <div aria-label={t("language")} className={mobile ? "flex gap-2" : "flex items-center gap-1"} role="group">
      {(["sl", "en"] as const).map((item) => (
        <Link
          aria-current={locale === item ? "true" : undefined}
          aria-label={item === "sl" ? "Slovenščina" : "English"}
          className={`inline-flex min-h-10 items-center rounded-full px-3 text-xs font-bold uppercase tracking-[0.12em] transition ${locale === item ? "bg-[#493426] text-white" : "border border-[#493426]/18 text-[#493426] hover:bg-[#f3e5d2]"}`}
          href={href}
          key={item}
          locale={item}
          onClick={onNavigate}
        >
          {item}
        </Link>
      ))}
    </div>
  );
}

function BookingLocaleLinks(props: Props) {
  const {services} = useDemo();
  const service = useSearchParams().get("service");
  return <LocaleLinks {...props} service={services.find((item) => item.active && item.id === service)?.id} />;
}

export function LocaleSwitcher(props: Props) {
  const pathname = usePathname();
  if (pathname !== "/booking") return <LocaleLinks {...props} />;

  return (
    <Suspense fallback={<LocaleLinks {...props} />}>
      <BookingLocaleLinks {...props} />
    </Suspense>
  );
}
