"use client";

import {Circle, CircleCheck, CreditCard, Wallet} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";

import {depositFor, euros, paymentMethods, type PaymentMethod, type PaymentPlan, type PaymentSettings} from "@/lib/demo/payments";

const icons = {card: CreditCard, appointment: Wallet};

function CardBrands() {
  return (
    <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium">
      <span className="font-bold italic text-[#1a3480]">Visa</span>
      <span className="inline-flex items-center gap-1">
        <span aria-hidden="true" className="inline-flex">
          <span className="size-3 rounded-full bg-[#d91e2c]" />
          <span className="-ml-1 size-3 rounded-full bg-[#ec942c]/90" />
        </span>
        Mastercard
      </span>
      <span>Apple Pay</span>
      <span>Google Pay</span>
    </span>
  );
}
export function PaymentOptions({settings, price, method, plan, onMethod, onPlan}: {
  settings: PaymentSettings;
  price: number;
  method: PaymentMethod | null;
  plan: PaymentPlan;
  onMethod: (method: PaymentMethod) => void;
  onPlan: (plan: PaymentPlan) => void;
}) {
  const t = useTranslations("Payments");
  const locale = useLocale();
  const methods = paymentMethods.filter((item) => settings.methods[item]);
  const deposit = depositFor(price, settings);

  if (!methods.length) return <p className="rounded-xl bg-[#f7ebd8] p-4 leading-6" role="status">{t("noMethods")}</p>;

  return (
    <>
      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-semibold">{t("method")}</legend>
        <div className="grid gap-3">
          {methods.map((item) => {
            const Icon = icons[item];
            const Indicator = item === method ? CircleCheck : Circle;
            return (
              <label className="block cursor-pointer" key={item}>
                <input checked={item === method} className="peer sr-only" name="demo-payment-method" onChange={() => onMethod(item)} type="radio" value={item} />
                <span className="flex items-center gap-3 rounded-2xl border border-[#493426]/18 bg-white p-3.5 hover:bg-[#fff8ee] peer-checked:border-[#8c5c45] peer-checked:bg-[#fffaf3] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 sm:p-4">
                  <Icon aria-hidden="true" className="shrink-0 text-[#92543b]" size={20} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{t(item)}</span>
                    <span className="mt-1 block text-sm leading-6 text-[#68584d]">{t(`${item}Hint`)}</span>
                    {item === "card" && <CardBrands />}
                  </span>
                  <Indicator aria-hidden="true" className="shrink-0 text-[#92543b]" size={17} />
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {method === "card" && (
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-semibold">{t("paymentPlan")}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(["full", "deposit"] as const).filter((item) => item !== "deposit" || deposit > 0).map((item) => (
              <label className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border border-[#493426]/18 px-3 py-2 has-checked:bg-[#fff8ee]" key={item}>
                <input checked={plan === item} className="accent-[#493426]" name="demo-payment-plan" onChange={() => onPlan(item)} type="radio" value={item} />
                <span className="text-sm">{t(item)} · <strong>{euros(item === "full" ? price : deposit, locale)}</strong></span>
              </label>
            ))}
          </div>
          {settings.depositEnabled && deposit === 0 && <p className="mt-2 text-sm text-[#68584d]">{t("depositUnavailable")}</p>}
        </fieldset>
      )}
    </>
  );
}

export function PaymentSummary({price, method, plan, deposit, complete}: {
  price: number;
  method: PaymentMethod;
  plan: PaymentPlan;
  deposit: number;
  complete: boolean;
}) {
  const t = useTranslations("Payments");
  const locale = useLocale();
  const firstAmount = plan === "deposit" ? deposit : price;
  const status = method === "appointment" ? "payableAtVisit"
    : complete ? "simulatedPaid" : "cardBeforeConfirmation";

  return (
    <section className="rounded-2xl border border-[#c9a96e]/45 bg-[#fffaf3] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-serif text-2xl">{t("summary")}</h3>
        <span className="rounded-full bg-[#f3e5d2] px-3 py-1 text-sm font-semibold">{t(status)}</span>
      </div>
      <dl className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 text-sm">
        <dt>{t("servicePrice")}</dt><dd className="text-right">{euros(price, locale)}</dd>
        <dt>{t("method")}</dt><dd className="text-right">{t(method)}</dd>
        <dt>{t("paymentPlan")}</dt><dd className="text-right">{t(plan)}</dd>
        {method !== "appointment" && (
          <><dt>{t(plan === "deposit" ? "deposit" : "examplePayment")}</dt><dd className="text-right">{euros(firstAmount, locale)}</dd></>
        )}
        {plan !== "full" && (
          <><dt>{t("balanceAtVisit")}</dt><dd className="text-right">{euros(plan === "deposit" ? price - deposit : price, locale)}</dd></>
        )}
        <dt className="mt-1 border-t border-[#493426]/15 pt-2 font-semibold">{t("total")}</dt>
        <dd className="mt-1 border-t border-[#493426]/15 pt-2 text-right font-semibold">{euros(price, locale)}</dd>
      </dl>
    </section>
  );
}
