"use client";

import {Menu, X} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";
import {useState} from "react";

import {Link, usePathname} from "@/i18n/navigation";
import type {AppLocale} from "@/i18n/routing";
import {buttonStyles} from "@/components/ui/button-styles";
import {LotusMark} from "@/components/ui/lotus-mark";

const links = [
  {href: "/", key: "home"},
  {href: "/about", key: "about"},
  {href: "/services", key: "services"},
  {href: "/gallery", key: "gallery"},
  {href: "/contact", key: "contact"},
] as const;

export function Header() {
  const t = useTranslations("Navigation");
  const brand = useTranslations("Brand");
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  const closeMenu = () => setIsOpen(false);

  return (
    <>
      <a
        className="fixed left-4 top-3 z-[100] -translate-y-24 rounded-full bg-[#493426] px-5 py-3 text-sm font-semibold text-white transition focus:translate-y-0"
        href="#main-content"
      >
        {t("skip")}
      </a>
      <header className="sticky top-0 z-50 border-b border-[#493426]/8 bg-[#fff8ee]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:px-12">
          <Link
            aria-label={`${brand("name")} — ${brand("slogan")}`}
            className="group flex items-center gap-2.5 text-[#493426]"
            href="/"
            onClick={closeMenu}
          >
            <LotusMark className="h-9 w-9 text-[#bc795b] transition-transform duration-500 group-hover:rotate-6" />
            <span className="font-serif text-[1.65rem] leading-none tracking-[-0.03em]">
              {brand("name")}
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-7 lg:flex">
            {links.map((link) => {
              const isActive =
                link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
              return (
                <Link
                  aria-current={isActive ? "page" : undefined}
                  className={`relative py-2 text-sm font-medium transition-colors after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:bg-[#bc795b] after:transition-transform ${
                    isActive
                      ? "text-[#493426] after:scale-x-100"
                      : "text-[#68584d] after:scale-x-0 hover:text-[#493426] hover:after:scale-x-100"
                  }`}
                  href={link.href}
                  key={link.key}
                >
                  {t(link.key)}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-4 lg:flex">
            <div aria-label={t("language")} className="flex items-center gap-1 text-xs font-bold tracking-[0.12em]">
              {(["sl", "en"] as const).map((item, index) => (
                <span className="flex items-center gap-1" key={item}>
                  {index > 0 ? <span className="text-[#493426]/30">|</span> : null}
                  <Link
                    aria-current={locale === item ? "true" : undefined}
                    className={`rounded px-1.5 py-2 uppercase transition ${
                      locale === item ? "text-[#493426]" : "text-[#493426]/45 hover:text-[#493426]"
                    }`}
                    href={pathname}
                    locale={item}
                  >
                    {item}
                  </Link>
                </span>
              ))}
            </div>
            <Link className={buttonStyles("primary")} href="/contact#contact-form">
              {t("book")}
            </Link>
          </div>

          <button
            aria-expanded={isOpen}
            aria-label={isOpen ? t("closeMenu") : t("openMenu")}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[#493426]/15 text-[#493426] transition hover:bg-white lg:hidden"
            onClick={() => setIsOpen((open) => !open)}
            type="button"
          >
            {isOpen ? <X aria-hidden="true" size={21} /> : <Menu aria-hidden="true" size={21} />}
          </button>
        </div>

        {isOpen ? (
          <div className="border-t border-[#493426]/8 bg-[#fff8ee] px-5 pb-7 pt-5 shadow-[0_24px_50px_rgba(73,52,38,0.12)] lg:hidden">
            <nav aria-label="Mobile navigation" className="mx-auto flex max-w-[1440px] flex-col">
              {links.map((link) => (
                <Link
                  className="border-b border-[#493426]/8 py-3.5 font-serif text-2xl text-[#493426]"
                  href={link.href}
                  key={link.key}
                  onClick={closeMenu}
                >
                  {t(link.key)}
                </Link>
              ))}
              <div className="mt-5 flex items-center justify-between gap-4">
                <div aria-label={t("language")} className="flex gap-2">
                  {(["sl", "en"] as const).map((item) => (
                    <Link
                      className={`rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] ${
                        locale === item
                          ? "border-[#493426] bg-[#493426] text-white"
                          : "border-[#493426]/20 text-[#493426]"
                      }`}
                      href={pathname}
                      key={item}
                      locale={item}
                      onClick={closeMenu}
                    >
                      {item}
                    </Link>
                  ))}
                </div>
                <Link className={buttonStyles("primary")} href="/contact#contact-form" onClick={closeMenu}>
                  {t("book")}
                </Link>
              </div>
            </nav>
          </div>
        ) : null}
      </header>
    </>
  );
}
