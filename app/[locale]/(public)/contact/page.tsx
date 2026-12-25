import { Clock3, Mail, MapPin, Phone } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { ContactForm } from "@/components/contact/contact-form";
import { PageHero } from "@/components/layout/page-hero";
import type { AppLocale } from "@/i18n/routing";
import { localizedMetadata } from "@/lib/metadata";

type ContactPageProps = { params: Promise<{ locale: AppLocale }> };

export async function generateMetadata({ params }: ContactPageProps): Promise<Metadata> {
  const { locale } = await params;
  const meta = await getTranslations({ locale, namespace: "Metadata" });
  const t = await getTranslations({ locale, namespace: "Contact" });
  return localizedMetadata({ locale, title: meta("contactTitle"), description: t("intro"), path: "/contact" });
}

export default async function ContactPage({ params }: ContactPageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Contact");
  const details = [
    { icon: Mail, label: t("email"), value: t("emailValue") },
    { icon: Phone, label: t("phone"), value: t("phoneValue") },
    { icon: MapPin, label: t("location"), value: t("locationValue") },
    { icon: Clock3, label: t("hours"), value: t("hoursValue") },
  ];
  return (
    <>
      <PageHero description={t("intro")} eyebrow={t("eyebrow")} title={t("title")} />
      <section className="paper-texture py-24 sm:py-28 lg:py-32">
        <div className="page-shell grid gap-12 lg:grid-cols-[0.72fr_1.28fr] lg:items-start lg:gap-20">
          <div>
            <h2 className="font-serif text-3xl text-[#493426] sm:text-4xl">{t("detailsTitle")}</h2>
            <dl className="mt-8 space-y-4">
              {details.map((detail) => {
                const Icon = detail.icon;
                return (
                  <div className="flex items-start gap-4 rounded-2xl border border-[#493426]/8 bg-white/75 p-5" key={detail.label}>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f3e5d2] text-[#9d6047]"><Icon aria-hidden="true" size={19} /></span>
                    <div><dt className="text-sm font-semibold text-[#493426]">{detail.label}</dt><dd className="mt-1 text-sm text-[#806f63]">{detail.value}</dd></div>
                  </div>
                );
              })}
            </dl>
          </div>
          <ContactForm />
        </div>
      </section>
    </>
  );
}
