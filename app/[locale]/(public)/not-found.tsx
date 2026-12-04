import {getTranslations} from "next-intl/server";

import {buttonStyles} from "@/components/ui/button-styles";
import {LotusMark} from "@/components/ui/lotus-mark";
import {Link} from "@/i18n/navigation";

export default async function NotFound() {
  const t = await getTranslations("NotFound");
  return (
    <section className="page-hero flex min-h-[65svh] items-center py-24">
      <div className="page-shell text-center">
        <LotusMark className="mx-auto h-20 w-20 text-[#bc795b]" />
        <p className="mt-7 text-xs font-bold uppercase tracking-[0.24em] text-[#9d6047]">{t("eyebrow")}</p>
        <h1 className="mt-5 font-serif text-5xl text-[#493426] sm:text-7xl">{t("title")}</h1>
        <p className="mx-auto mt-5 max-w-lg text-lg leading-8 text-[#68584d]">{t("text")}</p>
        <Link className={`${buttonStyles("primary")} mt-8`} href="/">{t("action")}</Link>
      </div>
    </section>
  );
}
