"use client";

import {useRouter} from "next/navigation";
import {checkBookingSelection} from "@/lib/appointments/actions";
import {ArrowRight, CalendarDays, Check, Clock3, Minus, Plus} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";
import {useEffect, useRef, useState} from "react";
import {submitGuestBooking} from "@/lib/reservations/actions";
import type {PublicBookingSettings} from "@/lib/reservations/settings";
import {bookingDetailsSchema, type BookingRequest} from "@/lib/validation/booking";

import {BookingPhoneInput} from "@/components/booking/booking-phone-input";
import {BookingServiceCards} from "@/components/booking/booking-service-cards";
import {PaymentOptions, PaymentSummary} from "@/components/booking/payment-preview";
import {DemoCalendar} from "@/components/demo/calendar";
import {useDemo} from "@/components/demo/demo-provider";
import {buttonStyles} from "@/components/ui/button-styles";
import {LotusMark} from "@/components/ui/lotus-mark";
import {Link} from "@/i18n/navigation";
import {bookingPrice, validParticipantCount} from "@/lib/demo/capacity";
import {addDays, appointmentStart, appointmentRange, appointmentTimeLabel, availableDemoSlots, displayDate, type DemoReservation} from "@/lib/demo/data";
import {euros, type PaymentMethod} from "@/lib/demo/payments";
import type {DemoService} from "@/lib/demo/services";
import {bookingDefaultCountry, bookingExamplePhone, bookingPhoneError, validBookingPhone} from "@/lib/validation/booking-phone";

const stages = ["schedule", "details", "payment", "review"] as const;
const freeStages = stages.filter((stage) => stage !== "payment");
type Stage = (typeof stages)[number] | "complete";
const emptyDetails = {name: "", email: "", phone: "", phoneCountry: bookingDefaultCountry, consent: false};
type Receipt = Omit<DemoReservation, "history">;
type Review = {request: BookingRequest; service: DemoService; date: string; time: string; duration: number; settings: PublicBookingSettings};
type BookingError = NonNullable<Awaited<ReturnType<typeof submitGuestBooking>>["error"]>;

function detailErrors(details: typeof emptyDetails) {
  const parsed = bookingDetailsSchema.safeParse(details);
  const fields = parsed.success ? [] : parsed.error.issues.map((issue) => String(issue.path[0]));
  const phoneError = bookingPhoneError(details.phone, details.phoneCountry);
  return [
    ...["name", "email"].filter((field) => fields.includes(field)),
    ...(phoneError ? [phoneError] : []),
    ...fields.filter((field) => field === "consent"),
  ];
}

export function BookingDemo({initialServiceId, bookingSettings}: {initialServiceId?: string; bookingSettings?: PublicBookingSettings}) {
  const {services, appointments, catalogUnavailable} = useDemo();
  const t = useTranslations("Services");
  const activeServices = services.filter((service) => service.active);
  const bookableIds = new Set(appointments.filter((slot) => slot.bookable).map((slot) => slot.serviceId));
  const bookableServices = activeServices.filter((service) => bookableIds.has(service.id));
  const initialService = activeServices.find((service) => service.id === initialServiceId) ?? bookableServices[0] ?? activeServices[0];

  if (catalogUnavailable) return <p className="demo-panel mt-7" role="alert">{t("unavailable")}</p>;
  if (!initialService) return <p className="demo-panel mt-7" role="status">{t("noActive")}</p>;

  // Selling the final place must not remount the flow and discard the confirmation.
  return <BookingFlow bookingSettings={bookingSettings} initialService={initialService} key={initialServiceId} services={activeServices} bookableServices={bookableServices} />;
}

