"use client";

import {useAdminGuard} from "./use-admin-guard";
import {useTranslations} from "next-intl";
import {useState, type FormEvent} from "react";

import {useDemo} from "@/components/demo/demo-provider";
import {buttonStyles} from "@/components/ui/button-styles";
import {Link} from "@/i18n/navigation";
import {initialPaymentSettings, paymentMethods, type PaymentSettings} from "@/lib/demo/payments";

const languages = {sl: "Slovenščina", en: "English"} as const;

export function DemoPaymentSettings() {
  const verifyStaff = useAdminGuard();
  const {settings, setSettings} = useDemo();
  const t = useTranslations("Payments");
  const [draft, setDraft] = useState(settings);
  const [feedback, setFeedback] = useState<"settingsSaved" | "settingsReset">();

  function change(values: Partial<PaymentSettings>) {
    setDraft((current) => ({...current, ...values}));
    setFeedback(undefined);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!await verifyStaff()) return;
    setSettings(draft);
    setFeedback("settingsSaved");
  }

  async function restore() {
    if (!await verifyStaff()) return;
    setDraft(initialPaymentSettings);
    setSettings(initialPaymentSettings);
    setFeedback("settingsReset");
  }

  return (
    <section className="demo-panel mt-6" id="payment-settings">
      <h2 className="font-serif text-3xl">{t("settingsTitle")}</h2>
      <p className="mb-5 mt-2 max-w-2xl leading-7 text-[#68584d]">{t("settingsIntro")}</p>
      <form className="space-y-6" noValidate onSubmit={save}>
        <fieldset className="rounded-2xl bg-[#fff8ee] p-4">
          <legend className="float-left mb-3 w-full font-semibold">{t("enabledMethods")}</legend>
          <div className="clear-both grid gap-2 sm:grid-cols-2">
            {paymentMethods.map((method) => (
              <label className="flex min-h-11 items-center gap-2 rounded-xl border border-[#493426]/12 bg-white px-3 text-sm" key={method}>
                <input checked={draft.methods[method]} className="accent-[#493426]" onChange={(event) => change({methods: {...draft.methods, [method]: event.target.checked}})} type="checkbox" />
                {t(method)}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="grid gap-4 rounded-2xl border border-[#493426]/12 p-4 sm:grid-cols-2">
          <legend className="px-2 font-semibold">{t("policy")}</legend>
          {(["sl", "en"] as const).map((language) => (
            <label className="min-w-0" key={language}>
              <span className="field-label">{languages[language]}</span>
              <textarea autoComplete="off" className="field-input resize-y" lang={language} maxLength={500} onChange={(event) => change({policy: {...draft.policy, [language]: event.target.value}})} placeholder={t("exampleTextOnly")} rows={3} value={draft.policy[language]} />
            </label>
          ))}
        </fieldset>
        <div className="flex flex-wrap items-center gap-3">
          <button className={buttonStyles()} type="submit">{t("saveSettings")}</button>
          <button className={buttonStyles("secondary")} onClick={restore} type="button">{t("resetSettings")}</button>
          <Link className={buttonStyles("text")} href="/booking">{t("openBooking")}</Link>
        </div>
        {feedback && (
          <p className="rounded-xl bg-[#eee9d9] px-4 py-3 text-sm" role="status">{t(feedback)}</p>
        )}
      </form>
    </section>
  );
}
