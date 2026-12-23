import { getTranslations } from "next-intl/server";
import { FaInstagram, FaFacebookF } from "react-icons/fa";

import { Link } from "@/i18n/navigation";
import { LotusMark } from "@/components/ui/lotus-mark";

export async function Footer() {
  const t = await getTranslations("Footer");
  const nav = await getTranslations("Navigation");
  const brand = await getTranslations("Brand");
  const demo = await getTranslations("Demo");
  const year = new Date().getFullYear();

  return (
    <footer className="bg-[#38271e] text-white">
      <div className="mx-auto grid max-w-[1440px] gap-12 px-5 py-16 sm:px-8 md:grid-cols-2 lg:grid-cols-[1.3fr_0.7fr_0.7fr_0.9fr] lg:px-12 lg:py-20">

        <div className="max-w-sm">
          <Link className="inline-flex items-center gap-3" href="/">
            <LotusMark className="h-10 w-10 text-[#d8b97d]" />
            <span className="font-serif text-3xl">
              {brand("name")}
            </span>
          </Link>

          <p className="mt-5 leading-7 text-white/65">
            {t("description")}
          </p>

          <p className="mt-4 font-serif text-xl italic text-[#edd7ad]">
            {brand("slogan")}
          </p>
        </div>

        <div>
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[#d8b97d]">
            {t("explore")}
          </h2>

          <ul className="mt-5 space-y-3 text-sm text-white/70">
            <li>
              <Link className="transition hover:text-white" href="/about">
                {nav("about")}
              </Link>
            </li>

            <li>
              <Link className="transition hover:text-white" href="/services">
                {nav("services")}
              </Link>
            </li>

            <li>
              <Link className="transition hover:text-white" href="/meditations">
                {nav("meditations")}
              </Link>
            </li>

            <li>
              <Link className="transition hover:text-white" href="/gallery">
                {nav("gallery")}
              </Link>
            </li>

            <li>
              <Link className="transition hover:text-white" href="/contact">
                {nav("contact")}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[#d8b97d]">
            {t("legal")}
          </h2>

          <ul className="mt-5 space-y-3 text-sm text-white/70">
            <li>
              <Link className="transition hover:text-white" href="/privacy">
                {t("privacy")}
              </Link>
            </li>

            <li>
              <Link className="transition hover:text-white" href="/terms">
                {t("terms")}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[#d8b97d]">
            {t("social")}
          </h2>

          <div className="mt-5 flex gap-3 text-[#d8b97d]">
            <a
              href="https://www.instagram.com/annaguara_magic/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              title="Instagram"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 transition hover:scale-110 hover:bg-[#d8b97d] hover:text-[#38271e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d8b97d]"
            >
              <FaInstagram size={21} />
            </a>

            <a
              href="https://www.facebook.com/profile.php?id=61586415356897"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
              title="Facebook"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 transition hover:scale-110 hover:bg-[#d8b97d] hover:text-[#38271e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d8b97d]"
            >
              <FaFacebookF size={20} />
            </a>
          </div>
        </div>

      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-5 py-6 text-xs text-white/45 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12">

          <p>
            © {year} AnnaGuara. {t("rights")}
          </p>

          <p>{demo("footerNotice")}</p>

          <Link
            className="inline-flex min-h-9 items-center self-start text-sm text-[#eed8bd] underline decoration-[#c9a96e]/60 underline-offset-4 hover:text-white"
            href="/admin/dashboard"
          >
            {demo("adminLink")}
          </Link>

        </div>
      </div>
    </footer>
  );
}