import {HeartHandshake, Leaf, Palette, Sparkles} from "lucide-react";
import type {Metadata} from "next";
import Image from "next/image";
import {getTranslations, setRequestLocale} from "next-intl/server";

import {ServiceGrid} from "@/components/services/service-grid";
import {buttonStyles} from "@/components/ui/button-styles";
import {LotusMark} from "@/components/ui/lotus-mark";
import {Reveal} from "@/components/ui/reveal";
import {SectionHeading} from "@/components/ui/section-heading";
import {Link} from "@/i18n/navigation";
import type {AppLocale} from "@/i18n/routing";
import {localizedMetadata} from "@/lib/metadata";
import {getSiteUrl} from "@/lib/site";

type HomePageProps = {params: Promise<{locale: AppLocale}>};

export async function generateMetadata({params}: HomePageProps): Promise<Metadata> {
  const {locale} = await params;
  const t = await getTranslations({locale, namespace: "Metadata"});
  return localizedMetadata({
    locale,
    title: t("homeTitle"),
    description: t("siteDescription"),
    path: "/",
  });
}

export default async function HomePage({params}: HomePageProps) {
  const {locale} = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Home");
  const services = await getTranslations("Services");
  const common = await getTranslations("Common");

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: "AnnaGuara",
    url: new URL(`/${locale}`, getSiteUrl()).toString(),
    image: new URL("/images/annaguara-hero.png", getSiteUrl()).toString(),
    slogan: t("heroTitle"),
    description: t("heroDescription"),
    areaServed: {"@type": "Country", name: "Slovenia"},
    availableLanguage: ["sl", "en"],
  };

  const principles = [
    {icon: Leaf, title: t("principleOneTitle"), text: t("principleOneText")},
    {icon: Palette, title: t("principleTwoTitle"), text: t("principleTwoText")},
    {icon: HeartHandshake, title: t("principleThreeTitle"), text: t("principleThreeText")},
  ];

  return (
    <>
      <script
        dangerouslySetInnerHTML={{__html: JSON.stringify(structuredData).replaceAll("<", "\\u003c")}}
        type="application/ld+json"
      />

      <section className="relative min-h-[calc(100svh-76px)] overflow-hidden bg-[#efe0cc] lg:min-h-[780px]">
        <Image
          alt={t("heroImageAlt")}
          className="object-cover object-[62%_center]"
          fill
          priority
          sizes="100vw"
          src="/images/annaguara-hero.png"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#fff8ee] via-[#fff8ee]/90 via-[48%] to-[#fff8ee]/50 sm:via-[42%] sm:to-[#fff8ee]/5 lg:via-[38%]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#493426]/10 via-transparent to-transparent" />
        <div className="page-shell relative flex min-h-[calc(100svh-76px)] items-center py-20 lg:min-h-[780px]">
          <div className="max-w-[680px]">
            <Reveal>
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#9d6047]">{t("heroEyebrow")}</p>
              <h1 className="mt-6 text-balance font-serif text-[clamp(3.15rem,8vw,7.8rem)] leading-[0.9] tracking-[-0.055em] text-[#493426]">
                {t("heroTitle")}
              </h1>
              <p className="mt-7 max-w-xl text-pretty text-lg leading-8 text-[#5f4e42] sm:text-xl sm:leading-9">
                {t("heroDescription")}
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Link className={buttonStyles("primary")} href="/booking">{t("heroPrimary")}</Link>
                <Link className={buttonStyles("secondary")} href="/services">{t("heroSecondary")}</Link>
              </div>
            </Reveal>
          </div>
        </div>
        <div className="absolute bottom-6 right-7 hidden items-center gap-3 rounded-full bg-[#fff8ee]/80 px-4 py-2 text-xs font-semibold tracking-wide text-[#493426] backdrop-blur md:flex">
          <LotusMark className="h-5 w-5 text-[#bc795b]" />
          {t("heroLocation")}
        </div>
      </section>

      <section className="paper-texture py-24 sm:py-28 lg:py-36">
        <div className="page-shell">
          <Reveal>
            <SectionHeading align="center" description={t("introText")} eyebrow={t("introEyebrow")} title={t("introTitle")} />
          </Reveal>
          <div className="mt-16 grid gap-px overflow-hidden rounded-[2rem] border border-[#493426]/8 bg-[#493426]/8 md:grid-cols-3">
            {principles.map((principle, index) => {
              const Icon = principle.icon;
              return (
                <Reveal className="bg-[#fffaf3] p-8 sm:p-10" delay={index * 0.08} key={principle.title}>
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#f3e5d2] text-[#9d6047]">
                    <Icon aria-hidden="true" size={21} strokeWidth={1.6} />
                  </span>
                  <h3 className="mt-7 font-serif text-3xl text-[#493426]">{principle.title}</h3>
                  <p className="mt-3 leading-7 text-[#68584d]">{principle.text}</p>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="bg-[#f3e5d2]/55 py-24 sm:py-28 lg:py-32" id="services">
        <div className="page-shell">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <Reveal>
              <SectionHeading description={t("servicesText")} eyebrow={t("servicesEyebrow")} title={t("servicesTitle")} />
            </Reveal>
            <Reveal>
              <Link className={buttonStyles("secondary")} href="/services">{common("viewAll")}</Link>
            </Reveal>
          </div>
          <Reveal className="mt-14">
            <ServiceGrid />
          </Reveal>
        </div>
      </section>

      <section className="overflow-hidden bg-[#fff8ee] py-24 sm:py-28 lg:py-36">
        <div className="page-shell grid items-center gap-16 lg:grid-cols-[1fr_0.92fr] lg:gap-24">
          <Reveal className="relative mx-auto w-full max-w-[650px]">
            <div className="organic-ring relative aspect-[4/5]">
              <div className="absolute inset-0 overflow-hidden rounded-[46%_54%_48%_52%/43%_41%_59%_57%] bg-[#f3e5d2]">
                <Image alt={services("growthAlt")} className="object-cover" fill sizes="(max-width: 1024px) 90vw, 45vw" src="/images/personal-growth.png" />
              </div>
            </div>
          </Reveal>
          <Reveal>
            <SectionHeading description={t("aboutText")} eyebrow={t("aboutEyebrow")} title={t("aboutTitle")} />
            <p className="mt-6 border-l-2 border-[#c9a96e] pl-5 text-sm leading-6 text-[#806f63]">{t("aboutNote")}</p>
            <Link className={`${buttonStyles("primary")} mt-8`} href="/about">{common("learnMore")}</Link>
          </Reveal>
        </div>
      </section>

      <section className="relative overflow-hidden bg-[#a96248] py-24 text-white sm:py-28 lg:py-32">
        <LotusMark className="absolute -bottom-28 -right-20 h-[30rem] w-[30rem] text-white/8" />
        <div className="page-shell relative grid items-center gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <Reveal>
            <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] shadow-[0_30px_80px_rgba(56,39,30,0.28)]">
              <Image alt={services("childrenAlt")} className="object-cover" fill sizes="(max-width: 1024px) 100vw, 45vw" src="/images/creative-children.png" />
            </div>
          </Reveal>
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.14em]">
              <Sparkles aria-hidden="true" size={14} />{t("workshopsBadge")}
            </span>
            <div className="mt-7">
              <SectionHeading description={t("workshopsText")} eyebrow={t("workshopsEyebrow")} title={t("workshopsTitle")} tone="light" />
            </div>
            <Link className={`${buttonStyles("light")} mt-8`} href="/services">{common("learnMore")}</Link>
          </Reveal>
        </div>
      </section>

      <section className="bg-[#fff8ee] py-24 sm:py-28 lg:py-36">
        <div className="page-shell">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <Reveal><SectionHeading eyebrow={t("galleryEyebrow")} title={t("galleryTitle")} /></Reveal>
            <Reveal><Link className={buttonStyles("secondary")} href="/gallery">{common("viewAll")}</Link></Reveal>
          </div>
          <div className="mt-14 grid gap-5 md:grid-cols-12 md:grid-rows-2">
            <Reveal className="relative min-h-[420px] overflow-hidden rounded-[2rem] md:col-span-7 md:row-span-2 md:min-h-[660px]">
              <Image alt={services("individualAlt")} className="object-cover" fill sizes="(max-width: 768px) 100vw, 58vw" src="/images/individual-session.png" />
            </Reveal>
            <Reveal className="relative min-h-[310px] overflow-hidden rounded-[2rem] md:col-span-5">
              <Image alt={services("childrenAlt")} className="object-cover" fill sizes="(max-width: 768px) 100vw, 42vw" src="/images/creative-children.png" />
            </Reveal>
            <Reveal className="relative min-h-[310px] overflow-hidden rounded-[2rem] md:col-span-5">
              <Image alt={services("harmonyAlt")} className="object-cover" fill sizes="(max-width: 768px) 100vw, 42vw" src="/images/relaxation-harmony.png" />
            </Reveal>
          </div>
        </div>
      </section>

      <section className="soft-grid border-y border-[#493426]/8 bg-[#f3e5d2]/50 py-24 sm:py-28">
        <div className="page-shell grid gap-8 lg:grid-cols-2">
          <Reveal className="rounded-[2rem] bg-white/80 p-8 shadow-[0_20px_60px_rgba(73,52,38,0.07)] backdrop-blur sm:p-12">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#9d6047]">{t("eventsEyebrow")}</p>
            <h2 className="mt-5 font-serif text-4xl leading-tight text-[#493426] sm:text-5xl">{t("eventsTitle")}</h2>
            <p className="mt-5 leading-7 text-[#68584d]">{t("eventsText")}</p>
            <Link className={`${buttonStyles("secondary")} mt-8`} href="/services">{t("eventsAction")}</Link>
          </Reveal>
          <Reveal className="relative overflow-hidden rounded-[2rem] bg-[#493426] p-8 text-white sm:p-12">
            <LotusMark className="absolute -bottom-16 -right-12 h-64 w-64 text-[#c9a96e]/15" />
            <p className="relative text-xs font-bold uppercase tracking-[0.22em] text-[#d8b97d]">{t("testimonialsEyebrow")}</p>
            <h2 className="relative mt-5 font-serif text-4xl leading-tight sm:text-5xl">{t("testimonialsTitle")}</h2>
            <p className="relative mt-5 max-w-xl leading-7 text-white/70">{t("testimonialsText")}</p>
          </Reveal>
        </div>
      </section>

      <section className="relative overflow-hidden bg-[#fff8ee] py-24 sm:py-28 lg:py-32">
        <div className="absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#c9a96e]/12 blur-3xl" />
        <Reveal className="page-shell relative text-center">
          <SectionHeading align="center" description={t("contactText")} eyebrow={t("contactEyebrow")} title={t("contactTitle")} />
          <Link className={`${buttonStyles("primary")} mt-9`} href="/contact">{t("contactAction")}</Link>
        </Reveal>
      </section>
    </>
  );
}
