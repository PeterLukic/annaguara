"use client";

import {Check, CreditCard, Headphones, X} from "lucide-react";
import Image from "next/image";
import {useFormatter, useTranslations} from "next-intl";
import {useEffect, useId, useRef, useState, type FormEvent} from "react";

import {useDemo} from "@/components/demo/demo-provider";
import {MeditationAudioPlayer} from "@/components/meditations/meditation-audio-player";
import {buttonStyles} from "@/components/ui/button-styles";
import {meditationCheckoutSchema} from "@/lib/demo/meditation-sales";
import type {PublicMeditation} from "@/lib/meditations";

export function MeditationCheckout({meditation, onClose}: {meditation: PublicMeditation; onClose: () => void}) {
  const {meditationSales, purchaseMeditation} = useDemo();
  const t = useTranslations("MeditationCheckout");
  const common = useTranslations("Common");
  const audio = useTranslations("MeditationAudio");
  const demo = useTranslations("Demo");
  const format = useFormatter();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const emailField = useRef<HTMLInputElement>(null);
  const termsField = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [touched, setTouched] = useState(false);
  const [rejected, setRejected] = useState(false);
  const purchase = meditationSales.find((sale) => sale.meditationId === meditation.id && sale.status === "paid");
  const price = format.number((purchase?.priceCents ?? meditation.priceCents) / 100, {style: "currency", currency: "EUR"});
  const validation = meditationCheckoutSchema.safeParse({email, accepted});
  const emailInvalid = touched && !validation.success && validation.error.issues.some((issue) => issue.path[0] === "email");
  const termsInvalid = touched && !accepted;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => {if (element.open) element.close();};
  }, []);

  useEffect(() => {
    heading.current?.focus();
  }, [purchase]);

  function close() {
    dialog.current?.close();
    onClose();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (purchase) return;
    setTouched(true);
    setRejected(false);
    if (!validation.success) {
      const invalidEmail = validation.error.issues.some((issue) => issue.path[0] === "email");
      (invalidEmail ? emailField : termsField).current?.focus();
      return;
    }
    if (!purchaseMeditation(meditation.id, meditation.priceCents, validation.data.email, validation.data.accepted)) setRejected(true);
  }

  return (
    <dialog
      aria-labelledby={`${id}-title`}
      className="payment-detail fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto overscroll-contain rounded-3xl border border-[#c9a96e]/45 bg-[#fffaf3] p-4 text-[#493426] shadow-xl backdrop:bg-[#38271e]/65 sm:p-7"
      onCancel={(event) => {event.preventDefault(); close();}}
      ref={dialog}
    >
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[#9d6047]">{t("badge")}</p>
          <h2 className="font-serif text-2xl leading-tight sm:text-3xl" id={`${id}-title`} ref={heading} tabIndex={-1}>{t(purchase ? "confirmed" : "title")}</h2>
        </div>
        <button aria-label={common("close")} className="grid size-11 shrink-0 place-items-center rounded-full border border-[#493426]/15 hover:bg-[#f3e5d2]" onClick={close} type="button"><X aria-hidden="true" size={20} /></button>
      </header>

      <div className="my-5 grid gap-3 rounded-2xl border border-[#c9a96e]/40 bg-white/70 p-3.5 sm:grid-cols-[7rem_minmax(0,1fr)]">
        <div className="relative aspect-[4/3] w-28 overflow-hidden rounded-xl bg-[#f3e5d2]">
          <Image alt={meditation.cover.alt} className="object-cover" fill sizes="112px" src={meditation.cover.src} unoptimized={meditation.cover.src.startsWith("data:")} />
        </div>
        <div className="min-w-0 space-y-1.5 break-words">
          <h3 className="font-serif text-xl">{meditation.title}</h3>
          <p className="text-sm leading-6 text-[#68584d]">{meditation.description}</p>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium"><Headphones aria-hidden="true" size={16} />{t("digitalProduct")} · {demo("minutes", {count: meditation.durationMinutes})}</p>
        </div>
        <dl className="flex flex-wrap justify-between gap-2 border-t border-[#c9a96e]/35 pt-3 font-semibold sm:col-span-2">
          <dt>{t("total")}</dt><dd className="tabular-nums">{price}</dd>
        </dl>
      </div>

      {purchase ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-2xl bg-[#e6ebdf] p-4 text-sm leading-6 text-[#395136]">
            <Check aria-hidden="true" className="mt-0.5 shrink-0" size={19} />
            <div>
              <p>{t("unlocked")}</p>
              <p>{t("reference", {reference: purchase.reference})}</p>
            </div>
          </div>
          {meditation.purchased && meditation.recording ? (
            <MeditationAudioPlayer allowDownload listenLabel={audio("listenFull")} recording={meditation.recording} title={meditation.title} />
          ) : <p className="rounded-2xl border border-[#c9a96e]/40 p-4 text-sm leading-6">{t("missingRecording")}</p>}
          <p className="text-sm leading-6 text-[#68584d]">{t("emailIllustration")}</p>
          <button className={buttonStyles()} onClick={close} type="button">{t("back")}</button>
        </div>
      ) : (
        <form className="space-y-4" noValidate onSubmit={submit}>
          <p className="text-sm leading-6 text-[#68584d]" id={`${id}-notice`}>{t("fictionalNotice")}</p>
          <div>
            <label className="field-label" htmlFor={`${id}-email`}>{t("email")}</label>
            <input aria-describedby={emailInvalid ? `${id}-notice ${id}-email-error` : `${id}-notice`} aria-invalid={emailInvalid} autoComplete="off" className="field-input" id={`${id}-email`} maxLength={254} onChange={(event) => setEmail(event.target.value)} placeholder="visitor@example.com" ref={emailField} required type="email" value={email} />
            {emailInvalid && <p className="field-error" id={`${id}-email-error`} role="alert">{t("emailError")}</p>}
          </div>
          <label className="flex items-start gap-3 text-sm leading-6">
            <input aria-describedby={termsInvalid ? `${id}-terms-error` : undefined} aria-invalid={termsInvalid} checked={accepted} className={`mt-1 size-4 shrink-0 accent-[#493426] ${termsInvalid ? "ring-1 ring-[#9c3d2c]" : ""}`} onChange={(event) => setAccepted(event.target.checked)} ref={termsField} required type="checkbox" />
            {t("terms")}
          </label>
          {termsInvalid && <p className="field-error" id={`${id}-terms-error`} role="alert">{t("termsError")}</p>}
          <div className="rounded-2xl border border-[#c9a96e]/45 bg-[#f7ebd8] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#79523b]">{t("stripeDemo")}</p>
            <p className="mt-2 flex items-center gap-2 font-semibold"><CreditCard aria-hidden="true" className="shrink-0" size={19} />{t("cardMethod")}</p>
            <p className="mt-1 text-sm leading-6 text-[#68584d]">{t("cardNotice")}</p>
          </div>
          {rejected && <p className="rounded-xl bg-[#f8e6df] p-3 text-sm text-[#842f22]" role="alert">{t("unavailable")}</p>}
          <div className="flex flex-wrap gap-2">
            <button className={buttonStyles()} type="submit">{t("confirm", {price})}</button>
            <button className={buttonStyles("secondary")} onClick={close} type="button">{t("back")}</button>
          </div>
        </form>
      )}
    </dialog>
  );
}
