import {Check, MessageCircleHeart} from "lucide-react";
import type {Metadata} from "next";
import Image from "next/image";
import {getTranslations, setRequestLocale} from "next-intl/server";

import {PageHero} from "@/components/layout/page-hero";
import {buttonStyles} from "@/components/ui/button-styles";
import {Reveal} from "@/components/ui/reveal";
import {Link} from "@/i18n/navigation";
import type {AppLocale} from "@/i18n/routing";
import {localizedMetadata} from "@/lib/metadata";

type AboutPageProps = {params: Promise<{locale: AppLocale}>};

export async function generateMetadata({params}: AboutPageProps): Promise<Metadata> {
  const {locale} = await params;
  const meta = await getTranslations({locale, namespace: "Metadata"});
  const about = await getTranslations({locale, namespace: "About"});
  return localizedMetadata({locale, title: meta("aboutTitle"), description: about("lead"), path: "/about"});
}

export default async function AboutPage({params}: AboutPageProps) {
  const {locale} = await params;
  setRequestLocale(locale);
  const t = await getTranslations("About");
  const common = await getTranslations("Common");

  return (
    <>
      <PageHero description={t("lead")} eyebrow={t("eyebrow")} title={t("title")} />
      <section className="paper-texture py-24 sm:py-28 lg:py-36">
        <div className="page-shell grid items-center gap-16 lg:grid-cols-[0.95fr_1.05fr] lg:gap-24">
          <Reveal className="relative">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[48%_52%_46%_54%/39%_43%_57%_61%] bg-[#f3e5d2] shadow-[0_28px_80px_rgba(73,52,38,0.12)]">
              <Image alt={t("imageAlt")} className="object-cover object-[64%_center]" fill priority sizes="(max-width: 1024px) 100vw, 45vw" src="/images/annaguara-hero.png" />
            </div>
          </Reveal>
          <div className="space-y-12">
            <Reveal>
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#9d6047]">{t("philosophyTitle")}</p>
              <h2 className="mt-4 font-serif text-4xl leading-tight text-[#493426] sm:text-5xl">{t("philosophyTitle")}</h2>
              <p className="mt-5 text-lg leading-8 text-[#68584d]">{t("philosophyText")}</p>
            </Reveal>
            <Reveal>
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#9d6047]">{t("approachTitle")}</p>
              <h2 className="mt-4 font-serif text-4xl leading-tight text-[#493426] sm:text-5xl">{t("approachTitle")}</h2>
              <p className="mt-5 text-lg leading-8 text-[#68584d]">{t("approachText")}</p>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="bg-[#493426] py-24 text-white sm:py-28">
        <div className="page-shell grid gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-24">
          <Reveal>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#d8b97d]">{t("ownerTitle")}</p>
            <h2 className="mt-5 font-serif text-4xl leading-tight sm:text-6xl">{t("ownerTitle")}</h2>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-white/70">{t("ownerText")}</p>
          </Reveal>
          <Reveal className="rounded-[2rem] border border-white/12 bg-white/6 p-8 sm:p-10">
            <MessageCircleHeart aria-hidden="true" className="text-[#d8b97d]" size={32} strokeWidth={1.5} />
            <h2 className="mt-6 font-serif text-3xl sm:text-4xl">{t("valuesTitle")}</h2>
            <ul className="mt-7 space-y-4">
              {[t("valueOne"), t("valueTwo"), t("valueThree")].map((value) => (
                <li className="flex items-start gap-3 text-white/75" key={value}>
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#d8b97d] text-[#493426]"><Check aria-hidden="true" size={14} /></span>
                  {value}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="bg-[#fff8ee] py-24 text-center sm:py-28">
        <Reveal className="page-shell">
          <h2 className="mx-auto max-w-3xl text-balance font-serif text-4xl leading-tight text-[#493426] sm:text-6xl">{t("ctaTitle")}</h2>
          <p className="mx-auto mt-5 max-w-xl text-lg leading-8 text-[#68584d]">{t("ctaText")}</p>
          <Link className={`${buttonStyles("primary")} mt-8`} href="/contact">{common("contactUs")}</Link>
        </Reveal>
      </section>
    </>
  );
}
