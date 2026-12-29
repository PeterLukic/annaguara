"use client";

import {useAdminGuard} from "./use-admin-guard";
import {ArrowDown, ArrowUp, Pencil, Plus, Trash2} from "lucide-react";
import Image from "next/image";
import {useFormatter, useLocale, useTranslations} from "next-intl";
import {useEffect, useRef, useState} from "react";

import {MeditationEditor} from "@/components/admin/meditation-editor";
import {useDemo} from "@/components/demo/demo-provider";
import {buttonStyles} from "@/components/ui/button-styles";
import {Link} from "@/i18n/navigation";
import type {Meditation} from "@/lib/meditations";

export function DemoMeditations() {
  const verifyStaff = useAdminGuard();
  const {meditations, saveMeditation, removeMeditation} = useDemo();
  const t = useTranslations("MeditationManagement");
  const demo = useTranslations("Demo");
  const common = useTranslations("Common");
  const format = useFormatter();
  const language = useLocale() === "sl" ? "sl" : "en";
  const [editor, setEditor] = useState<Meditation | "new">();
  const [pendingDelete, setPendingDelete] = useState<string>();
  const [feedback, setFeedback] = useState<"created" | "updated" | "deleted" | "activated" | "deactivated" | "reordered">();
  const addButton = useRef<HTMLButtonElement>(null);
  const deleteButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (!editor && restoreFocus.current) {
      addButton.current?.focus();
      restoreFocus.current = false;
    }
  }, [editor]);

  function openEditor(next: Meditation | "new") {
    setPendingDelete(undefined);
    setFeedback(undefined);
    setEditor(next);
  }

  function closeEditor() {
    restoreFocus.current = true;
    setEditor(undefined);
  }

  async function move(meditation: Meditation, offset: -1 | 1) {
    if (!await verifyStaff()) return;
    if (saveMeditation({...meditation, displayOrder: meditation.displayOrder + offset}, meditation.id)) setFeedback("reordered");
  }

  async function confirmDeletion(id: string) {
    if (!await verifyStaff()) return;
    if (!removeMeditation(id)) return;
    setPendingDelete(undefined);
    setFeedback("deleted");
    addButton.current?.focus();
  }

  return (
    <div className="space-y-5">
      {editor ? (
        <MeditationEditor
          count={meditations.length}
          key={editor === "new" ? editor : editor.id}
          meditation={editor === "new" ? undefined : editor}
          onCancel={closeEditor}
          onSave={(draft) => {
            if (!saveMeditation(draft, editor === "new" ? undefined : editor.id)) return false;
            setFeedback(editor === "new" ? "created" : "updated");
            closeEditor();
            return true;
          }}
        />
      ) : (
        <div className="flex flex-wrap gap-2.5">
          <button className={`${buttonStyles()} gap-2`} onClick={() => openEditor("new")} ref={addButton} type="button">
            <Plus aria-hidden="true" size={18} />{t("add")}
          </button>
          <Link className={buttonStyles("secondary")} href="/meditations">{t("viewCatalog")}</Link>
        </div>
      )}
      {feedback && <p className="rounded-xl bg-[#eee9d9] px-4 py-3 text-sm" role="status">{t(feedback)}</p>}
      {!editor && (meditations.length ? (
        <ul className="space-y-3">
          {meditations.map((meditation) => {
            const title = meditation.title[language];
            const price = meditation.priceCents === 0 ? common("free") : format.number(meditation.priceCents / 100, {style: "currency", currency: "EUR"});
            const confirmingDelete = pendingDelete === meditation.id;
            return (
              <li className="demo-panel" key={meditation.id}>
                <div className="grid min-w-0 gap-4 sm:grid-cols-[auto_minmax(0,1fr)]">
                  <div className="relative aspect-[4/3] w-full max-w-36 overflow-hidden rounded-xl bg-[#f3e5d2] sm:w-24">
                    <Image alt="" className="object-cover" fill sizes="144px" src={meditation.cover.src} unoptimized={meditation.cover.src.startsWith("data:")} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
                      <h2 className="min-w-0 break-words font-serif text-2xl">{title}</h2>
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${meditation.active ? "bg-[#e6ebdf] text-[#395136]" : "bg-[#f0ece8] text-[#594b42]"}`}>
                        {t(meditation.active ? "active" : "inactive")}
                      </span>
                    </div>
                    <p className="mt-1 break-words text-sm text-[#68584d]">{meditation.category[language]} · {demo("minutes", {count: meditation.durationMinutes})} · {price}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button className={`${buttonStyles("secondary")} gap-1.5`} onClick={() => openEditor(meditation)} type="button">
                        <Pencil aria-hidden="true" size={15} />{t("edit")}
                      </button>
                      <button className={buttonStyles("secondary")} onClick={async () => {
                        if (!await verifyStaff()) return;
                        if (saveMeditation({...meditation, active: !meditation.active}, meditation.id)) {
                          setFeedback(meditation.active ? "deactivated" : "activated");
                        }
                      }} type="button">{t(meditation.active ? "deactivate" : "activate")}</button>
                      <button aria-expanded={confirmingDelete} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#842f22] hover:bg-[#f8e6df]" onClick={(event) => {
                        deleteButton.current = event.currentTarget;
                        setFeedback(undefined);
                        setPendingDelete(confirmingDelete ? undefined : meditation.id);
                      }} type="button"><Trash2 aria-hidden="true" size={15} />{t("delete")}</button>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#493426]/12 pt-3 text-sm">
                      <span className="mr-1 text-[#68584d]">{t("position", {order: meditation.displayOrder})}</span>
                      <button aria-label={t("moveUp", {title})} className="grid size-11 place-items-center rounded-xl border border-[#493426]/15 hover:bg-[#f3e5d2] disabled:opacity-40" disabled={meditation.displayOrder === 1} onClick={() => move(meditation, -1)} type="button"><ArrowUp aria-hidden="true" size={17} /></button>
                      <button aria-label={t("moveDown", {title})} className="grid size-11 place-items-center rounded-xl border border-[#493426]/15 hover:bg-[#f3e5d2] disabled:opacity-40" disabled={meditation.displayOrder === meditations.length} onClick={() => move(meditation, 1)} type="button"><ArrowDown aria-hidden="true" size={17} /></button>
                    </div>
                  </div>
                </div>
                {confirmingDelete && (
                  <div className="mt-4 rounded-xl bg-[#f8e6df] p-4 text-sm">
                    <p className="break-words font-semibold">{t("deleteQuestion", {title})}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button className={buttonStyles("secondary")} onClick={() => {
                        setPendingDelete(undefined);
                        deleteButton.current?.focus();
                      }} type="button">{t("cancel")}</button>
                      <button className="min-h-11 rounded-full bg-[#842f22] px-4 font-semibold text-white" onClick={() => confirmDeletion(meditation.id)} type="button">{t("delete")}</button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : <p className="demo-panel" role="status">{t("empty")}</p>)}
    </div>
  );
}
