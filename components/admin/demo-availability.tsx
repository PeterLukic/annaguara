"use client";

import {useAdminGuard} from "./use-admin-guard";
import {useRouter} from "next/navigation";
import {changeAppointment, type WriteFailure, type WriteResult} from "@/lib/appointments/actions";
import {Pencil, Plus, Trash2} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";
import {useRef, useState, type FormEvent} from "react";

import {AppointmentSummary} from "@/components/admin/appointment-display";
import {ReservationButtons, ReservationStatusBadge, useReservationActions} from "@/components/admin/reservation-actions";
import {useDemo} from "@/components/demo/demo-provider";
import {buttonStyles} from "@/components/ui/button-styles";
import {Link} from "@/i18n/navigation";
import {SelectField} from "@/components/ui/select-field";
import {maxCapacity, parseCapacity} from "@/lib/demo/capacity";
import {addDays, appointmentRange, appointmentStart, appointmentStatuses, findAppointmentConflict, businessTimezoneAbbreviation, displayDate, type Appointment, type AppointmentStatus, type DemoSlot} from "@/lib/demo/data";

type Filter = "all" | AppointmentStatus;
type SlotDraft = Omit<DemoSlot, "capacity"> & {capacity: string};

export function DemoAvailability({initialDate}: {initialDate?: string}) {
  const verifyStaff = useAdminGuard();
  const {today, services, appointments, reservations, slotReservations, saveSlot, removeSlot, persistentAppointments, persistentReservations} = useDemo();
  const router = useRouter();
  const writing = useRef(false);
  const [busy, setBusy] = useState(false);
  const t = useTranslations("AdminDemo");
  const demo = useTranslations("Demo");
  const payments = useTranslations("Payments");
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
  const serviceId = persistentAppointments && draft.serviceId ? draft.serviceId : serviceOptions.some((service) => service.id === draft.serviceId) ? draft.serviceId : activeServices[0]?.id ?? "";
  const group = serviceOptions.find((item) => item.id === serviceId)?.serviceType === "group";
  const locked = !!appointments.find((item) => item.slotId === draft.id)?.occupiedPlaces;
  const [feedback, setFeedback] = useState<{message: string; error?: boolean; capacityError?: boolean; existing?: Appointment}>();
  const capacityInput = useRef<HTMLInputElement>(null);
  const [askDelete, setAskDelete] = useState<Appointment>();
  const editor = useRef<HTMLHeadingElement>(null);
  const actions = useReservationActions();
  const dated = appointments.filter((item) => !dateFilter || item.date === dateFilter);
  const visible = dated.filter((item) => filter === "all" || item.status === filter);

  function demoButtons(reference: string) {
    const reservation = reservations.find(item => item.reference === reference);
    return reservation && <ReservationButtons reservation={reservation} onAction={actions.request} />;
  }

  function writeError(reason: WriteFailure) {
    const keys = {invalid: "invalidSlot", past: "pastSlot", invalidCapacity: "capacityError", stale: "scheduleStale",
      inactive: "inactiveSlotService", forbidden: "scheduleForbidden", unavailable: "scheduleUnavailable",
      duplicate: "scheduleDuplicate", overlap: "overlappingSlot"} as const;
    return reason === "invalidCapacity" ? catalog("capacityError", {max: maxCapacity}) : t(keys[reason], {timezone: draftTimezone});
  }

  async function runWrite(work: () => Promise<void>) {
    if (writing.current) return;
    writing.current = true;
    setBusy(true);
    try {
      if (await verifyStaff()) await work();
    } catch {
      setFeedback({message: t("scheduleUnavailable"), error: true});
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }

  async function savePersistent(slot: DemoSlot): Promise<WriteResult> {
    const service = services.find(item => item.id === serviceId);
    if (!service?.databaseId) return {ok: false, reason: "inactive"};
    const changes = {serviceUuid: service.databaseId, date: slot.date, time: slot.time, capacity: slot.capacity};
    return changeAppointment(slot.id ? {op: "update", ...changes, id: slot.id, version: slot.version ?? ""}
      : {op: "create", ...changes});
  }

  async function save() {
    const slot = {...draft, serviceId, capacity: parseCapacity(draft.capacity)};
    const result = persistentAppointments ? await savePersistent(slot) : saveSlot(slot);
    if (!result.ok) {
      const conflict = result.reason === "conflict" ? result.conflict
        : result.reason === "duplicate" || result.reason === "overlap"
          ? findAppointmentConflict({...slot, duration: services.find(item => item.id === serviceId)?.duration ?? 0}, appointments, slot.id)
          : undefined;
      if (persistentAppointments) router.refresh();
      if (conflict) {
        const {appointment, kind} = conflict;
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
      } else if (result.reason !== "conflict") {
        const message = result.reason === "occupied" ? t("occupiedSlot") : result.reason === "notFound" ? t("slotNotFound") : writeError(result.reason);
        setFeedback({message, error: true});
      }
      return;
    }
    setFeedback({message: t(persistentAppointments ? "scheduleSaved" : draft.id ? "slotUpdated" : "slotAdded")});
    if (dateFilter && draft.date !== dateFilter) setDateFilter(draft.date);
    setDraft({...emptyDraft(), date: draft.date});
    setAskDelete(undefined);
  }

  function edit(appointment: Appointment) {
    setDraft({id: appointment.slotId, version: appointment.version, date: appointment.date, time: appointment.time, serviceId: appointment.serviceId, capacity: String(appointment.capacity)});
    setFeedback(undefined);
    setAskDelete(undefined);
    editor.current?.focus();
  }

  async function remove(appointment: Appointment) {
    const result = persistentAppointments
      ? await changeAppointment({op: "withdraw", id: appointment.slotId, version: appointment.version ?? ""})
      : undefined;
    if (result && !result.ok) {
      setFeedback({message: writeError(result.reason), error: true});
      setAskDelete(undefined);
      router.refresh();
      return;
    }
    const removed = result?.ok ?? removeSlot(appointment.slotId);
    setAskDelete(undefined);
    if (removed && draft.id === appointment.slotId) setDraft(emptyDraft());
    setFeedback({message: t(removed ? persistentAppointments ? "scheduleWithdrawn" : "slotDeleted" : "occupiedSlot"), error: !removed});
    editor.current?.focus();
  }

  return (
    <fieldset className="min-w-0 space-y-5" disabled={busy} aria-busy={busy}>
      <form className="demo-panel" noValidate onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        void runWrite(save);
      }}>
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
        {persistentReservations && <Link className={buttonStyles("secondary")} href="/admin/bookings">{payments("openReservations")}</Link>}
        {actions.feedback}
        {!visible.length && <p className="text-sm text-[#68584d]" role="status">{t("noAppointments")}</p>}
        <ul className="divide-y divide-[#493426]/12">
          {visible.map((appointment) => (
            <li className="py-4 first:pt-0 last:pb-0" key={appointment.slotId}>
              <AppointmentSummary appointment={appointment} />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {appointment.serviceType === "individual" && appointment.activeReservations[0] &&
                  (persistentReservations ? <strong>{appointment.activeReservations[0].reference}</strong> : demoButtons(appointment.activeReservations[0].reference))}
                {(!appointment.occupiedPlaces || appointment.serviceType === "group") &&
                  <button className={`${buttonStyles("secondary")} gap-1.5`} onClick={() => edit(appointment)} type="button"><Pencil aria-hidden="true" size={15} />{t(appointment.occupiedPlaces ? "editCapacity" : "edit")}</button>}
                {!appointment.occupiedPlaces &&
                  <button aria-expanded={askDelete?.slotId === appointment.slotId} className="inline-flex min-h-12 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#842f22] hover:bg-[#f8e6df]" onClick={() => setAskDelete(askDelete?.slotId === appointment.slotId ? undefined : appointment)} type="button"><Trash2 aria-hidden="true" size={15} />{t("delete")}</button>}
              </div>
              {appointment.serviceType === "group" && (
                <details className="mt-3 rounded-xl border border-[#493426]/12 bg-[#fffcf7] px-3 text-sm sm:px-4">
                  <summary className="cursor-pointer py-3 font-semibold">{t("slotReservations")}</summary>
                  {!slotReservations.some((item) => item.slotId === appointment.slotId) && <p className="pb-3">{t("noSlotReservations")}</p>}
                  <ul className="divide-y divide-[#493426]/12">
                    {slotReservations.filter((item) => item.slotId === appointment.slotId).map((reservation) => (
                      <li className="space-y-2 py-3" key={reservation.reference}>
                        <div className="flex flex-wrap items-center gap-2">
                          <strong>{persistentReservations ? reservation.reference : t("sampleVisitor", {id: reservation.reference})}</strong>
                          <span>{capacity(`${reservation.participantTerm}Count`, {count: reservation.participantCount})}</span>
                          <ReservationStatusBadge status={reservation.status} />
                        </div>
                        {!persistentReservations && demoButtons(reservation.reference)}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              {askDelete?.slotId === appointment.slotId && appointment.status === "available" && (
                <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-[#f8e6df] px-3 py-2 text-sm">
                  <p className="mr-auto">{t(persistentAppointments ? "withdrawQuestion" : "deleteQuestion")}</p>
                  <button className={buttonStyles("secondary")} onClick={() => setAskDelete(undefined)} type="button">{t("keepSlot")}</button>
                  <button className="min-h-12 rounded-full bg-[#842f22] px-4 font-semibold text-white" onClick={() => runWrite(() => remove(askDelete))} type="button">{t("confirmDelete")}</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
      {actions.dialog}
    </fieldset>
  );
}
