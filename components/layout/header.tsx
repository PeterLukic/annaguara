"use client";

import {Menu, X} from "lucide-react";
import {useTranslations} from "next-intl";
import {useRef, useState} from "react";

import {LocaleSwitcher} from "@/components/layout/locale-switcher";
import {Link, usePathname} from "@/i18n/navigation";
import {buttonStyles} from "@/components/ui/button-styles";
import {LotusMark} from "@/components/ui/lotus-mark";

const links = [
  {href: "/", key: "home"},
  {href: "/about", key: "about"},
  {href: "/services", key: "services"},
  {href: "/meditations", key: "meditations"},
  {href: "/gallery", key: "gallery"},
  {href: "/contact", key: "contact"},
] as const;

export function Header() {
  const t = useTranslations("Navigation");
  const brand = useTranslations("Brand");
  const demo = useTranslations("Demo");
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);

  const closeMenu = () => setIsOpen(false);
  const isCurrent = (href: string) => pathname === href;

  return (
    <>
      <a
        className="fixed left-4 top-3 z-[100] -translate-y-24 rounded-full bg-[#493426] px-5 py-3 text-sm font-semibold text-white transition focus:translate-y-0"
        href="#main-content"
      >
        {t("skip")}
      </a>
      <header
        className="sticky top-0 z-50 border-b border-[#493426]/8 bg-[#fff8ee]/95 backdrop-blur-xl"
        onKeyDown={(event) => {
          if (event.key === "Escape" && isOpen) {
            closeMenu();
            menuToggle.current?.focus();
          }
        }}
      >
        <div className="mx-auto flex h-[76px] max-w-[1440px] items-center justify-between px-5 sm:px-8 xl:px-12">
          <div className="flex items-center gap-2.5">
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
            <span className="rounded-full border border-[#c9a96e]/45 bg-[#f7ebd8] px-2 py-1 text-[0.68rem] font-semibold text-[#674735] min-[360px]:px-2.5">{demo("shortTitle")}</span>
          </div>

          <nav aria-label={demo("publicNavigation")} className="hidden items-center gap-3 lg:flex xl:gap-7">
            {links.map((link) => {
              const isActive = isCurrent(link.href);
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

          <div className="hidden items-center gap-2 lg:flex xl:gap-4">
            <LocaleSwitcher />
            <Link className={`${buttonStyles("primary")} whitespace-nowrap lg:px-4 xl:px-6`} href="/booking">
              {t("book")}
            </Link>
          </div>

          <button
            aria-controls="mobile-menu"
            aria-expanded={isOpen}
            aria-label={isOpen ? t("closeMenu") : t("openMenu")}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[#493426]/15 text-[#493426] transition hover:bg-white lg:hidden"
            onClick={() => setIsOpen((open) => !open)}
            ref={menuToggle}
            type="button"
          >
            {isOpen ? <X aria-hidden="true" size={21} /> : <Menu aria-hidden="true" size={21} />}
          </button>
        </div>

        <div className={`max-h-[calc(100dvh-76px)] overflow-y-auto border-t border-[#493426]/8 bg-[#fff8ee] px-5 pb-6 pt-3 shadow-[0_24px_50px_rgba(73,52,38,0.12)] ${isOpen ? "lg:hidden" : "hidden"}`} id="mobile-menu">
          <nav aria-label={demo("publicNavigation")} className="mx-auto flex max-w-[1440px] flex-col">
            {links.map((link) => (
              <Link
                aria-current={isCurrent(link.href) ? "page" : undefined}
                className={`border-b border-[#493426]/8 px-2 py-3 font-serif text-2xl ${isCurrent(link.href) ? "bg-[#f3e5d2]" : "text-[#493426]"}`}
                href={link.href}
                key={link.key}
                onClick={closeMenu}
              >
                {t(link.key)}
              </Link>
            ))}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <LocaleSwitcher mobile onNavigate={closeMenu} />
              <Link className={buttonStyles("primary")} href="/booking" onClick={closeMenu}>
                {t("book")}
              </Link>
            </div>
          </nav>
        </div>
      </header>
    </>
  );
}
