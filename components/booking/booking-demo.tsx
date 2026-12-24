"use client";

import {CalendarDays, Check, Clock3, Minus, Plus} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";
import {useEffect, useRef, useState} from "react";
import {z} from "zod";

import {BookingPhoneInput} from "@/components/booking/booking-phone-input";
import {PaymentOptions, PaymentSummary} from "@/components/booking/payment-preview";
import {DemoCalendar} from "@/components/demo/calendar";
import {useDemo} from "@/components/demo/demo-provider";
import {buttonStyles} from "@/components/ui/button-styles";
import {SelectField} from "@/components/ui/select-field";
import {Link} from "@/i18n/navigation";
import {bookingPrice, validParticipantCount} from "@/lib/demo/capacity";
import {addDays, appointmentRange, appointmentTimeLabel, availableDemoSlots, displayDate, type DemoReservation} from "@/lib/demo/data";
import {euros, type PaymentMethod} from "@/lib/demo/payments";
import type {DemoService} from "@/lib/demo/services";
import {bookingDefaultCountry, bookingExamplePhone, bookingPhoneError, validBookingPhone} from "@/lib/validation/booking-phone";

const stages = ["schedule", "details", "payment", "review"] as const;
const freeStages = stages.filter((stage) => stage !== "payment");
type Stage = (typeof stages)[number] | "complete";
const emptyDetails = {name: "", email: "", phone: "", phoneCountry: bookingDefaultCountry, consent: false};
const detailsSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().max(254),
  consent: z.literal(true),
});

function detailErrors(details: typeof emptyDetails) {
  const parsed = detailsSchema.safeParse(details);
  const fields = parsed.success ? [] : parsed.error.issues.map((issue) => String(issue.path[0]));
  const phoneError = bookingPhoneError(details.phone, details.phoneCountry);
  return [
    ...["name", "email"].filter((field) => fields.includes(field)),
    ...(phoneError ? [phoneError] : []),
    ...fields.filter((field) => field === "consent"),
  ];
}

export function BookingDemo({initialServiceId}: {initialServiceId?: string}) {
  const {services} = useDemo();
  const t = useTranslations("Services");
  const activeServices = services.filter((service) => service.active);
  const initialService = activeServices.find((service) => service.id === initialServiceId) ?? activeServices[0];

  if (!initialService) return <p className="demo-panel mt-7" role="status">{t("noActive")}</p>;

  return <BookingFlow initialService={initialService} key={initialService.id} services={activeServices} />;
}

