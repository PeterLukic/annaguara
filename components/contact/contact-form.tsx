"use client";

import {zodResolver} from "@hookform/resolvers/zod";
import {Send} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";
import {useState} from "react";
import {useForm} from "react-hook-form";

import {buttonStyles} from "@/components/ui/button-styles";
import {Link} from "@/i18n/navigation";
import {contactFormSchema, type ContactFormInput} from "@/lib/validation/contact";

type SubmitState = "idle" | "success" | "not-ready" | "error";

export function ContactForm() {
  const t = useTranslations("Contact");
  const locale = useLocale() as "sl" | "en";
  const [submitState, setSubmitState] = useState<SubmitState>("idle");
  const {
    register,
    handleSubmit,
    reset,
    formState: {errors, isSubmitting},
  } = useForm<ContactFormInput>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      subject: "",
      message: "",
      consent: false as true,
      website: "",
      locale,
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setSubmitState("idle");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(values),
      });
      const payload = (await response.json()) as {code?: string};

      if (response.ok) {
        setSubmitState("success");
        reset({...values, firstName: "", lastName: "", email: "", phone: "", subject: "", message: "", consent: false as true, website: ""});
        return;
      }

      setSubmitState(payload.code === "EMAIL_NOT_CONFIGURED" ? "not-ready" : "error");
    } catch {
      setSubmitState("error");
    }
  });

  const errorFor = (name: keyof ContactFormInput) => {
    if (!errors[name]) return null;
    if (name === "email") return t("invalidEmail");
    if (name === "message") return t("messageMin");
    if (name === "consent") return t("consentRequired");
    return t("required");
  };

  return (
    <form className="rounded-[2rem] border border-[#493426]/8 bg-white p-6 shadow-[0_24px_70px_rgba(73,52,38,0.1)] sm:p-9" id="contact-form" onSubmit={onSubmit}>
      <h2 className="font-serif text-3xl text-[#493426] sm:text-4xl">{t("formTitle")}</h2>
      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <Field error={errorFor("firstName")} label={t("firstName")}>
          <input aria-invalid={Boolean(errors.firstName)} autoComplete="given-name" className="field-input" {...register("firstName")} />
        </Field>
        <Field error={errorFor("lastName")} label={t("lastName")}>
          <input aria-invalid={Boolean(errors.lastName)} autoComplete="family-name" className="field-input" {...register("lastName")} />
        </Field>
        <Field error={errorFor("email")} label={t("emailAddress")}>
          <input aria-invalid={Boolean(errors.email)} autoComplete="email" className="field-input" inputMode="email" type="email" {...register("email")} />
        </Field>
        <Field error={errorFor("phone")} label={t("phoneNumber")}>
          <input aria-invalid={Boolean(errors.phone)} autoComplete="tel" className="field-input" inputMode="tel" type="tel" {...register("phone")} />
        </Field>
        <div className="sm:col-span-2">
          <Field error={errorFor("subject")} label={t("subject")}>
            <input aria-invalid={Boolean(errors.subject)} className="field-input" {...register("subject")} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field error={errorFor("message")} label={t("message")}>
            <textarea aria-invalid={Boolean(errors.message)} className="field-input min-h-36 resize-y" {...register("message")} />
          </Field>
        </div>
      </div>

      <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label>{t("honeypot")}<input autoComplete="off" tabIndex={-1} {...register("website")} /></label>
      </div>
      <input type="hidden" {...register("locale")} />

      <label className="mt-6 flex cursor-pointer items-start gap-3 text-sm leading-6 text-[#68584d]">
        <input className="mt-1 h-5 w-5 shrink-0 accent-[#493426]" type="checkbox" {...register("consent")} />
        <span>{t("consent")} <Link className="font-semibold underline underline-offset-4" href="/privacy">{t("privacyLink")}</Link></span>
      </label>
      {errors.consent ? <p className="field-error">{t("consentRequired")}</p> : null}
      <p className="mt-4 rounded-xl bg-[#f3e5d2]/55 px-4 py-3 text-xs leading-5 text-[#68584d]">{t("privacyNote")}</p>

      {submitState !== "idle" ? (
        <p
          aria-live="polite"
          className={`mt-5 rounded-xl px-4 py-3 text-sm ${
            submitState === "success" ? "bg-[#e7f1e7] text-[#315b38]" : "bg-[#f8e6df] text-[#7d392b]"
          }`}
          role="status"
        >
          {submitState === "success" ? t("success") : submitState === "not-ready" ? t("notReady") : t("error")}
        </p>
      ) : null}

      <button className={`${buttonStyles("primary")} mt-7 w-full gap-2 sm:w-auto`} disabled={isSubmitting} type="submit">
        <Send aria-hidden="true" size={17} />
        {isSubmitting ? t("sending") : t("submit")}
      </button>
    </form>
  );
}

function Field({children, error, label}: {children: React.ReactNode; error: string | null; label: string}) {
  return (
    <label className="block">
      <span className="field-label">{label}</span>
      {children}
      {error ? <span className="field-error block">{error}</span> : null}
    </label>
  );
}
