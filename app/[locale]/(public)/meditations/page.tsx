import type {Metadata} from "next";
import {getTranslations, setRequestLocale} from "next-intl/server";

import {DemoNotice} from "@/components/demo/demo-notice";
import {PageHero} from "@/components/layout/page-hero";
import {MeditationCatalog} from "@/components/meditations/meditation-catalog";
import type {AppLocale} from "@/i18n/routing";
import {demoMeditations} from "@/lib/demo/meditations";
import {localizedMetadata} from "@/lib/metadata";

type MeditationsPageProps = {params: Promise<{locale: AppLocale}>};

export async function generateMetadata({params}: MeditationsPageProps): Promise<Metadata> {
  const {locale} = await params;
  const t = await getTranslations({locale, namespace: "Meditations"});
  return localizedMetadata({locale, title: t("title"), description: t("intro"), path: "/meditations"});
}

export default async function MeditationsPage({params}: MeditationsPageProps) {
  const {locale} = await params;
  setRequestLocale(locale);
  const [t, demo] = await Promise.all([getTranslations("Meditations"), getTranslations("Demo")]);

  const items = demoMeditations
    .filter((meditation) => meditation.active)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map(({id, title, description, category, cover, durationMinutes, priceCents}) => ({
      id, title: title[locale], description: description[locale], category: category[locale],
      cover: {src: cover.src, alt: cover.alt[locale]}, durationMinutes, priceCents,
    }));

  return (
    <>
      <PageHero description={t("intro")} eyebrow={t("eyebrow")} title={t("title")} />
      <section className="paper-texture py-12 sm:py-16 lg:py-20">
        <div className="page-shell max-w-6xl">
          <DemoNotice title={demo("title")}>{t("notice")}</DemoNotice>
          <MeditationCatalog items={items} />
        </div>
      </section>
    </>
  );
}
