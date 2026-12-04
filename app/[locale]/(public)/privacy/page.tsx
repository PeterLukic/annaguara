import type {Metadata} from "next";
import {getTranslations, setRequestLocale} from "next-intl/server";

import {PageHero} from "@/components/layout/page-hero";
import type {AppLocale} from "@/i18n/routing";
import {localizedMetadata} from "@/lib/metadata";

type PrivacyPageProps = {params: Promise<{locale: AppLocale}>};

export async function generateMetadata({params}: PrivacyPageProps): Promise<Metadata> {
  const {locale} = await params;
  const meta = await getTranslations({locale, namespace: "Metadata"});
  const t = await getTranslations({locale, namespace: "Privacy"});
  return localizedMetadata({locale, title: meta("privacyTitle"), description: t("intro"), path: "/privacy"});
}

export default async function PrivacyPage({params}: PrivacyPageProps) {
  const {locale} = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Privacy");
  const sections = ["collect", "purpose", "retention", "processors", "contact"] as const;
  return (
    <>
      <PageHero description={t("intro")} eyebrow={t("eyebrow")} title={t("title")} />
      <article className="paper-texture py-20 sm:py-24">
        <div className="mx-auto max-w-3xl px-5 sm:px-8">
          <p className="rounded-full bg-[#f3e5d2] px-4 py-2 text-center text-xs font-bold uppercase tracking-[0.14em] text-[#9d6047]">{t("updated")}</p>
          <div className="mt-12 space-y-12">
            {sections.map((section) => <section key={section}><h2 className="font-serif text-3xl text-[#493426]">{t(`${section}Title`)}</h2><p className="mt-4 text-base leading-8 text-[#68584d]">{t(`${section}Text`)}</p></section>)}
          </div>
        </div>
      </article>
    </>
  );
}
