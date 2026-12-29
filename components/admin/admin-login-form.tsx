"use client";

import {Eye, EyeOff} from "lucide-react";
import {useTranslations} from "next-intl";
import {useActionState, useState} from "react";
import {buttonStyles} from "@/components/ui/button-styles";
import {signIn} from "@/lib/admin/actions";

export function AdminLoginForm({configured, initialError, section}: {
  configured: boolean; initialError: string | null; section: string;
}) {
  const t = useTranslations("AdminAuth");
  const [visible, setVisible] = useState(false);
  const [email, setEmail] = useState("");
  const [error, submit, pending] = useActionState(signIn.bind(null, section), configured ? initialError : "unavailable");
  return (
    <form action={submit} noValidate aria-busy={pending} className="space-y-5">
      <label className="block">
        <span className="field-label">{t("email")}</span>
        <input className="field-input" type="email" name="email" autoComplete="username" required maxLength={254}
          value={email} onChange={event => setEmail(event.target.value)} aria-invalid={error === "invalidEmail"}
          aria-describedby={error === "invalidEmail" ? "login-error" : undefined} />
      </label>
      <div>
        <label className="field-label" htmlFor="admin-password">{t("password")}</label>
        <div className="relative">
          <input id="admin-password" className="field-input !pr-14" type={visible ? "text" : "password"}
            name="password" autoComplete="current-password" required aria-invalid={error === "invalidPassword"}
            aria-describedby={error === "invalidPassword" ? "login-error" : undefined} />
          <button type="button" className="absolute inset-y-0 right-1 grid w-11 place-items-center rounded-lg"
            aria-label={t(visible ? "hidePassword" : "showPassword")} aria-controls="admin-password"
            onClick={() => setVisible(!visible)}>
            {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
          </button>
        </div>
      </div>
      {error && <p id="login-error" role="alert" className="field-error">{t(error)}</p>}
      <button className={`${buttonStyles()} w-full`} disabled={pending || !configured} type="submit">
        {t(pending ? "signingIn" : "signIn")}
      </button>
    </form>
  );
}