function BookingFlow({initialService, services, bookableServices, bookingSettings}: {
  bookingSettings?: PublicBookingSettings;
  initialService: DemoService; services: DemoService[]; bookableServices: DemoService[];
}) {
  const t = useTranslations("BookingDemo");
  const common = useTranslations("Common");
  const demo = useTranslations("Demo");
  const paymentText = useTranslations("Payments");
  const capacity = useTranslations("Capacity");
  const serviceText = useTranslations("Services");
  const locale = useLocale();
  const booking = useTranslations("PublicBooking");
  const {today, settings: demoSettings, appointments, addReservation, persistentAppointments} = useDemo();
  const router = useRouter();
  const checking = useRef(false);
  const [busy, setBusy] = useState(false);
  const [readFailed, setReadFailed] = useState(false);
  const [currentStage, setStage] = useState<Stage>("schedule");
  const [serviceId, setServiceId] = useState(initialService.id);
  const [date, setDate] = useState("");
  const [slotId, setSlotId] = useState("");
  const [pickedInterval, setPickedInterval] = useState<{time: string; duration: number}>();
  const [quantity, setQuantity] = useState(1);
  const submitted = useRef(false);
  const [enteredDetails, setDetails] = useState(emptyDetails);
  const [consentVersion, setConsentVersion] = useState<number>();
  const [validationAttempt, setValidationAttempt] = useState(0);
  const [phoneReset, setPhoneReset] = useState(0);
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const intent = useRef<{body: string; key: string} | null>(null);
  const [bookingError, setBookingError] = useState<BookingError | null>(null);
  const [diagnosticId, setDiagnosticId] = useState<string>();
  const [paymentStatus, setPaymentStatus] = useState<"paid" | "unpaid" | "none">();
  const settings = review?.settings ?? bookingSettings ?? demoSettings;
  const currentConsent = !bookingSettings || consentVersion === (review?.settings.version ?? bookingSettings.version);
  const details = {...enteredDetails, consent: enteredDetails.consent && currentConsent};
  const [confirmation, setConfirmation] = useState<Receipt | null>(null);
  const [submissionError, setSubmissionError] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const shouldFocus = useRef(false);
  const detailsForm = useRef<HTMLFormElement>(null);
  const errors = validationAttempt ? detailErrors(details) : [];
  const phoneError = errors.find((error) => error === "phone" || error === "phoneRequired");
  const selectedService = services.find((item) => item.id === serviceId);
  const service = review?.service ?? selectedService ?? initialService;
  const group = service.serviceType === "group";
  const participantCount = confirmation?.participantCount ?? (group ? quantity : 1);
  const participantLabel = capacity(confirmation?.participantTerm ?? service.participantTerm);
  const {unitPriceCents, totalPriceCents: price, pricingMode} = confirmation ?? bookingPrice(service, participantCount);
  const isFree = price === 0;
  const stage = isFree && currentStage === "payment" ? "review" : currentStage;
  const slots = availableDemoSlots(appointments, service.id);
  const availableDates = new Set(slots.map((slot) => slot.date));
  const chosenDate = date ? displayDate(date, locale) : "";
  const selectedSlot = slots.find((slot) => slot.slotId === slotId && slot.date === date &&
    (!persistentAppointments || (slot.time === pickedInterval?.time && slot.duration === pickedInterval.duration)));
  const chosenAppointment = confirmation ?? review ?? selectedSlot;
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

  function fieldError(field: string) {
    if (bookingSettings && field === "email") return booking("emailError");
    if (bookingSettings && field === "consent") return booking("consentError");
    return t(`error_${field}`);
  }

  function navigate(next: Stage) {
    shouldFocus.current = true;
    setValidationAttempt(0);
    setSubmissionError(false);
    setBookingError(null);
    if (next !== "review") setReview(null);
    setStage(next);
  }

  function freezeReview() {
    if (!bookingSettings || !selectedSlot) return;
    const start = appointmentStart(selectedSlot);
    const phone = validBookingPhone(details.phone, details.phoneCountry);
    if (!phone || !details.consent) return;
    const payload = {
      slot_id: slotId, slug: service.id, starts_at: new Date(start).toISOString(),
      ends_at: new Date(start + selectedSlot.duration * 60000).toISOString(),
      count: participantCount, unit_cents: unitPriceCents, total_cents: price, pricing_mode: pricingMode,
      participant_term: service.participantTerm, method: isFree ? null : method, policy_version: bookingSettings.version,
      locale: language, name: details.name.trim(), email: details.email.trim(), phone: phone.number,
      phoneCountry: details.phoneCountry, consent: true,
    } as const;
    const body = JSON.stringify(payload);
    if (intent.current?.body !== body) intent.current = {body, key: crypto.randomUUID()};
    setReview({request: {...payload, key: intent.current.key}, service, date, time: selectedSlot.time,
      duration: selectedSlot.duration, settings: bookingSettings});
  }

  async function confirmBooking() {
    if (!review || checking.current || submitted.current) return;
    checking.current = true;
    setBusy(true);
    setBookingError(null);
    setDiagnosticId(undefined);
    try {
      const result = await submitGuestBooking(review.request);
      if (result.error) {
        if (result.error === "changed" || result.error === "invalid") {
          navigate("schedule");
          setSlotId("");
          setDetails(current => ({...current, consent: false}));
          router.refresh();
        }
        setBookingError(result.error);
        if (result.error === "retry") setDiagnosticId(result.correlationId);
        return;
      }
      const q = review.request;
      submitted.current = true;
      setConfirmation({reference: result.reference, status: result.status, slotId: q.slot_id, serviceId: q.slug,
        serviceName: review.service.name, date: review.date, time: review.time, duration: review.duration,
        participantCount: q.count, participantTerm: q.participant_term, pricingMode: q.pricing_mode,
        unitPriceCents: q.unit_cents, totalPriceCents: q.total_cents});
      setPaymentStatus(result.paymentStatus);
      intent.current = null;
      setDetails(emptyDetails);
      navigate("complete");
      router.refresh();
    } catch {
      setBookingError("retry");
    } finally {
      checking.current = false;
      setBusy(false);
    }
  }

  async function advance(next: Stage) {
    if (!selectedSlot || !slotAvailable || checking.current) return;
    if (!persistentAppointments) {
      if (next === "complete") completePreview();
      else navigate(next);
      return;
    }
    checking.current = true;
    setBusy(true);
    setReadFailed(false);
    try {
      const result = await checkBookingSelection({id: slotId, slug: service.id, date, time: selectedSlot.time,
        duration: selectedSlot.duration, count: participantCount, priceCents: service.priceCents,
        pricingMode: service.pricingMode, serviceType: service.serviceType, participantTerm: service.participantTerm});
      if (result === "unavailable") setReadFailed(true);
      else if (result === "changed") {
        navigate("schedule");
        setSlotId("");
        setSubmissionError(true);
        router.refresh();
      } else if (next === "complete") completePreview();
      else {
        if (next === "review") freezeReview();
        navigate(next);
      }
    } catch {
      setReadFailed(true);
    } finally {
      checking.current = false;
      setBusy(false);
    }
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
    void advance(isFree ? "review" : "payment");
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

  if (stage === "schedule" && !bookableServices.length) {
    return <p className="demo-panel mt-7" role="status">{bookingError ? booking(bookingError) : submissionError ? t("slotNoLongerAvailable") : persistentAppointments ? t("noAvailableAppointments") : serviceText("noActive")}</p>;
  }

  const times = slots.filter((slot) => slot.date === date);
  const priceSummary = isFree ? (
    <p className="rounded-2xl border border-[#c9a96e]/45 bg-[#fffaf3] p-4 text-sm sm:p-5">
      {(group || bookingSettings) && <span className="mb-2 flex flex-wrap justify-between gap-2">{paymentText("servicePrice")} <strong>{euros(price, locale)}</strong></span>}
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
            {stage === "schedule" && chosenDate && !chosenAppointment && <span className="mt-1 block font-normal text-[#68584d]">{t("pickTime")}</span>}
            {chosenAppointment && <span className="block tabular-nums">{appointmentRange(chosenAppointment, locale)}</span>}
          </span>
        </dd>
      </div>
      {(group || (bookingSettings && confirmation)) && <>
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
        <fieldset className="min-w-0" disabled={busy} aria-busy={busy}>
        {stage !== "complete" && (
          <ol aria-label={bookingSettings ? booking("progress") : t("progress")} className={`mb-7 grid grid-cols-2 gap-2 text-sm sm:gap-4 ${isFree ? "min-[390px]:grid-cols-3" : "min-[390px]:grid-cols-4"}`}>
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
        <h2 className="scroll-mt-24 font-serif text-3xl leading-tight sm:text-4xl" ref={titleRef} tabIndex={-1}>{bookingSettings && stage === "details" ? booking("detailsTitle") : t(stage === "complete" ? completionTitle : `${stage}Title`)}</h2>
        <p className="mb-6 mt-3 max-w-xl leading-7 text-[#68584d]">{bookingSettings && stage !== "schedule" ? booking(stage === "complete" ? "receiptHint" : `${stage}Hint`) : t(stage === "complete" ? completionHint : `${stage}Hint`)}</p>
        {busy && <p role="status">{t("checkingAvailability")}</p>}
        {bookingError && <p className="mb-4 field-error" role="alert">
          {booking(bookingError)} {bookingError === "retry" && diagnosticId && booking("diagnosticId", {id: diagnosticId})}
        </p>}
        {readFailed && <p className="mb-4 field-error" role="alert">{t("scheduleUnavailable")}</p>}
        {stage === "schedule" && submissionError && <p className="mb-4 field-error" role="alert">{t("slotNoLongerAvailable")}</p>}
        {stage !== "schedule" && stage !== "complete" && !review && (!slotAvailable || submissionError) && (
          <div className="mb-5 rounded-xl bg-[#f8e6df] px-4 py-3 text-sm text-[#842f22]">
            <p role="alert">{t("slotNoLongerAvailable")}</p>
            <button className={`${buttonStyles("secondary")} mt-2`} onClick={() => navigate("schedule")} type="button">{t("chooseAnotherAppointment")}</button>
          </div>
        )}

        {stage === "schedule" && (
          <div className="space-y-6">
            <BookingServiceCards services={bookableServices} selectedId={serviceId} onSelect={(nextService) => {
              setServiceId(nextService.id);
              if (nextService.priceCents === 0) setMethod(null);
              setDate("");
              setSlotId("");
              setQuantity(1);
            }} />
            {slots.length ? (
              <div className="grid items-start gap-4 border-t border-[#e8d8c7] pt-6 md:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
                <DemoCalendar
                  key={service.id}
                  availableDates={availableDates}
                  date={date}
                  firstDate={today}
                  lastDate={lastDate}
                  onSelect={(nextDate) => {setDate(nextDate); setSlotId("");}}
                  today={today}
                />
                <fieldset className="min-w-0 rounded-[1.25rem] border border-[#e9dac7] bg-[#fffcf7] p-4">
                  <legend className="float-left flex w-full items-center gap-2 font-serif text-xl leading-tight">
                    <Clock3 aria-hidden="true" className="shrink-0 text-[#9d6047]" size={19} strokeWidth={1.6} />
                    {t("times")}
                  </legend>
                  <div className="clear-both pt-3">
                    {!date ? (
                      <p className="flex items-start gap-2.5 rounded-2xl bg-[#f7ecdc] p-3 text-sm leading-6 text-[#68584d]">
                        <CalendarDays aria-hidden="true" className="mt-0.5 shrink-0 text-[#895237]" size={19} strokeWidth={1.6} />
                        {t("pickDate")}
                      </p>
                    ) : (
                      <>
                        <p aria-live="polite" className="mb-3 text-sm text-[#68584d]">{chosenDate}</p>
                        {!times.length && <p className="text-sm text-[#68584d]" role="status">{t("chooseDifferentDate")}</p>}
                        <div className={`grid gap-2 ${group
                          ? "grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))]"
                          : "grid-cols-[repeat(auto-fit,minmax(min(100%,7.25rem),1fr))]"}`}>
                          {times.map((slot) => (
                            <label className="relative min-w-0 cursor-pointer" key={slot.slotId}>
                              <input checked={selectedSlot?.slotId === slot.slotId} className="peer sr-only" name="demo-time" onChange={() => {
                                setSubmissionError(false);
                                setReadFailed(false);
                                setPickedInterval({time: slot.time, duration: slot.duration});
                                setSlotId(slot.slotId);
                                setQuantity((previous) => Math.min(previous, slot.availablePlaces));
                              }} type="radio" value={slot.slotId} />
                              <span className={`flex h-full min-h-12 flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center text-sm font-semibold tabular-nums transition-colors duration-200 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#493426] ${selectedSlot?.slotId === slot.slotId
                                ? "border-[#593a29] bg-[#593a29] text-white"
                                : "border-[#ddc6a9] bg-white hover:border-[#ad7558] hover:bg-[#f8ecdc]"}`}>
                                {group ? appointmentRange(slot, locale) : appointmentTimeLabel(slot)}
                                {group && <span className="mt-1 text-xs font-normal">{capacity("remaining", {count: slot.availablePlaces})}</span>}
                              </span>
                            </label>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </fieldset>
              </div>
            ) : (
              <p className="break-words rounded-2xl bg-[#f7ecdc] p-4 text-sm text-[#68584d]" role="status">
                <strong>{service.name[language]}</strong> · {t("noAvailableAppointments")}
              </p>
            )}
            <button className="group inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-[#75452f] px-5 py-3 font-semibold text-white transition-colors duration-200 enabled:hover:bg-[#593a29] disabled:cursor-not-allowed disabled:bg-[#e8ddcf] disabled:text-[#68584d]" disabled={!slotAvailable} onClick={() => advance("details")} type="button">
              {t("continueToDetails")}<ArrowRight aria-hidden="true" className="transition-transform motion-safe:group-enabled:group-hover:translate-x-1" size={18} />
            </button>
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
                  {errors.map((error) => <li key={error}>{fieldError(error)}</li>)}
                </ul>
              </div>
            )}
            <div className="grid min-w-0 gap-4 sm:grid-cols-2">
              {(["name", "email"] as const).map((field) => (
                <label className={field === "name" ? "block min-w-0 sm:col-span-2" : "block min-w-0"} key={field}>
                  <span className="field-label">{t(field)}</span>
                  <input aria-describedby={errors.includes(field) ? `booking-${field}-error` : undefined} aria-invalid={errors.includes(field)} autoComplete="off" className="field-input min-w-0" maxLength={field === "name" ? 100 : 254} onChange={(event) => setDetails((current) => ({...current, [field]: event.target.value}))} required spellCheck={false} type={field === "email" ? "email" : "text"} value={details[field]} />
                  {errors.includes(field) && <span className="field-error block" id={`booking-${field}-error`}>{fieldError(field)}</span>}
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
            {bookingSettings && settings.policy[language] && <p className="whitespace-pre-wrap text-sm">{settings.policy[language]}</p>}
            <label className="flex items-start gap-3 text-sm leading-6">
              <input aria-describedby={errors.includes("consent") ? "booking-consent-error" : undefined} aria-invalid={errors.includes("consent")} checked={details.consent} className="mt-1 size-4 shrink-0 accent-[#493426] aria-invalid:ring-2 aria-invalid:ring-[#9c3d2c]" onChange={(event) => {
                const checked = event.target.checked;
                setConsentVersion(checked ? bookingSettings?.version : undefined);
                setDetails(current => ({...current, consent: checked}));
              }} required type="checkbox" />
              {bookingSettings ? booking("consent") : t("consent")}
            </label>
            {errors.includes("consent") && <p className="field-error" id="booking-consent-error">{fieldError("consent")}</p>}
            <div className="flex flex-wrap gap-3">
              <button className={buttonStyles("secondary")} onClick={() => navigate("schedule")} type="button">{t("back")}</button>
              <button className={buttonStyles()} disabled={!slotAvailable} type="submit">{t("continue")}</button>
            </div>
          </form>
        )}

        {stage === "payment" && (
          <div className="space-y-5">
            <PaymentOptions persistent={!!bookingSettings} method={paymentAvailable ? method : null} onMethod={setMethod} price={price} settings={settings} />
            {!currentConsent && <p role="alert">{booking("reviewPolicyAgain")}</p>}
            <div className="flex flex-wrap gap-3">
              <button className={buttonStyles("secondary")} onClick={() => navigate("details")} type="button">{t("back")}</button>
              <button className={buttonStyles()} disabled={!paymentAvailable || !currentConsent || busy} onClick={() => advance("review")} type="button">{t("continue")}</button>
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
            {(bookingSettings ? !!settings.policy[language] : !isFree) && (
              <details className="mt-5 rounded-xl border border-[#493426]/14 px-4 py-3 text-sm">
                <summary className="cursor-pointer font-semibold">{paymentText("policy")}</summary>
                <p className="mt-2 whitespace-pre-wrap break-words leading-6">{settings.policy[language] || paymentText("examplePolicy")}</p>
              </details>
            )}
            <div className="mt-5 flex flex-wrap gap-3">
              <button className={buttonStyles("secondary")} disabled={bookingError === "retry"} onClick={() => navigate(isFree ? "details" : "payment")} type="button">{t("back")}</button>
              <button className={buttonStyles()} disabled={bookingSettings ? !review : !canConfirm} onClick={() => bookingSettings ? confirmBooking() : advance("complete")} type="button">{bookingSettings ? booking("confirm") : t("demoConfirm")}</button>
            </div>
          </>
        )}

        {stage === "complete" && (
          <>
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#fff8ee] p-5 pt-1">
                {summary}
                {paymentStatus && <p className="mt-4 text-sm">{booking(paymentStatus)}</p>}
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
                setDate(""); setSlotId(""); setQuantity(1); setMethod(null); setConfirmation(null); setPaymentStatus(undefined); navigate("schedule");
              }} type="button">{t("restart")}</button>
              <Link className={buttonStyles("secondary")} href="/">{t("home")}</Link>
            </div>
          </>
        )}
        </fieldset>
      </article>
      {(stage === "schedule" || stage === "details" || stage === "payment") && (
        <aside className={stage === "schedule"
          ? "min-w-0 rounded-[1.75rem] border border-[#ddc6a9] bg-[#f7ecdc] p-5 shadow-[0_8px_24px_rgb(73_52_38/0.04)] lg:sticky lg:top-24 xl:p-6"
          : "rounded-[1.75rem] border border-[#493426]/12 bg-[#fffaf3] p-6 lg:sticky lg:top-24"}>
          <h2 className={`font-serif text-2xl ${stage === "schedule" ? "flex items-center justify-between gap-2 border-b border-[#c9a96e]/45 pb-3 leading-tight" : ""}`}>
            {t("summary")}
            {stage === "schedule" && <LotusMark className="size-10 shrink-0 text-[#9d6047]" />}
          </h2>
          {summary}
          <div aria-live="polite" className={`mt-4 flex flex-wrap justify-between gap-2 border-t border-[#493426]/12 pt-4 text-sm ${stage === "schedule" ? "items-center font-medium" : ""}`}>
            <span>{paymentText("servicePrice")}</span><strong className={stage === "schedule" ? "font-serif text-2xl font-normal tabular-nums text-[#79452e]" : undefined}>{isFree ? common("free") : euros(price, locale)}</strong>
          </div>
        </aside>
      )}
    </div>
  );
}
