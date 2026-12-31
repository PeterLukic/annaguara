import {getTranslations} from "next-intl/server";

export default async function Loading() {
  const t = await getTranslations("AdminDemo");
  return <p className="page-shell py-10" role="status">{t("loadingStaff")}</p>;
}
