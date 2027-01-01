"use client";

import {useAdminGuard} from "./use-admin-guard";
import {useTranslations} from "next-intl";
import {useRef, useState, type FormEvent} from "react";

import {useDemo} from "@/components/demo/demo-provider";
import {buttonStyles} from "@/components/ui/button-styles";
import {Link, useRouter} from "@/i18n/navigation";
import {saveBookingSettings} from "@/lib/reservations/staff-actions";
import type {StoredBookingSettings} from "@/lib/reservations/settings";
import {initialPaymentSettings, paymentMethods, type PaymentSettings} from "@/lib/demo/payments";

type Feedback = {key: string; error?: boolean};
export function DemoPaymentSettings({stored}: {stored?: StoredBookingSettings}) {
  const [feedback, setFeedback] = useState<Feedback>();
  return <SettingsEditor key={stored?.version ?? "demo"} stored={stored} feedback={feedback} setFeedback={setFeedback} />;
}

function SettingsEditor({stored, feedback, setFeedback}: {stored?: StoredBookingSettings;
  feedback?: Feedback; setFeedback: (feedback?: Feedback) => void}) {
  const verifyStaff = useAdminGuard();
  const {settings, setSettings} = useDemo();
  const t = useTranslations("Payments");
  const [draft, setDraft] = useState<PaymentSettings>(stored ?? settings);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const router = useRouter();

  function change(values: Partial<PaymentSettings>) {
    setDraft((current) => ({...current, ...values}));
    setFeedback(undefined);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setFeedback(undefined);
    try {
      if (stored) {
        const result = await saveBookingSettings({version: stored.version, methods: draft.methods, policy: draft.policy});
        if (result.ok) setFeedback({key: "persistentSaved"});
        else {
          const errors = {invalidTransition: "invalidSettings", stale: "settingsChanged", forbidden: "writeForbidden", unavailable: "settingsUnavailable"} as const;
          setFeedback({key: errors[result.reason], error: true});
          router.refresh();
        }
      } else if (await verifyStaff()) {
        setSettings(draft);
        setFeedback({key: "settingsSaved"});
      }
    } catch {
      setFeedback({key: "settingsUnavailable", error: true});
      if (stored) router.refresh();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function restore() {
    if (stored) {
      change(initialPaymentSettings);
      return;
    }
    if (!await verifyStaff()) return;
    setDraft(initialPaymentSettings);
    setSettings(initialPaymentSettings);
    setFeedback({key: "settingsReset"});
  }

  return (
    <section className="demo-panel mt-6" id="payment-settings">
      <h2 className="font-serif text-3xl">{t("settingsTitle")}</h2>
      <p className="mb-5 mt-2 max-w-2xl leading-7 text-[#68584d]">{t(stored ? "persistentSettingsIntro" : "settingsIntro")}</p>
      <form className="space-y-6" noValidate onSubmit={save}>
        <fieldset disabled={busy} className="rounded-2xl bg-[#fff8ee] p-4">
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

        <fieldset disabled={busy} className="grid gap-4 rounded-2xl border border-[#493426]/12 p-4 sm:grid-cols-2">
          <legend className="px-2 font-semibold">{t("policy")}</legend>
          {(["sl", "en"] as const).map((language) => (
            <label className="min-w-0" key={language}>
              <span className="field-label">{t(`language_${language}`)}</span>
              <textarea autoComplete="off" className="field-input resize-y" lang={language} maxLength={500} onChange={(event) => change({policy: {...draft.policy, [language]: event.target.value}})} placeholder={t(stored ? "defaultPolicyHint" : "exampleTextOnly")} rows={3} value={draft.policy[language]} />
            </label>
          ))}
        </fieldset>
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={busy} className={buttonStyles()} type="submit">{t(busy ? "savingSettings" : stored ? "persistentSave" : "saveSettings")}</button>
          <button disabled={busy} className={buttonStyles("secondary")} onClick={restore} type="button">{t("resetSettings")}</button>
          <Link className={buttonStyles("text")} href="/booking">{t(stored ? "publicBooking" : "openBooking")}</Link>
        </div>
        {feedback && (
          <p className={`rounded-xl px-4 py-3 text-sm ${feedback.error ? "bg-[#f8e6df] text-[#842f22]" : "bg-[#eee9d9]"}`} role={feedback.error ? "alert" : "status"}>{t(feedback.key)}</p>
        )}
      </form>
    </section>
  );
}
