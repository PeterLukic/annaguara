import type {Metadata} from "next";
import {getTranslations, setRequestLocale} from "next-intl/server";

import {BookingDemo} from "@/components/booking/booking-demo";
import {DemoNotice} from "@/components/demo/demo-notice";
import {PageHero} from "@/components/layout/page-hero";
import type {AppLocale} from "@/i18n/routing";
import {demoServices, todayInLjubljana} from "@/lib/demo/data";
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
  const initialService = demoServices.find((item) => item.id === service)?.id ?? demoServices[0].id;

  return (
    <>
      <PageHero description={t("intro")} eyebrow={demo("title")} title={t("title")} />
      <section className="paper-texture py-10 sm:py-16">
        <div className="page-shell max-w-6xl">
          <DemoNotice title={demo("title")}>{t("notice")}</DemoNotice>
          <BookingDemo initialService={initialService} key={initialService} today={todayInLjubljana()} />
        </div>
      </section>
    </>
  );
}
