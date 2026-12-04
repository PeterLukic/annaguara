import type {Metadata} from "next";
import {hasLocale, NextIntlClientProvider} from "next-intl";
import {getMessages, getTranslations, setRequestLocale} from "next-intl/server";
import {notFound} from "next/navigation";
import type {ReactNode} from "react";

import {PaymentDemoProvider} from "@/components/demo/payment-demo-provider";
import {routing} from "@/i18n/routing";
import {todayInLjubljana} from "@/lib/demo/data";
import {getSiteUrl} from "@/lib/site";

import "../globals.css";

type LocaleLayoutProps = {
  children: ReactNode;
  params: Promise<{locale: string}>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({locale}));
}

export async function generateMetadata({params}: Pick<LocaleLayoutProps, "params">): Promise<Metadata> {
  const {locale} = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const t = await getTranslations({locale, namespace: "Metadata"});

  return {
    metadataBase: getSiteUrl(),
    title: {
      default: t("siteTitle"),
      template: `%s | AnnaGuara`,
    },
    description: t("siteDescription"),
    applicationName: "AnnaGuara",
    authors: [{name: "AnnaGuara"}],
    creator: "AnnaGuara",
    alternates: {
      languages: {
        sl: "/sl",
        en: "/en",
        "x-default": "/sl",
      },
    },
    openGraph: {
      type: "website",
      siteName: "AnnaGuara",
      locale: locale === "sl" ? "sl_SI" : "en_GB",
      images: [{url: "/images/annaguara-hero.png", width: 1792, height: 887, alt: t("siteTitle")}],
    },
    twitter: {
      card: "summary_large_image",
      images: ["/images/annaguara-hero.png"],
    },
    icons: {icon: "/favicon.svg"},
  };
}

export default async function LocaleLayout({children, params}: LocaleLayoutProps) {
  const {locale} = await params;

  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const messages = await getMessages();

  return (
    <html data-scroll-behavior="smooth" lang={locale}>
      <body>
        <NextIntlClientProvider messages={messages}>
          <PaymentDemoProvider today={todayInLjubljana()}>{children}</PaymentDemoProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
