import {getTranslations, setRequestLocale} from "next-intl/server";
import {AdminLoginForm} from "@/components/admin/admin-login-form";
import {LotusMark} from "@/components/ui/lotus-mark";
import {Link} from "@/i18n/navigation";
import type {AppLocale} from "@/i18n/routing";
import {isDemoAdminSection} from "@/lib/demo/admin-sections";
import {getSupabaseConfig} from "@/lib/supabase/config";

type Props = {
  params: Promise<{locale: AppLocale}>;
  searchParams: Promise<{status?: string; section?: string}>;
};

export async function generateMetadata({params}: Pick<Props, "params">) {
  const {locale} = await params;
  const t = await getTranslations({locale, namespace: "AdminAuth"});
  return {title: t("title")};
}

export default async function AdminLoginPage({params, searchParams}: Props) {
  const [{locale}, {status, section}] = await Promise.all([params, searchParams]);
  setRequestLocale(locale);
  const t = await getTranslations("AdminAuth");
  return (
    <main className="paper-texture grid min-h-svh place-items-center px-5 py-12">
      <section aria-labelledby="login-title" className="w-full max-w-md rounded-[2rem] border border-[#493426]/10 bg-[#fffcf7] p-7 shadow-[0_24px_70px_rgba(73,52,38,0.10)] sm:p-10">
        <Link href="/" className="inline-flex items-center gap-2 font-serif text-2xl text-[#493426]">
          <LotusMark className="size-9 text-[#bc795b]" />AnnaGuara
        </Link>
        <h1 id="login-title" className="mb-7 mt-8 font-serif text-4xl leading-tight text-[#493426]">{t("title")}</h1>
        <AdminLoginForm configured={Boolean(getSupabaseConfig())}
          initialError={status === "denied" || status === "unavailable" ? status : null}
          section={section && isDemoAdminSection(section) ? section : "dashboard"} />
        <Link href="/" className="mt-7 inline-block text-sm font-medium underline decoration-[#c9a96e] underline-offset-4">{t("back")}</Link>
      </section>
    </main>
  );
}
