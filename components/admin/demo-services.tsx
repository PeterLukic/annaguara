"use client";

import {useAdminGuard} from "./use-admin-guard";
import {ArrowDown, ArrowUp, Pencil, Plus, Trash2} from "lucide-react";
import Image from "next/image";
import {useLocale, useTranslations} from "next-intl";
import {useEffect, useRef, useState} from "react";

import {ServiceEditor} from "@/components/admin/service-editor";
import {useDemo} from "@/components/demo/demo-provider";
import {buttonStyles} from "@/components/ui/button-styles";
import {euros} from "@/lib/demo/payments";
import type {DemoService} from "@/lib/demo/services";

export function DemoServices() {
  const verifyStaff = useAdminGuard();
  const {services, saveService, serviceInUse, removeService} = useDemo();
  const t = useTranslations("ServiceManagement");
  const demo = useTranslations("Demo");
  const capacity = useTranslations("Capacity");
  const locale = useLocale();
  const language = locale === "sl" ? "sl" : "en";
  const [editor, setEditor] = useState<DemoService | "new">();
  const [pendingDelete, setPendingDelete] = useState<string>();
  const [feedback, setFeedback] = useState<"created" | "updated" | "deleted" | "activated" | "deactivated" | "reordered">();
  const returnFocus = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (!editor && restoreFocus.current) {
      returnFocus.current?.focus();
      restoreFocus.current = false;
    }
  }, [editor]);

  function openEditor(next: DemoService | "new") {
    setPendingDelete(undefined);
    setFeedback(undefined);
    setEditor(next);
  }

  function closeEditor() {
    restoreFocus.current = true;
    setEditor(undefined);
  }

  async function remove(service: DemoService) {
    if (!await verifyStaff()) return;
    if (!removeService(service.id)) return;
    setPendingDelete(undefined);
    setFeedback("deleted");
    returnFocus.current?.focus();
  }

  return (
    <div className="space-y-5">
      {!editor && (
        <button className={`${buttonStyles()} gap-2`} onClick={() => openEditor("new")} ref={returnFocus} type="button">
          <Plus aria-hidden="true" size={18} />{t("add")}
        </button>
      )}
      {editor && (
        <ServiceEditor
          key={editor === "new" ? editor : editor.id}
          onCancel={closeEditor}
          onSave={(service) => {
            if (!saveService(service, editor === "new" ? undefined : editor.id)) return false;
            setFeedback(editor === "new" ? "created" : "updated");
            closeEditor();
            return true;
          }}
          service={editor === "new" ? undefined : editor}
          serviceCount={services.length}
        />
      )}
      {feedback && <p className="rounded-xl bg-[#eee9d9] px-4 py-3 text-sm" role="status">{t(feedback)}</p>}
      {services.length === 0 && <p className="demo-panel" role="status">{t("empty")}</p>}
      {!editor && <ul className="space-y-3">
        {services.map((service) => {
          const name = service.name[language];
          return (
            <li className="demo-panel" key={service.id}>
              <div className="grid min-w-0 gap-4 sm:grid-cols-[auto_minmax(0,1fr)]">
                <div className="relative aspect-[4/3] w-full max-w-36 overflow-hidden rounded-xl bg-[#f3e5d2] sm:w-24">
                  <Image alt="" className="object-cover" fill sizes="144px" src={service.image} unoptimized={service.image.startsWith("data:")} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
                    <h2 className="min-w-0 break-words font-serif text-2xl">{name}</h2>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${service.active ? "bg-[#e6ebdf] text-[#395136]" : "bg-[#f0ece8] text-[#594b42]"}`}>
                      {t(service.active ? "active" : "inactive")}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[#68584d]">{euros(service.priceCents, locale)} · {demo("minutes", {count: service.duration})}</p>
                  <p className="mt-1 text-sm text-[#68584d]">{t(service.serviceType)} · {t("defaultCapacity")} {service.defaultCapacity} · {capacity(service.pricingMode)}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button className={`${buttonStyles("secondary")} gap-1.5`} onClick={() => openEditor(service)} type="button">
                      <Pencil aria-hidden="true" size={15} />{t("edit")}
                    </button>
                    <button className={buttonStyles("secondary")} onClick={async () => {
                      if (!await verifyStaff()) return;
                      if (saveService({...service, active: !service.active}, service.id)) {
                        setFeedback(service.active ? "deactivated" : "activated");
                      }
                    }} type="button">{t(service.active ? "deactivate" : "activate")}</button>
                    <button aria-expanded={pendingDelete === service.id} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#842f22] hover:bg-[#f8e6df]" onClick={() => {
                      setFeedback(undefined);
                      setPendingDelete(pendingDelete === service.id ? undefined : service.id);
                    }} type="button"><Trash2 aria-hidden="true" size={15} />{t("delete")}</button>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#493426]/12 pt-3 text-sm">
                    <span className="mr-1 text-[#68584d]">{t("position", {order: service.order})}</span>
                    <button aria-label={t("moveUp", {name})} className="grid size-11 place-items-center rounded-xl border border-[#493426]/15 hover:bg-[#f3e5d2] disabled:opacity-40" disabled={service.order === 1} onClick={async () => {
                      if (!await verifyStaff()) return;
                      if (saveService({...service, order: service.order - 1}, service.id)) setFeedback("reordered");
                    }} type="button"><ArrowUp aria-hidden="true" size={17} /></button>
                    <button aria-label={t("moveDown", {name})} className="grid size-11 place-items-center rounded-xl border border-[#493426]/15 hover:bg-[#f3e5d2] disabled:opacity-40" disabled={service.order === services.length} onClick={async () => {
                      if (!await verifyStaff()) return;
                      if (saveService({...service, order: service.order + 1}, service.id)) setFeedback("reordered");
                    }} type="button"><ArrowDown aria-hidden="true" size={17} /></button>
                  </div>
                </div>
              </div>
              {pendingDelete === service.id && (
                <div className="mt-4 rounded-xl bg-[#f8e6df] p-4 text-sm">
                  {serviceInUse(service.id) ? <p role="alert">{t("deleteBlocked")}</p> : (
                    <>
                      <p className="break-words font-semibold">{t("deleteQuestion", {name})}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button className={buttonStyles("secondary")} onClick={() => setPendingDelete(undefined)} type="button">{t("cancel")}</button>
                        <button className="min-h-11 rounded-full bg-[#842f22] px-4 font-semibold text-white" onClick={() => remove(service)} type="button">{t("delete")}</button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>}
    </div>
  );
}
