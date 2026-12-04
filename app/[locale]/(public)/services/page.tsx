import {CalendarCheck2, ShieldCheck} from "lucide-react";
import type {Metadata} from "next";
import {getTranslations, setRequestLocale} from "next-intl/server";

import {PageHero} from "@/components/layout/page-hero";
import {ServiceGrid} from "@/components/services/service-grid";
import {buttonStyles} from "@/components/ui/button-styles";
import {Reveal} from "@/components/ui/reveal";
import {Link} from "@/i18n/navigation";
import type {AppLocale} from "@/i18n/routing";
import {localizedMetadata} from "@/lib/metadata";

type ServicesPageProps = {params: Promise<{locale: AppLocale}>};

export async function generateMetadata({params}: ServicesPageProps): Promise<Metadata> {
  const {locale} = await params;
  const meta = await getTranslations({locale, namespace: "Metadata"});
  const t = await getTranslations({locale, namespace: "Services"});
  return localizedMetadata({locale, title: meta("servicesTitle"), description: t("intro"), path: "/services"});
}

export default async function ServicesPage({params}: ServicesPageProps) {
  const {locale} = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Services");
  const common = await getTranslations("Common");

  return (
    <>
      <PageHero description={t("intro")} eyebrow={t("eyebrow")} title={t("title")} />
      <section className="bg-[#f3e5d2]/45 py-24 sm:py-28 lg:py-32">
        <div className="page-shell"><ServiceGrid /></div>
      </section>
      <section className="paper-texture py-24 sm:py-28">
        <div className="page-shell grid gap-6 lg:grid-cols-2">
          <Reveal className="rounded-[2rem] border border-[#493426]/8 bg-white/85 p-8 shadow-[0_20px_60px_rgba(73,52,38,0.07)] sm:p-11">
            <CalendarCheck2 aria-hidden="true" className="text-[#bc795b]" size={32} strokeWidth={1.5} />
            <h2 className="mt-6 font-serif text-4xl text-[#493426]">{t("availabilityTitle")}</h2>
            <p className="mt-5 leading-7 text-[#68584d]">{t("availabilityText")}</p>
            <Link className={`${buttonStyles("primary")} mt-8`} href="/contact#contact-form">{common("contactUs")}</Link>
          </Reveal>
          <Reveal className="rounded-[2rem] border border-[#493426]/8 bg-[#493426] p-8 text-white shadow-[0_20px_60px_rgba(73,52,38,0.12)] sm:p-11">
            <ShieldCheck aria-hidden="true" className="text-[#d8b97d]" size={32} strokeWidth={1.5} />
            <h2 className="mt-6 font-serif text-4xl">{t("safetyTitle")}</h2>
            <p className="mt-5 leading-7 text-white/70">{t("safetyText")}</p>
          </Reveal>
        </div>
      </section>
    </>
  );
}
