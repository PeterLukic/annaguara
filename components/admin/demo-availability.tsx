"use client";

import {Pencil, Plus, Trash2} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";
import {useRef, useState, type FormEvent} from "react";

import {useDemo} from "@/components/demo/demo-provider";
import {buttonStyles} from "@/components/ui/button-styles";
import {SelectField} from "@/components/ui/select-field";
import {addDays, blockingReservationForSlot, displayDate, type DemoSlot} from "@/lib/demo/data";

const bySlotTime = (a: DemoSlot, b: DemoSlot) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`);

export function DemoAvailability() {
  const {today, services, slots, reservations, setSlots, nextSlotId} = useDemo();
  const t = useTranslations("AdminDemo");
  const catalog = useTranslations("ServiceManagement");
  const locale = useLocale();
  const language = locale === "sl" ? "sl" : "en";
  const activeServices = services.filter((service) => service.active);
  const initialSlot: DemoSlot = {id: "", date: addDays(today, 1), time: "09:00", serviceId: activeServices[0]?.id ?? ""};
  const [draft, setDraft] = useState(initialSlot);
  const serviceOptions = services.filter((service) => service.active || (draft.id && service.id === draft.serviceId));
  const serviceId = serviceOptions.some((service) => service.id === draft.serviceId) ? draft.serviceId : initialSlot.serviceId;
  const [feedback, setFeedback] = useState<{key: string; error?: boolean}>();
  const [askDelete, setAskDelete] = useState<string>();
  const editor = useRef<HTMLHeadingElement>(null);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!serviceId) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date) || draft.date < today || !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.time)) {
      setFeedback({key: "invalidSlot", error: true});
      return;
    }

    if (slots.some((slot) => slot.id !== draft.id && slot.date === draft.date && slot.time === draft.time)) {
      setFeedback({key: "duplicateSlot", error: true});
      return;
    }

    if (blockingReservationForSlot(reservations, draft)) {
      setFeedback({key: "occupiedSlot", error: true});
      return;
    }

    const updated = {...draft, serviceId, id: draft.id || nextSlotId()};
    setSlots((current) => draft.id ? current.map((slot) => slot.id === draft.id ? updated : slot) : [...current, updated]);
    setFeedback({key: draft.id ? "slotUpdated" : "slotAdded"});
    setDraft(initialSlot);
    setAskDelete(undefined);
  }

  function edit(slot: DemoSlot) {
    setDraft(slot);
    setFeedback(undefined);
    setAskDelete(undefined);
    editor.current?.focus();
  }

  function remove(slot: DemoSlot) {
    if (blockingReservationForSlot(reservations, slot)) {
      setFeedback({key: "occupiedSlot", error: true});
      setAskDelete(undefined);
      return;
    }
    setSlots((current) => current.filter((entry) => entry.id !== slot.id));
    if (draft.id === slot.id) setDraft(initialSlot);
    setAskDelete(undefined);
    setFeedback({key: "slotDeleted"});
    editor.current?.focus();
  }

  return (
    <div className="space-y-5">
      <form className="demo-panel" noValidate onSubmit={save}>
        <h2 className="font-serif text-2xl" ref={editor} tabIndex={-1}>{draft.id ? t("editSlot") : t("addSlot")}</h2>
        <div className="mt-4 grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <label className="block min-w-0">
            <span className="field-label">{t("date")}</span>
            <input className="field-input min-w-0" min={today} onChange={(event) => setDraft({...draft, date: event.target.value})} required type="date" value={draft.date} />
          </label>
          <label className="block min-w-0">
            <span className="field-label">{t("time")}</span>
            <input className="field-input min-w-0" onChange={(event) => setDraft({...draft, time: event.target.value})} required type="time" value={draft.time} />
          </label>
          <label className="block min-w-0 sm:col-span-2 xl:col-span-1">
            <span className="field-label">{t("service")}</span>
            <SelectField disabled={!serviceOptions.length} onChange={(event) => setDraft({...draft, serviceId: event.target.value})} value={serviceId}>
              {!serviceOptions.length && <option value="">{catalog("noActive")}</option>}
              {serviceOptions.map((service) => (
                <option key={service.id} value={service.id}>{service.name[language]}{service.active ? "" : ` (${catalog("inactive")})`}</option>
              ))}
            </SelectField>
          </label>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button className={`${buttonStyles()} gap-2`} disabled={!serviceId} type="submit">
            {draft.id ? <Pencil aria-hidden="true" size={16} /> : <Plus aria-hidden="true" size={17} />}{draft.id ? t("saveSlot") : t("addSlot")}
          </button>
          {draft.id && <button className={buttonStyles("secondary")} onClick={() => {setDraft(initialSlot); setFeedback(undefined);}} type="button">{t("cancelEdit")}</button>}
        </div>
        {feedback && (
          <p className={`mt-4 rounded-lg px-3 py-2 text-sm ${feedback.error ? "bg-[#f8e6df] text-[#842f22]" : "bg-[#eee9d9] text-[#493426]"}`} role={feedback.error ? "alert" : "status"}>{t(feedback.key)}</p>
        )}
      </form>

      <section className="demo-panel">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-2xl">{t("slotList")}</h2>
          <span className="text-sm text-[#68584d]">{t("slotCount", {count: slots.length})}</span>
        </div>
        {slots.length === 0 && <p className="text-sm text-[#68584d]">{t("noSlots")}</p>}
        <ul className="divide-y divide-[#493426]/12">
          {[...slots].sort(bySlotTime).map((slot) => {
            const reservation = blockingReservationForSlot(reservations, slot);
            return (
              <li className="py-3 first:pt-0 last:pb-0" key={slot.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{displayDate(slot.date, locale)} · <span className="tabular-nums">{slot.time}</span></p>
                    <p className="mt-0.5 break-words text-sm text-[#68584d]">{services.find((service) => service.id === slot.serviceId)?.name[language]}</p>
                    {reservation && <p className="mt-1 text-sm font-semibold text-[#6d491f]">{t("occupiedByReservation", {status: t(reservation.status)})}</p>}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <button className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium hover:bg-[#f3e5d2] disabled:cursor-not-allowed disabled:opacity-45" disabled={Boolean(reservation)} onClick={() => edit(slot)} type="button"><Pencil aria-hidden="true" size={15} />{t("edit")}</button>
                    <button aria-expanded={askDelete === slot.id} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#842f22] hover:bg-[#f8e6df] disabled:cursor-not-allowed disabled:opacity-45" disabled={Boolean(reservation)} onClick={() => setAskDelete(askDelete === slot.id ? undefined : slot.id)} type="button"><Trash2 aria-hidden="true" size={15} />{t("delete")}</button>
                  </div>
                </div>
                {askDelete === slot.id && (
                  <div className="mt-2 flex flex-wrap items-center gap-3 rounded-xl bg-[#f8e6df] px-3 py-2 text-sm">
                    <p className="mr-auto">{t("deleteQuestion")}</p>
                    <button className="min-h-11 rounded-lg px-2 font-semibold underline underline-offset-4" onClick={() => setAskDelete(undefined)} type="button">{t("keepSlot")}</button>
                    <button className="min-h-11 rounded-lg bg-[#842f22] px-3 font-semibold text-white" onClick={() => remove(slot)} type="button">{t("confirmDelete")}</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
