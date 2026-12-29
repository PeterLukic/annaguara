"use client";

import {useAdminGuard} from "./use-admin-guard";
import {Banknote, Headphones, RotateCcw, ShoppingBag} from "lucide-react";
import {useFormatter, useLocale, useTranslations} from "next-intl";
import {useRef, useState} from "react";

import {useDemo} from "@/components/demo/demo-provider";
import {buttonStyles} from "@/components/ui/button-styles";
import {SelectField} from "@/components/ui/select-field";
import {Link} from "@/i18n/navigation";
import {meditationSalesSummary, type MeditationSale} from "@/lib/demo/meditation-sales";

const statuses = ["all", "paid", "refunded"] as const;

export function DemoMeditationSales() {
  const verifyStaff = useAdminGuard();
  const {meditationSales, refundMeditation} = useDemo();
  const t = useTranslations("MeditationSales");
  const management = useTranslations("MeditationManagement");
  const common = useTranslations("Common");
  const locale = useLocale();
  const language = locale === "sl" ? "sl" : "en";
  const format = useFormatter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<(typeof statuses)[number]>("all");
  const [pendingRefund, setPendingRefund] = useState<string>();
  const [refundedReference, setRefundedReference] = useState<string>();
  const refundButton = useRef<HTMLButtonElement>(null);
  const recordsHeading = useRef<HTMLHeadingElement>(null);

  const search = query.trim().toLocaleLowerCase(locale);
  const filtered = meditationSales.filter((sale) => (
    (status === "all" || status === sale.status) &&
    (!search || [sale.reference, sale.email, sale.title.sl, sale.title.en].some((value) => value.toLocaleLowerCase(locale).includes(search)))
  ));
  const totals = meditationSalesSummary(meditationSales);
  const currency = (cents: number) => format.number(cents / 100, {style: "currency", currency: "EUR"});
  const metrics = [
    {label: "sales", value: totals.sales, icon: ShoppingBag},
    {label: "revenue", value: currency(totals.revenueCents), icon: Banknote},
    {label: "purchased", value: totals.purchased, icon: Headphones},
    {label: "refundedMetric", value: totals.refunded, icon: RotateCcw},
  ] as const;

  async function confirmRefund(sale: MeditationSale) {
    if (!await verifyStaff()) return;
    if (!refundMeditation(sale.reference)) return;
    setPendingRefund(undefined);
    setRefundedReference(sale.reference);
    recordsHeading.current?.focus();
  }

  return (
    <div className="space-y-5">
      <section aria-label={t("metricsTitle")} className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        {metrics.map(({label, value, icon: Icon}) => (
          <div className="demo-panel flex items-start gap-3" key={label}>
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#f3e5d2]"><Icon aria-hidden="true" size={18} /></span>
            <div className="min-w-0">
              <p className="text-sm leading-5 text-[#68584d]">{t(label)}</p>
              <p className="mt-1 break-words font-serif text-3xl leading-tight tabular-nums">{value}</p>
            </div>
          </div>
        ))}
      </section>

      <section aria-labelledby="meditation-sales-records" className="demo-panel">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-2xl" id="meditation-sales-records" ref={recordsHeading} tabIndex={-1}>{t("recordsTitle")}</h2>
          <Link className={buttonStyles("secondary")} href="/meditations">{management("viewCatalog")}</Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block min-w-0">
            <span className="field-label">{t("search")}</span>
            <input className="field-input" onChange={(event) => {setQuery(event.target.value); setPendingRefund(undefined);}} type="search" value={query} />
          </label>
          <label className="block min-w-0">
            <span className="field-label">{t("paymentStatus")}</span>
            <SelectField onChange={(event) => {
              setStatus(statuses.find((option) => option === event.target.value) ?? "all");
              setPendingRefund(undefined);
            }} value={status}>
              {statuses.map((option) => <option key={option} value={option}>{t(`status.${option}`)}</option>)}
            </SelectField>
          </label>
        </div>
        <p className="my-4 text-sm text-[#68584d]" role="status">{t("results", {count: filtered.length})}</p>
        {refundedReference && <p className="my-4 rounded-xl bg-[#eee9d9] px-4 py-3 text-sm" role="status">{t("refundDone", {reference: refundedReference})}</p>}
        {filtered.length > 0 && (
          <ul className="divide-y divide-[#493426]/12">
            {filtered.map((sale) => {
              const date = new Date(sale.purchasedAt);
              const pending = pendingRefund === sale.reference;
              return (
                <li className="py-4 first:pt-0 last:pb-0" key={sale.reference}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="min-w-0 break-words font-serif text-xl">{sale.title[language]}</h3>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${sale.status === "paid" ? "bg-[#e6ebdf] text-[#395136]" : "bg-[#e9e9ef] text-[#4c4a61]"}`}>{t(`status.${sale.status}`)}</span>
                  </div>
                  <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2 xl:grid-cols-4">
                    <div><dt className="text-[#68584d]">{t("reference")}</dt><dd className="mt-1 break-words font-semibold">{sale.reference}</dd></div>
                    <div className="min-w-0"><dt className="text-[#68584d]">{t("email")}</dt><dd className="mt-1 break-all">{sale.email}</dd></div>
                    <div><dt className="text-[#68584d]">{t("date")}</dt><dd className="mt-1"><time dateTime={date.toISOString()}>{format.dateTime(date, {dateStyle: "medium", timeStyle: "short"})}</time></dd></div>
                    <div><dt className="text-[#68584d]">{common("price")}</dt><dd className="mt-1 font-semibold tabular-nums">{currency(sale.priceCents)}</dd></div>
                  </dl>
                  {sale.status === "paid" && (
                    <button aria-expanded={pending} className={`${buttonStyles("secondary")} mt-3 gap-2`} onClick={(event) => {
                      refundButton.current = event.currentTarget;
                      setPendingRefund(pending ? undefined : sale.reference);
                      setRefundedReference(undefined);
                    }} type="button"><RotateCcw aria-hidden="true" size={16} />{t("refund")}</button>
                  )}
                  {pending && (
                    <div className="mt-3 rounded-xl bg-[#f8e6df] p-4 text-sm leading-6">
                      <p className="font-semibold">{t("refundQuestion", {amount: currency(sale.priceCents)})}</p>
                      <p className="mt-1">{t("refundNotice")}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button className={buttonStyles("secondary")} onClick={() => {
                          setPendingRefund(undefined);
                          refundButton.current?.focus();
                        }} type="button">{t("cancel")}</button>
                        <button className={buttonStyles()} onClick={() => confirmRefund(sale)} type="button">{t("confirmRefund")}</button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
