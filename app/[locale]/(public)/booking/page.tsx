import type {Metadata} from "next";
import {getTranslations, setRequestLocale} from "next-intl/server";

import {appointmentsDataMode} from "@/lib/appointments/mode";
import {getPublicAvailability} from "@/lib/appointments/schedule";
import {ServiceScope} from "@/components/demo/demo-provider";
import {BookingDemo} from "@/components/booking/booking-demo";
import {DemoNotice} from "@/components/demo/demo-notice";
import {PageHero} from "@/components/layout/page-hero";
import type {AppLocale} from "@/i18n/routing";
import {localizedMetadata} from "@/lib/metadata";

type Props = {
  params: Promise<{locale: AppLocale}>;
  searchParams: Promise<{service?: string | string[]}>;
};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  const t = await getTranslations({locale, namespace: "BookingDemo"});
  return localizedMetadata({locale, title: t("title"), description: t("intro"), path: "/booking"});
}

export default async function BookingPage({params, searchParams}: Props) {
  const [{locale}, {service}] = await Promise.all([params, searchParams]);
  setRequestLocale(locale);
  const t = await getTranslations("BookingDemo");
  const demo = await getTranslations("Demo");
  const slots = appointmentsDataMode() === "supabase" ? await getPublicAvailability().catch(() => null) : undefined;
  const initialServiceId = typeof service === "string" ? service : undefined;

  return (
    <>
      <PageHero description={t("intro")} eyebrow={demo("title")} title={t("title")} />
      <section className="paper-texture py-10 sm:py-16">
        <div className="page-shell max-w-6xl">
          <DemoNotice title={demo("title")}>{t(slots === undefined ? "notice" : "scheduleNotice")}</DemoNotice>
          {slots === null ? <p className="demo-panel mt-7" role="alert">{t("scheduleUnavailable")}</p> : slots === undefined ? <BookingDemo initialServiceId={initialServiceId} /> : (
            <ServiceScope databaseSlots={slots}><BookingDemo initialServiceId={initialServiceId} /></ServiceScope>
          )}
        </div>
      </section>
    </>
  );
}
