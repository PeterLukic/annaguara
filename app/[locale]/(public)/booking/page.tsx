import type {Metadata} from "next";
import {getTranslations, setRequestLocale} from "next-intl/server";

import {reservationsDataMode} from "@/lib/reservations/config";
import {getBookingSettings} from "@/lib/reservations/settings";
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
  const persistent = reservationsDataMode() === "supabase";
  const booking = await getTranslations("PublicBooking");
  const [settings, slots] = await Promise.all([
    persistent ? getBookingSettings().catch(() => null) : undefined,
    appointmentsDataMode() === "supabase" ? getPublicAvailability().catch(() => null) : undefined,
  ]);
  const initialServiceId = typeof service === "string" ? service : undefined;

  return (
    <>
      <PageHero description={t("intro")} eyebrow={persistent ? booking("label") : demo("title")} title={t("title")} />
      <section className="paper-texture py-10 sm:py-16">
        <div className="page-shell max-w-6xl">
          <DemoNotice title={persistent ? booking("label") : demo("title")}>{persistent ? booking(settings?.qa ? "qaNotice" : "notice") : t(slots === undefined ? "notice" : "scheduleNotice")}</DemoNotice>
          {settings === null || slots === null ? <p className="demo-panel mt-7" role="alert">{t("scheduleUnavailable")}</p> : slots === undefined ? <BookingDemo initialServiceId={initialServiceId} /> : (
            <ServiceScope databaseSlots={slots}><BookingDemo initialServiceId={initialServiceId} bookingSettings={settings} /></ServiceScope>
          )}
        </div>
      </section>
    </>
  );
}
