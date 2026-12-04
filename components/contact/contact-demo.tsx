import {getTranslations} from "next-intl/server";

import {DemoNotice} from "@/components/demo/demo-notice";
import {buttonStyles} from "@/components/ui/button-styles";

export async function ContactDemo() {
  const t = await getTranslations("Contact");
  const demo = await getTranslations("Demo");

  return (
    <section className="scroll-mt-24 rounded-[2rem] border border-[#493426]/8 bg-white p-5 shadow-[0_24px_70px_rgba(73,52,38,0.1)] sm:p-9" id="contact-form">
      <h2 className="mb-5 font-serif text-3xl sm:text-4xl">{t("formTitle")}</h2>
      <DemoNotice title={demo("title")}>{demo("contactDisabled")}</DemoNotice>
      <fieldset className="mt-6 min-w-0" disabled>
        <legend className="sr-only">{t("formTitle")}</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {(["firstName", "lastName", "emailAddress", "phoneNumber", "subject"] as const).map((field) => (
            <label className={field === "subject" ? "min-w-0 sm:col-span-2" : "min-w-0"} key={field}>
              <span className="field-label">{t(field)}</span>
              <input className="field-input !bg-[#f8f2e9]" />
            </label>
          ))}
          <label className="min-w-0 sm:col-span-2">
            <span className="field-label">{t("message")}</span>
            <textarea className="field-input min-h-28 resize-none !bg-[#f8f2e9]" />
          </label>
        </div>
        <button className={`${buttonStyles()} mt-5`} type="button">{t("submit")}</button>
      </fieldset>
    </section>
  );
}
