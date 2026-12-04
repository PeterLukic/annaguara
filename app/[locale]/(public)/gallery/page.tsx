import type {Metadata} from "next";
import {getTranslations, setRequestLocale} from "next-intl/server";

import {GalleryGrid} from "@/components/gallery/gallery-grid";
import {PageHero} from "@/components/layout/page-hero";
import type {AppLocale} from "@/i18n/routing";
import {localizedMetadata} from "@/lib/metadata";

type GalleryPageProps = {params: Promise<{locale: AppLocale}>};

export async function generateMetadata({params}: GalleryPageProps): Promise<Metadata> {
  const {locale} = await params;
  const meta = await getTranslations({locale, namespace: "Metadata"});
  const t = await getTranslations({locale, namespace: "Gallery"});
  return localizedMetadata({locale, title: meta("galleryTitle"), description: t("intro"), path: "/gallery"});
}

export default async function GalleryPage({params}: GalleryPageProps) {
  const {locale} = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Gallery");
  const services = await getTranslations("Services");
  const common = await getTranslations("Common");
  const home = await getTranslations("Home");

  const images = [
    {src: "/images/annaguara-hero.png", title: t("imageOneTitle"), alt: home("heroImageAlt"), category: "space" as const, ratio: "landscape" as const},
    {src: "/images/creative-children.png", title: t("imageTwoTitle"), alt: services("childrenAlt"), category: "create" as const, ratio: "portrait" as const},
    {src: "/images/individual-session.png", title: t("imageThreeTitle"), alt: services("individualAlt"), category: "space" as const, ratio: "portrait" as const},
    {src: "/images/relaxation-harmony.png", title: t("imageFourTitle"), alt: services("harmonyAlt"), category: "calm" as const, ratio: "portrait" as const},
    {src: "/images/personal-growth.png", title: t("imageFiveTitle"), alt: services("growthAlt"), category: "create" as const, ratio: "portrait" as const},
  ];

  return (
    <>
      <PageHero description={t("intro")} eyebrow={t("eyebrow")} title={t("title")} />
      <section className="paper-texture py-20 sm:py-24 lg:py-28">
        <div className="page-shell">
          <GalleryGrid
            images={images}
            labels={{
              all: t("all"),
              space: t("space"),
              create: t("create"),
              calm: t("calm"),
              openImage: t.raw("openImage") as string,
              close: common("close"),
              previous: common("previous"),
              next: common("next"),
              filters: t("filters"),
            }}
          />
        </div>
      </section>
    </>
  );
}
