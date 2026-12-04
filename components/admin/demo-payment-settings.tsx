"use client";

import {useTranslations} from "next-intl";
import {useState, type FormEvent} from "react";

import {usePaymentDemo} from "@/components/demo/payment-demo-provider";
import {buttonStyles} from "@/components/ui/button-styles";
import {SelectField} from "@/components/ui/select-field";
import {Link} from "@/i18n/navigation";
import {initialPaymentSettings, paymentMethods, type PaymentSettings} from "@/lib/demo/payments";

const languages = {sl: "Slovenščina", en: "English"} as const;

export function DemoPaymentSettings() {
  const {settings, setSettings} = usePaymentDemo();
  const t = useTranslations("Payments");
  const [draft, setDraft] = useState(settings);
  const [percentage, setPercentage] = useState(String(settings.depositPercent));
  const [fixed, setFixed] = useState((settings.depositFixedCents / 100).toFixed(2));
  const [feedback, setFeedback] = useState<"settingsSaved" | "settingsReset" | "invalidAmount">();

  function change(values: Partial<PaymentSettings>) {
    setDraft((current) => ({...current, ...values}));
    setFeedback(undefined);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const percent = Number(percentage);
    const amount = Math.round(Number(fixed.replace(",", ".")) * 100);
    const validPercent = /^\d+$/.test(percentage) && percent >= 1 && percent <= 99;
    const validFixed = /^\d+(?:[.,]\d{1,2})?$/.test(fixed) && amount >= 1 && amount <= 10000;
    if (draft.depositEnabled && (draft.depositKind === "percentage" ? !validPercent : !validFixed)) {
      setFeedback("invalidAmount");
      return;
    }

    setSettings({
      ...draft,
      depositPercent: validPercent ? percent : settings.depositPercent,
      depositFixedCents: validFixed ? amount : settings.depositFixedCents,
    });
    setFeedback("settingsSaved");
  }

  function restore() {
    setDraft(initialPaymentSettings);
    setPercentage(String(initialPaymentSettings.depositPercent));
    setFixed((initialPaymentSettings.depositFixedCents / 100).toFixed(2));
    setSettings(initialPaymentSettings);
    setFeedback("settingsReset");
  }

  const isError = feedback === "invalidAmount";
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
          <label className="mt-4 flex min-h-11 items-center gap-2 border-t border-[#493426]/12 pt-3 text-sm">
            <input checked={draft.depositEnabled} className="accent-[#493426]" onChange={(event) => change({depositEnabled: event.target.checked})} type="checkbox" />
            {t("enableDeposit")}
          </label>
          {draft.depositEnabled && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="min-w-0">
                <span className="field-label">{t("depositKind")}</span>
                <SelectField onChange={(event) => change({depositKind: event.target.value === "fixed" ? "fixed" : "percentage"})} value={draft.depositKind}>
                  <option value="percentage">{t("percentage")}</option>
                  <option value="fixed">{t("fixed")}</option>
                </SelectField>
              </label>
              <label className="min-w-0">
                <span className="field-label">{t(draft.depositKind === "percentage" ? "depositPercent" : "depositFixed")}</span>
                {draft.depositKind === "percentage"
                  ? <input aria-invalid={feedback === "invalidAmount"} className="field-input" inputMode="numeric" maxLength={3} onChange={(event) => {setPercentage(event.target.value); setFeedback(undefined);}} value={percentage} />
                  : <input aria-invalid={feedback === "invalidAmount"} className="field-input" inputMode="decimal" maxLength={8} onChange={(event) => {setFixed(event.target.value); setFeedback(undefined);}} value={fixed} />}
              </label>
            </div>
          )}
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
          <p className={`rounded-xl px-4 py-3 text-sm ${isError ? "bg-[#f8e6df] text-[#842f22]" : "bg-[#eee9d9]"}`} role={isError ? "alert" : "status"}>{t(feedback)}</p>
        )}
      </form>
    </section>
  );
}
