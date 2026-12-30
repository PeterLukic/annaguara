"use client";

import {Banknote, Circle, CircleCheck, CreditCard} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";

import {euros, paymentMethods, type PaymentMethod} from "@/lib/demo/payments";

const icons = {card: CreditCard, appointment: Banknote};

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
    </span>
  );
}
export function PaymentOptions({settings, price, method, onMethod, persistent = false}: {
  persistent?: boolean;
  settings: {methods: Record<PaymentMethod, boolean>};
  price: number;
  method: PaymentMethod | null;
  onMethod: (method: PaymentMethod) => void;
}) {
  const t = useTranslations("Payments");
  const locale = useLocale();
  const booking = useTranslations("PublicBooking");
  const methods = paymentMethods.filter((item) => settings.methods[item]);

  if (!methods.length) return <p className="rounded-xl bg-[#f7ebd8] p-4 leading-6" role="status">{persistent ? booking("noMethods") : t("noMethods")}</p>;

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
                    <span className="mt-1 block text-sm leading-6 text-[#68584d]">{persistent && item === "card" ? booking("qaCard") : t(`${item}Hint`, {price: euros(price, locale)})}</span>
                    {item === "card" && <CardBrands />}
                  </span>
                  <Indicator aria-hidden="true" className="shrink-0 text-[#92543b]" size={17} />
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

    </>
  );
}

export function PaymentSummary({price, method}: {
  price: number;
  method: PaymentMethod;
}) {
  const t = useTranslations("Payments");
  const locale = useLocale();

  return (
    <section className="rounded-2xl border border-[#c9a96e]/45 bg-[#fffaf3] p-4 sm:p-5">
      <h3 className="font-serif text-2xl">{t("summary")}</h3>
      <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 break-words text-sm">
        <dt>{t("servicePrice")}</dt><dd className="text-right">{euros(price, locale)}</dd>
        <dt>{t("method")}</dt><dd className="text-right">{t(method)}</dd>
      </dl>
    </section>
  );
}