function BookingFlow({initialService, services}: {initialService: DemoService; services: DemoService[]}) {
  const t = useTranslations("BookingDemo");
  const common = useTranslations("Common");
  const demo = useTranslations("Demo");
  const paymentText = useTranslations("Payments");
  const capacity = useTranslations("Capacity");
  const locale = useLocale();
  const {today, settings, appointments, addReservation} = useDemo();
  const [currentStage, setStage] = useState<Stage>("schedule");
  const [serviceId, setServiceId] = useState(initialService.id);
  const [date, setDate] = useState("");
  const [slotId, setSlotId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const submitted = useRef(false);
  const [details, setDetails] = useState(emptyDetails);
  const [validationAttempt, setValidationAttempt] = useState(0);
  const [phoneReset, setPhoneReset] = useState(0);
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [confirmation, setConfirmation] = useState<DemoReservation | null>(null);
  const [submissionError, setSubmissionError] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const shouldFocus = useRef(false);
  const detailsForm = useRef<HTMLFormElement>(null);
  const errors = validationAttempt ? detailErrors(details) : [];
  const phoneError = errors.find((error) => error === "phone" || error === "phoneRequired");
  const selectedService = services.find((item) => item.id === serviceId);
  const service = selectedService ?? initialService;
  const group = service.serviceType === "group";
  const participantCount = confirmation?.participantCount ?? (group ? quantity : 1);
  const participantLabel = capacity(confirmation?.participantTerm ?? service.participantTerm);
  const {unitPriceCents, totalPriceCents: price, pricingMode} = confirmation ?? bookingPrice(service, participantCount);
  const isFree = price === 0;
  const stage = isFree && currentStage === "payment" ? "review" : currentStage;
  const slots = availableDemoSlots(appointments, service.id);
  const availableDates = new Set(slots.map((slot) => slot.date));
  const chosenDate = date ? displayDate(date, locale) : "";
  const selectedSlot = slots.find((slot) => slot.slotId === slotId && slot.date === date);
  const chosenAppointment = confirmation ?? selectedSlot;
  const remaining = selectedSlot?.availablePlaces ?? 0;
  const slotAvailable = !!selectedService && validParticipantCount(service.serviceType, participantCount, remaining);
  const paymentAvailable = method && settings.methods[method] && slotAvailable;
  const canConfirm = slotAvailable && (isFree || paymentAvailable);
  const language = locale === "sl" ? "sl" : "en";
  const lastDate = slots.at(-1)?.date ?? addDays(today, 45);
  const completionTitle = confirmation?.status === "confirmed" ? "confirmedCompleteTitle" : "pendingCompleteTitle";
  const completionHint = confirmation?.status === "confirmed"
    ? "cardCompleteHint"
    : isFree ? "freePendingHint" : "appointmentPendingHint";

  useEffect(() => {
    if (shouldFocus.current) {
      titleRef.current?.focus();
      shouldFocus.current = false;
    }
  }, [stage]);

  useEffect(() => {
    if (validationAttempt) detailsForm.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [validationAttempt]);

  function navigate(next: Stage) {
    shouldFocus.current = true;
    setValidationAttempt(0);
    setSubmissionError(false);
    setStage(next);
  }

  function validateDetails() {
    if (!slotAvailable) return;
    if (detailErrors(details).length) {
      setValidationAttempt((attempt) => attempt + 1);
      return;
    }
    const phone = validBookingPhone(details.phone, details.phoneCountry);
    if (!phone) return;
    setDetails((current) => ({...current, phone: phone.number}));
    navigate(isFree ? "review" : "payment");
  }

  function completePreview() {
    if (!canConfirm || confirmation || submitted.current || !selectedSlot) return;
    submitted.current = true;
    const reservation = addReservation({slotId, serviceId: service.id, date, time: selectedSlot.time, participantCount}, isFree ? null : method);
    if (!reservation) {
      submitted.current = false;
      setSubmissionError(true);
      return;
    }
    setConfirmation(reservation);
    setDetails(emptyDetails);
    navigate("complete");
  }

  const priceSummary = isFree ? (
    <p className="rounded-2xl border border-[#c9a96e]/45 bg-[#fffaf3] p-4 text-sm sm:p-5">
      {group && <span className="mb-2 flex flex-wrap justify-between gap-2">{paymentText("servicePrice")} <strong>{euros(price, locale)}</strong></span>}
      <strong className="mr-2">{common("free")}</strong>{t("noPaymentRequired")}
    </p>
  ) : method && <PaymentSummary method={method} price={price} />;

  const summary = (
    <dl className="mt-4 space-y-4 text-sm">
      <div>
        <dt className="text-[#68584d]">{t("service")}</dt>
        <dd className="mt-1 break-words font-semibold">{(confirmation?.serviceName ?? service.name)[language]}</dd>
        <dd className="mt-1 flex items-center gap-2 text-[#68584d]"><Clock3 aria-hidden="true" size={15} />{demo("minutes", {count: chosenAppointment?.duration ?? service.duration})}</dd>
      </div>
      <div className="border-t border-[#493426]/12 pt-4">
        <dt className="text-[#68584d]">{t("dateTime")}</dt>
        <dd className="mt-1 flex items-start gap-2 font-semibold">
          <CalendarDays aria-hidden="true" className="mt-0.5 shrink-0" size={17} />
          <span>
            {chosenDate || t("notSelected")}
            {chosenAppointment && <span className="block tabular-nums">{appointmentRange(chosenAppointment, locale)}</span>}
          </span>
        </dd>
      </div>
      {group && <>
        <div className="flex flex-wrap justify-between gap-2 border-t border-[#493426]/12 pt-4">
          <dt className="text-[#68584d]">{participantLabel}</dt>
          <dd className="font-semibold tabular-nums">{participantCount}</dd>
        </div>
        <div className="flex flex-wrap justify-between gap-2">
          <dt className="text-[#68584d]">{capacity(pricingMode)}</dt>
          <dd className="font-semibold">{euros(unitPriceCents, locale)}</dd>
        </div>
      </>}
    </dl>
  );

  return (
    <div className="mt-7 grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,0.38fr)]">
      <article className="min-w-0 rounded-[1.75rem] border border-[#493426]/10 bg-white p-3.5 shadow-[0_15px_48px_rgba(73,52,38,0.07)] min-[375px]:p-5 sm:p-8">
        {stage !== "complete" && (
          <ol aria-label={t("progress")} className={`mb-7 grid grid-cols-2 gap-2 text-sm sm:gap-4 ${isFree ? "min-[390px]:grid-cols-3" : "min-[390px]:grid-cols-4"}`}>
            {(isFree ? freeStages : stages).map((step, index) => {
              const isCurrent = stage === step;
              return (
                <li aria-current={isCurrent ? "step" : undefined} className={`border-t-2 pt-2 ${isCurrent ? "border-[#9d6047] font-semibold" : "border-[#e8d8c7] text-[#68584d]"}`} key={step}>
                  <span className="mr-1.5 tabular-nums">{index + 1}.</span>{t(step)}
                </li>
              );
            })}
          </ol>
        )}
        {stage === "complete" && <span className="mb-5 inline-grid size-14 place-items-center rounded-full bg-[#f3e5d2] text-[#493426]"><Check aria-hidden="true" size={27} /></span>}
        <h2 className="scroll-mt-24 font-serif text-3xl leading-tight sm:text-4xl" ref={titleRef} tabIndex={-1}>{t(stage === "complete" ? completionTitle : `${stage}Title`)}</h2>
        <p className="mb-6 mt-3 max-w-xl leading-7 text-[#68584d]">{t(stage === "complete" ? completionHint : `${stage}Hint`)}</p>
        {stage !== "schedule" && stage !== "complete" && (!slotAvailable || submissionError) && (
          <div className="mb-5 rounded-xl bg-[#f8e6df] px-4 py-3 text-sm text-[#842f22]">
            <p role="alert">{t("slotNoLongerAvailable")}</p>
            <button className={`${buttonStyles("secondary")} mt-2`} onClick={() => navigate("schedule")} type="button">{t("chooseAnotherAppointment")}</button>
          </div>
        )}

        {stage === "schedule" && (
          <div className="space-y-6">
            <label className="block">
              <span className="field-label">{t("service")}</span>
              <SelectField onChange={(event) => {
                const nextService = services.find((item) => item.id === event.target.value);
                if (!nextService) return;
                setServiceId(nextService.id);
                if (nextService.priceCents === 0) setMethod(null);
                setDate("");
                setSlotId("");
                setQuantity(1);
              }} value={selectedService?.id ?? ""}>
                {!selectedService && <option disabled value="">{t("selectService")}</option>}
                {services.map((item) => (
                  <option key={item.id} value={item.id}>{item.name[language]} · {demo("minutes", {count: item.duration})}</option>
                ))}
              </SelectField>
            </label>
            <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1.3fr)_minmax(10rem,0.7fr)]">
              <DemoCalendar
                availableDates={availableDates}
                date={date}
                firstDate={today}
                lastDate={lastDate}
                onSelect={(nextDate) => {setDate(nextDate); setSlotId("");}}
                today={today}
              />
              <fieldset className="min-w-0 rounded-2xl bg-[#fff8ee] p-4">
                <legend className="float-left mb-1 w-full text-sm font-semibold">{t("times")}</legend>
                <div className="clear-both">
                  {date ? (
                    <>
                      <p className="mb-3 text-sm text-[#68584d]">{chosenDate}</p>
                      <div className={group ? "grid gap-2" : "grid grid-cols-2 gap-2 md:grid-cols-1"}>
                        {slots.filter((slot) => slot.date === date).map((slot) => (
                          <label className="cursor-pointer" key={slot.slotId}>
                            <input checked={slotId === slot.slotId} className="peer sr-only" name="demo-time" onChange={() => {
                              setSlotId(slot.slotId);
                              setQuantity((previous) => Math.min(previous, slot.availablePlaces));
                            }} type="radio" value={slot.slotId} />
                            <span className="block rounded-xl border border-[#493426]/20 bg-white px-2 py-2.5 text-center text-sm font-semibold hover:bg-[#f3e5d2] peer-checked:bg-[#493426] peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2">
                              {group ? appointmentRange(slot, locale) : appointmentTimeLabel(slot)}
                              {group && <span className="mt-1 block text-xs font-normal">{capacity("remaining", {count: slot.availablePlaces})}</span>}
                            </span>
                          </label>
                        ))}
                      </div>
                    </>
                  ) : <p className="text-sm leading-6 text-[#68584d]">{t("pickDate")}</p>}
                </div>
              </fieldset>
            </div>
            {!slots.length && <p role="status" className="text-sm text-[#68584d]">{t("noAvailableAppointments")}</p>}
            <button className={buttonStyles()} disabled={!slotAvailable} onClick={() => navigate("details")} type="button">{t("continue")}</button>
          </div>
        )}

        {stage === "details" && (
          <form className="space-y-5" noValidate ref={detailsForm} onSubmit={(event) => {
            event.preventDefault();
            validateDetails();
          }}>
            <button className={buttonStyles("secondary")} onClick={() => {
              setDetails({...emptyDetails, name: t("sampleName"), email: "anna@example.com", phone: bookingExamplePhone});
              setPhoneReset((current) => current + 1);
              setValidationAttempt(0);
            }} type="button">{t("sample")}</button>
            {errors.length > 0 && (
              <div className="rounded-xl bg-[#f8e6df] p-4 text-sm leading-6 text-[#842f22]" role="alert">
                <p className="font-semibold">{t("validation")}</p>
                <ul className="list-disc pl-5">
                  {errors.map((error) => <li key={error}>{t(`error_${error}`)}</li>)}
                </ul>
              </div>
            )}
            <div className="grid min-w-0 gap-4 sm:grid-cols-2">
              {(["name", "email"] as const).map((field) => (
                <label className={field === "name" ? "block min-w-0 sm:col-span-2" : "block min-w-0"} key={field}>
                  <span className="field-label">{t(field)}</span>
                  <input aria-describedby={errors.includes(field) ? `booking-${field}-error` : undefined} aria-invalid={errors.includes(field)} autoComplete="off" className="field-input min-w-0" maxLength={field === "name" ? 100 : 254} onChange={(event) => setDetails((current) => ({...current, [field]: event.target.value}))} required spellCheck={false} type={field === "email" ? "email" : "text"} value={details[field]} />
                  {errors.includes(field) && <span className="field-error block" id={`booking-${field}-error`}>{t(`error_${field}`)}</span>}
                </label>
              ))}
              <BookingPhoneInput
                country={details.phoneCountry}
                error={phoneError ? t(`error_${phoneError}`) : undefined}
                id="booking-phone"
                key={phoneReset}
                onChange={(phone) => setDetails((current) => ({...current, phone}))}
                onCountryChange={(phoneCountry) => setDetails((current) => ({...current, phoneCountry}))}
                value={details.phone}
              />
            </div>
            {group && selectedSlot && (
              <fieldset className="min-w-0 rounded-2xl border border-[#c9a96e]/45 bg-[#fffaf3] px-4 pb-4 pt-2">
                <legend className="px-1 text-sm font-semibold">{participantLabel}</legend>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-1 rounded-full border border-[#493426]/20 bg-white p-1">
                    <button aria-label={capacity("decrease")} className="grid size-11 place-items-center rounded-full bg-[#f3e5d2] hover:bg-[#eddbc2] disabled:opacity-40" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))} type="button"><Minus aria-hidden="true" size={18} /></button>
                    <output aria-label={participantLabel} className="min-w-12 text-center font-semibold tabular-nums">{quantity}</output>
                    <button aria-label={capacity("increase")} className="grid size-11 place-items-center rounded-full bg-[#493426] text-white hover:bg-[#79523b] disabled:opacity-40" disabled={quantity >= remaining} onClick={() => setQuantity((value) => Math.min(remaining, value + 1))} type="button"><Plus aria-hidden="true" size={18} /></button>
                  </div>
                  <p className="text-sm text-[#68584d]">{capacity("remaining", {count: remaining})}</p>
                </div>
                {service.participantTerm === "children" && <p className="mt-2 text-sm text-[#68584d]">{capacity("parentHint")}</p>}
              </fieldset>
            )}
            <label className="flex items-start gap-3 text-sm leading-6">
              <input aria-describedby={errors.includes("consent") ? "booking-consent-error" : undefined} aria-invalid={errors.includes("consent")} checked={details.consent} className="mt-1 size-4 shrink-0 accent-[#493426] aria-invalid:ring-2 aria-invalid:ring-[#9c3d2c]" onChange={(event) => setDetails((current) => ({...current, consent: event.target.checked}))} required type="checkbox" />
              {t("consent")}
            </label>
            {errors.includes("consent") && <p className="field-error" id="booking-consent-error">{t("error_consent")}</p>}
            <div className="flex flex-wrap gap-3">
              <button className={buttonStyles("secondary")} onClick={() => navigate("schedule")} type="button">{t("back")}</button>
              <button className={buttonStyles()} disabled={!slotAvailable} type="submit">{t("continue")}</button>
            </div>
          </form>
        )}

        {stage === "payment" && (
          <div className="space-y-5">
            <PaymentOptions method={paymentAvailable ? method : null} onMethod={setMethod} price={price} settings={settings} />
            <div className="flex flex-wrap gap-3">
              <button className={buttonStyles("secondary")} onClick={() => navigate("details")} type="button">{t("back")}</button>
              <button className={buttonStyles()} disabled={!paymentAvailable} onClick={() => navigate("review")} type="button">{t("continue")}</button>
            </div>
          </div>
        )}

        {stage === "review" && (
          <>
            <div className="rounded-2xl bg-[#fff8ee] px-5 pb-5 pt-1">{summary}</div>
            <dl className="my-5 grid gap-4 break-words text-sm sm:grid-cols-2">
              {(["name", "email", "phone"] as const).map((field) => <div key={field}><dt className="text-[#68584d]">{t(field)}</dt><dd className="mt-1 font-semibold">{field === "phone" ? validBookingPhone(details.phone, details.phoneCountry)?.formatInternational() ?? details.phone : details[field]}</dd></div>)}
            </dl>
            {priceSummary}
            {!isFree && (
              <details className="mt-5 rounded-xl border border-[#493426]/14 px-4 py-3 text-sm">
                <summary className="cursor-pointer font-semibold">{paymentText("policy")}</summary>
                <p className="mt-2 whitespace-pre-wrap break-words leading-6">{settings.policy[language] || paymentText("examplePolicy")}</p>
              </details>
            )}
            <div className="mt-5 flex flex-wrap gap-3">
              <button className={buttonStyles("secondary")} onClick={() => navigate(isFree ? "details" : "payment")} type="button">{t("back")}</button>
              <button className={buttonStyles()} disabled={!canConfirm} onClick={completePreview} type="button">{t("demoConfirm")}</button>
            </div>
          </>
        )}

        {stage === "complete" && (
          <>
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#fff8ee] p-5 pt-1">
                {summary}
                <p className="mt-4 text-sm">{paymentText("bookingReference")} <strong>{confirmation?.reference}</strong></p>
                {confirmation && (
                  <p className="mt-3 text-sm">
                    {t("reservationStatus")} <span className={`inline-block rounded-full px-3 py-1 font-semibold ${confirmation.status === "confirmed" ? "bg-[#e6ebdf] text-[#395136]" : "bg-[#f7ebd8] text-[#6d491f]"}`}>{t(confirmation.status)}</span>
                  </p>
                )}
              </div>
              {priceSummary}
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <button className={buttonStyles()} onClick={() => {
                submitted.current = false;
                setDate(""); setSlotId(""); setQuantity(1); setMethod(null); setConfirmation(null); navigate("schedule");
              }} type="button">{t("restart")}</button>
              <Link className={buttonStyles("secondary")} href="/">{t("home")}</Link>
            </div>
          </>
        )}
      </article>
      {(stage === "schedule" || stage === "details" || stage === "payment") && (
        <aside className="rounded-[1.75rem] border border-[#493426]/12 bg-[#fffaf3] p-6 lg:sticky lg:top-24">
          <h2 className="font-serif text-2xl">{t("summary")}</h2>
          {summary}
          <div aria-live="polite" className="mt-4 flex flex-wrap justify-between gap-2 border-t border-[#493426]/12 pt-4 text-sm">
            <span>{paymentText("servicePrice")}</span><strong>{isFree ? common("free") : euros(price, locale)}</strong>
          </div>
        </aside>
      )}
    </div>
  );
}
