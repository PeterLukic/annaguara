"use client";

import {useAdminGuard} from "./use-admin-guard";
import {Pencil, Plus, Trash2} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";
import {useRef, useState, type FormEvent} from "react";

import {AppointmentSummary} from "@/components/admin/appointment-display";
import {ReservationButtons, ReservationStatusBadge, useReservationActions} from "@/components/admin/reservation-actions";
import {useDemo} from "@/components/demo/demo-provider";
import {buttonStyles} from "@/components/ui/button-styles";
import {SelectField} from "@/components/ui/select-field";
import {maxCapacity, parseCapacity} from "@/lib/demo/capacity";
import {addDays, appointmentRange, appointmentStart, appointmentStatuses, businessTimezoneAbbreviation, displayDate, type Appointment, type AppointmentStatus, type DemoSlot} from "@/lib/demo/data";

type Filter = "all" | AppointmentStatus;
type SlotDraft = Omit<DemoSlot, "capacity"> & {capacity: string};

export function DemoAvailability({initialDate}: {initialDate?: string}) {
  const verifyStaff = useAdminGuard();
  const {today, services, appointments, reservations, saveSlot, removeSlot} = useDemo();
  const t = useTranslations("AdminDemo");
  const demo = useTranslations("Demo");
  const catalog = useTranslations("ServiceManagement");
  const capacity = useTranslations("Capacity");
  const locale = useLocale();
  const language = locale === "sl" ? "sl" : "en";
  const activeServices = services.filter((service) => service.active);
  const [dateFilter, setDateFilter] = useState(initialDate ?? "");
  const emptyDraft = (): SlotDraft => ({
    id: "", date: dateFilter || addDays(today, 1), time: "09:00",
    serviceId: activeServices[0]?.id ?? "", capacity: String(activeServices[0]?.defaultCapacity ?? 1),
  });
  const [draft, setDraft] = useState(emptyDraft);
  const draftTimezone = businessTimezoneAbbreviation(appointmentStart(draft)) ?? demo("timezone");
  const [filter, setFilter] = useState<Filter>("all");
  const serviceOptions = services.filter((service) => service.active || (draft.id && service.id === draft.serviceId));
  const serviceId = serviceOptions.some((service) => service.id === draft.serviceId) ? draft.serviceId : activeServices[0]?.id ?? "";
  const group = serviceOptions.find((item) => item.id === serviceId)?.serviceType === "group";
  const locked = !!appointments.find((item) => item.slotId === draft.id)?.occupiedPlaces;
  const [feedback, setFeedback] = useState<{message: string; error?: boolean; capacityError?: boolean; existing?: Appointment}>();
  const capacityInput = useRef<HTMLInputElement>(null);
  const [askDelete, setAskDelete] = useState<string>();
  const editor = useRef<HTMLHeadingElement>(null);
  const actions = useReservationActions();
  const dated = appointments.filter((item) => !dateFilter || item.date === dateFilter);
  const visible = dated.filter((item) => filter === "all" || item.status === filter);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!await verifyStaff()) return;
    const result = saveSlot({...draft, serviceId, capacity: parseCapacity(draft.capacity)});
    if (!result.ok) {
      if (result.reason === "conflict") {
        const {appointment, kind} = result.conflict;
        const values = {
          date: displayDate(appointment.date, locale), time: appointment.time,
          range: appointmentRange(appointment, locale), service: appointment.serviceName[language],
          status: t(`appointment_${appointment.status}`),
        };
        const identicalAvailable = kind === "duplicate" && appointment.status === "available";
        setFeedback({
          message: t(identicalAvailable ? "duplicateAvailable" : kind === "duplicate" ? "duplicateOccupied" : "overlapConflict", values),
          error: !identicalAvailable,
          existing: identicalAvailable ? appointment : undefined,
        });
      } else if (result.reason === "invalidCapacity" || result.reason === "belowOccupancy") {
        const message = result.reason === "belowOccupancy"
          ? t("belowOccupancy", {minimum: result.minimum})
          : catalog("capacityError", {max: maxCapacity});
        setFeedback({message, error: true, capacityError: true});
        capacityInput.current?.focus();
      } else {
        const keys = {invalid: "invalidSlot", past: "pastSlot", occupied: "occupiedSlot", notFound: "slotNotFound"} as const;
        setFeedback({message: t(keys[result.reason], {timezone: draftTimezone}), error: true});
      }
      return;
    }
    setFeedback({message: t(draft.id ? "slotUpdated" : "slotAdded")});
    if (dateFilter && draft.date !== dateFilter) setDateFilter(draft.date);
    setDraft({...emptyDraft(), date: draft.date});
    setAskDelete(undefined);
  }

  function edit(appointment: Appointment) {
    setDraft({id: appointment.slotId, date: appointment.date, time: appointment.time, serviceId: appointment.serviceId, capacity: String(appointment.capacity)});
    setFeedback(undefined);
    setAskDelete(undefined);
    editor.current?.focus();
  }

  async function remove(appointment: Appointment) {
    if (!await verifyStaff()) return;
    const removed = removeSlot(appointment.slotId);
    setAskDelete(undefined);
    if (removed && draft.id === appointment.slotId) setDraft(emptyDraft());
    setFeedback({message: t(removed ? "slotDeleted" : "occupiedSlot"), error: !removed});
    editor.current?.focus();
  }

  return (
    <div className="space-y-5">
      <form className="demo-panel" noValidate onSubmit={save}>
        <h2 className="font-serif text-2xl" ref={editor} tabIndex={-1}>{draft.id ? t("editSlot") : t("addSlot")}</h2>
        {locked && <p className="mt-2 text-sm text-[#68584d]">{t("capacityOnly")}</p>}
        <div className="mt-4 grid min-w-0 items-end gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <label className="block min-w-0">
            <span className="field-label">{t("date")}</span>
            <input className="field-input min-w-0" disabled={locked} min={today} onChange={(event) => setDraft({...draft, date: event.target.value})} required type="date" value={draft.date} />
          </label>
          <label className="block min-w-0">
            <span className="field-label">{t("startTime")} ({draftTimezone})</span>
            <input className="field-input min-w-0" disabled={locked} onChange={(event) => setDraft({...draft, time: event.target.value})} required type="time" value={draft.time} />
          </label>
          <label className="block min-w-0">
            <span className="field-label">{t("service")}</span>
            <SelectField disabled={locked || !serviceOptions.length} onChange={(event) => {
              const next = serviceOptions.find((item) => item.id === event.target.value);
              if (next) setDraft({...draft, serviceId: next.id, capacity: String(next.defaultCapacity)});
              setFeedback(undefined);
            }} value={serviceId}>
              {!serviceOptions.length && <option value="">{catalog("noActive")}</option>}
              {serviceOptions.map((service) => (
                <option key={service.id} value={service.id}>{service.name[language]}{service.active ? "" : ` (${catalog("inactive")})`}</option>
              ))}
            </SelectField>
          </label>
          <label className="block min-w-0">
            <span className="field-label">{t("maximumParticipants")}</span>
            <input aria-describedby={feedback?.capacityError ? "slot-feedback" : undefined} aria-invalid={!!feedback?.capacityError} className="field-input min-w-0 disabled:bg-[#f3eee6]" disabled={!group} inputMode="numeric" onChange={(event) => {
              setDraft({...draft, capacity: event.target.value});
              setFeedback(undefined);
            }} ref={capacityInput} required value={draft.capacity} />
          </label>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button className={`${buttonStyles()} gap-2`} disabled={!serviceId} type="submit">
            {draft.id ? <Pencil aria-hidden="true" size={16} /> : <Plus aria-hidden="true" size={17} />}{draft.id ? t("saveSlot") : t("addSlot")}
          </button>
          {draft.id && <button className={buttonStyles("secondary")} onClick={() => {setDraft(emptyDraft()); setFeedback(undefined);}} type="button">{t("cancelEdit")}</button>}
        </div>
        {feedback && (
          <div className={`mt-4 rounded-lg px-3 py-3 text-sm ${feedback.error ? "bg-[#f8e6df] text-[#842f22]" : "bg-[#eee9d9] text-[#493426]"}`}>
            <p id="slot-feedback" role={feedback.error ? "alert" : "status"}>{feedback.message}</p>
            {feedback.existing && <button className={`${buttonStyles("secondary")} mt-3`} onClick={() => {
              const existing = appointments.find((item) => item.slotId === feedback.existing?.slotId && item.status === "available");
              if (existing) edit(existing);
              else setFeedback({message: t("occupiedSlot"), error: true});
            }} type="button">{t("editExistingAppointment")}</button>}
          </div>
        )}
      </form>

      <section className="demo-panel">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-serif text-2xl">{t("slotList")}</h2>
          <div className="flex flex-wrap items-end gap-2">
            <label className="block min-w-0">
              <span className="field-label">{t("date")}</span>
              <input className="field-input min-w-0" type="date" value={dateFilter} onChange={(event) => {
                setDateFilter(event.target.value);
                if (!draft.id && event.target.value) setDraft({...draft, date: event.target.value});
              }} />
            </label>
            {dateFilter && <button className={buttonStyles("secondary")} onClick={() => setDateFilter("")} type="button">{t("allDates")}</button>}
          </div>
        </div>
        <p className="mb-3 text-sm text-[#68584d]">{t("filterHint")}</p>
        <div aria-label={t("appointmentStatusFilter")} className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6" role="group">
          {(["all", ...appointmentStatuses] as const).map((item) => (
            <button aria-pressed={filter === item} className={`min-h-12 rounded-xl border px-3 py-2 text-sm font-semibold transition ${filter === item ? "border-[#493426] bg-[#493426] text-white" : "border-[#493426]/15 bg-[#fffaf3] hover:border-[#c9a96e]"}`} key={item} onClick={() => setFilter(item)} type="button">
              {t(item === "all" ? "allAppointments" : `appointment_${item}`)} <span className="tabular-nums">({item === "all" ? dated.length : dated.filter((entry) => entry.status === item).length})</span>
            </button>
          ))}
        </div>
        {actions.feedback}
        {!visible.length && <p className="text-sm text-[#68584d]" role="status">{t("noAppointments")}</p>}
        <ul className="divide-y divide-[#493426]/12">
          {visible.map((appointment) => (
            <li className="py-4 first:pt-0 last:pb-0" key={appointment.slotId}>
              <AppointmentSummary appointment={appointment} />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {appointment.serviceType === "individual" && appointment.activeReservations[0] &&
                  <ReservationButtons reservation={appointment.activeReservations[0]} onAction={actions.request} />}
                {(!appointment.occupiedPlaces || appointment.serviceType === "group") &&
                  <button className={`${buttonStyles("secondary")} gap-1.5`} onClick={() => edit(appointment)} type="button"><Pencil aria-hidden="true" size={15} />{t(appointment.occupiedPlaces ? "editCapacity" : "edit")}</button>}
                {!appointment.occupiedPlaces &&
                  <button aria-expanded={askDelete === appointment.slotId} className="inline-flex min-h-12 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#842f22] hover:bg-[#f8e6df]" onClick={() => setAskDelete(askDelete === appointment.slotId ? undefined : appointment.slotId)} type="button"><Trash2 aria-hidden="true" size={15} />{t("delete")}</button>}
              </div>
              {appointment.serviceType === "group" && (
                <details className="mt-3 rounded-xl border border-[#493426]/12 bg-[#fffcf7] px-3 text-sm sm:px-4">
                  <summary className="cursor-pointer py-3 font-semibold">{t("slotReservations")}</summary>
                  {!reservations.some((item) => item.slotId === appointment.slotId) && <p className="pb-3">{t("noSlotReservations")}</p>}
                  <ul className="divide-y divide-[#493426]/12">
                    {reservations.filter((item) => item.slotId === appointment.slotId).map((reservation) => (
                      <li className="space-y-2 py-3" key={reservation.reference}>
                        <div className="flex flex-wrap items-center gap-2">
                          <strong>{t("sampleVisitor", {id: reservation.reference})}</strong>
                          <span>{capacity(`${reservation.participantTerm}Count`, {count: reservation.participantCount})}</span>
                          <ReservationStatusBadge status={reservation.status} />
                        </div>
                        <ReservationButtons reservation={reservation} onAction={actions.request} />
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              {askDelete === appointment.slotId && appointment.status === "available" && (
                <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-[#f8e6df] px-3 py-2 text-sm">
                  <p className="mr-auto">{t("deleteQuestion")}</p>
                  <button className={buttonStyles("secondary")} onClick={() => setAskDelete(undefined)} type="button">{t("keepSlot")}</button>
                  <button className="min-h-12 rounded-full bg-[#842f22] px-4 font-semibold text-white" onClick={() => remove(appointment)} type="button">{t("confirmDelete")}</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
      {actions.dialog}
    </div>
  );
}
