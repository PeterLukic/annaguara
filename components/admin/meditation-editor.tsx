"use client";

import {useAdminGuard} from "./use-admin-guard";
import {ImagePlus} from "lucide-react";
import Image from "next/image";
import {useLocale, useTranslations} from "next-intl";
import {useEffect, useRef, useState, type FormEvent} from "react";

import {MeditationAudioFields, useMeditationAudioDraft} from "@/components/admin/meditation-audio-fields";
import {buttonStyles} from "@/components/ui/button-styles";
import {SelectField} from "@/components/ui/select-field";
import {
  catalogImageTypes, parseCatalogDuration, parseCatalogPrice, readCatalogImagePreview, type CatalogImageError,
} from "@/lib/demo/catalog-fields";
import {meditationTextFields, meditationTextLimits, validateMeditationDraft, type MeditationField} from "@/lib/demo/meditation-validation";
import {defaultMeditationCover} from "@/lib/demo/meditations";
import {meditationAudioKinds, type Meditation, type MeditationDraft} from "@/lib/meditations";

const languages = {sl: "Slovenščina", en: "English"} as const;
const emptyText = {sl: "", en: ""};

export function MeditationEditor({meditation, count, onSave, onCancel}: {
  meditation?: Meditation;
  count: number;
  onSave: (draft: MeditationDraft) => boolean;
  onCancel: () => void;
}) {
  const t = useTranslations("MeditationManagement");
  const language = useLocale() === "sl" ? "sl" : "en";
  const audioDraft = useMeditationAudioDraft(meditation?.audio);
  const verifyStaff = useAdminGuard();
  const [copy, setCopy] = useState({
    title: meditation?.title ?? emptyText,
    description: meditation?.description ?? emptyText,
    category: meditation?.category ?? emptyText,
  });
  const [price, setPrice] = useState(meditation ? (meditation.priceCents / 100).toFixed(2) : "");
  const [duration, setDuration] = useState(meditation ? String(meditation.durationMinutes) : "");
  const [displayOrder, setDisplayOrder] = useState(meditation?.displayOrder ?? count + 1);
  const [active, setActive] = useState(meditation?.active ?? true);
  const [cover, setCover] = useState(meditation?.cover);
  const [reading, setReading] = useState(false);
  const [rejectedImage, setRejectedImage] = useState<CatalogImageError>();
  const [saveFailure, setSaveFailure] = useState<{stateRejected: boolean}>();
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const alert = useRef<HTMLParagraphElement>(null);

  const lastOrder = meditation ? count : count + 1;
  const draft: MeditationDraft = {
    ...copy, cover, active, displayOrder, priceCents: parseCatalogPrice(price), durationMinutes: parseCatalogDuration(duration),
    audio: {full: audioDraft.fields.full.recording, preview: audioDraft.fields.preview.recording},
  };
  const errors = validateMeditationDraft(draft, lastOrder);
  if (!price.trim()) errors.price = "required";
  if (!duration.trim()) errors.duration = "required";
  if (rejectedImage) errors.cover = rejectedImage;
  for (const kind of meditationAudioKinds) {
    const error = audioDraft.fields[kind].error;
    if (error) errors[`${kind}Audio`] = error;
  }
  const busy = reading || meditationAudioKinds.some((kind) => audioDraft.fields[kind].checking);
  const invalid = Object.keys(errors).length > 0;
  const showAlert = saveFailure && (invalid || saveFailure.stateRejected);
  const preview = cover ?? defaultMeditationCover;

  function fieldError(field: MeditationField) {
    return saveFailure ? errors[field] : undefined;
  }
  const priceError = fieldError("price");
  const durationError = fieldError("duration");
  const orderError = fieldError("order");
  const statusError = fieldError("status");

  useEffect(() => {
    heading.current?.focus();
  }, []);

  useEffect(() => {
    if (!saveFailure) return;
    const firstInvalid = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    const target = firstInvalid ?? alert.current;
    target?.focus({preventScroll: true});
    (target?.closest("label") ?? target)?.scrollIntoView({block: "center"});
  }, [saveFailure]);

  async function pickCover(file: File) {
    setRejectedImage(undefined);
    setReading(true);
    const result = await readCatalogImagePreview(file);
    if ("error" in result) setRejectedImage(result.error);
    else setCover({src: result.src, alt: emptyText});
    setReading(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!invalid && !await verifyStaff()) return;
    if (invalid || !onSave(draft)) setSaveFailure({stateRejected: !invalid});
  }

  return (
    <form aria-labelledby="meditation-editor-title" className="demo-panel space-y-5" noValidate onSubmit={submit} ref={form}>
      <h2 className="font-serif text-2xl" id="meditation-editor-title" ref={heading} tabIndex={-1}>{t(meditation ? "edit" : "add")}</h2>
      <p className="text-sm text-[#68584d]">{t("requiredFields")}</p>
      {showAlert && <p className="rounded-xl bg-[#f8e6df] px-4 py-3 text-sm text-[#842f22]" ref={alert} role="alert" tabIndex={-1}>{t("saveError")}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {(["sl", "en"] as const).map((language) => (
          <fieldset className="min-w-0 space-y-3 rounded-xl border border-[#493426]/12 p-4" key={language}>
            <legend className="px-2 font-semibold" lang={language}>{languages[language]}</legend>
            {meditationTextFields.map((field) => {
              const id = `meditation-${field}-${language}`;
              const error = fieldError(`${field}-${language}`);
              const change = (value: string) => setCopy((current) => ({...current, [field]: {...current[field], [language]: value}}));
              const props = {
                id, lang: language, required: true, maxLength: meditationTextLimits[field], value: copy[field][language],
                "aria-invalid": !!error, "aria-describedby": error ? `${id}-error` : undefined,
              };
              return (
                <div key={field}>
                  <label className="field-label" htmlFor={id}>{t(field)} <span aria-hidden="true">*</span></label>
                  {field === "description"
                    ? <textarea {...props} className="field-input resize-y" onChange={(event) => change(event.target.value)} rows={4} />
                    : <input {...props} className="field-input" onChange={(event) => change(event.target.value)} />}
                  {error && <p className="field-error" id={`${id}-error`}>{t(error)}</p>}
                </div>
              );
            })}
          </fieldset>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block min-w-0">
          <span className="field-label">{t("price")} <span aria-hidden="true">*</span></span>
          <input aria-describedby={priceError ? "meditation-price-error meditation-price-hint" : "meditation-price-hint"} aria-invalid={!!priceError} className="field-input" inputMode="decimal" maxLength={14} onChange={(event) => setPrice(event.target.value)} required value={price} />
          {priceError && <span className="field-error block" id="meditation-price-error">{t(priceError)}</span>}
          <span className="mt-1 block text-sm text-[#68584d]" id="meditation-price-hint">{t("priceHint")}</span>
        </label>
        <label className="block min-w-0">
          <span className="field-label">{t("duration")} <span aria-hidden="true">*</span></span>
          <input aria-describedby={durationError ? "meditation-duration-error" : undefined} aria-invalid={!!durationError} className="field-input" inputMode="numeric" maxLength={8} onChange={(event) => setDuration(event.target.value)} required value={duration} />
          {durationError && <span className="field-error block" id="meditation-duration-error">{t(durationError)}</span>}
        </label>
        <label className="block min-w-0">
          <span className="field-label">{t("order")}</span>
          <SelectField aria-describedby={orderError ? "meditation-order-error" : undefined} aria-invalid={!!orderError} onChange={(event) => setDisplayOrder(Number(event.target.value))} value={displayOrder}>
            {Array.from({length: lastOrder}, (_, index) => <option key={index} value={index + 1}>{index + 1}</option>)}
          </SelectField>
          {orderError && <span className="field-error block" id="meditation-order-error">{t(orderError)}</span>}
        </label>
        <label className="block min-w-0">
          <span className="field-label">{t("status")}</span>
          <SelectField aria-describedby={statusError ? "meditation-status-error" : undefined} aria-invalid={!!statusError} onChange={(event) => setActive(event.target.value === "active")} value={active ? "active" : "inactive"}>
            <option value="active">{t("active")}</option>
            <option value="inactive">{t("inactive")}</option>
          </SelectField>
          {statusError && <span className="field-error block" id="meditation-status-error">{t(statusError)}</span>}
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#493426]/12 p-4">
        <div className="relative aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-xl bg-[#f3e5d2]">
          <Image alt={t("coverPreview")} className="object-cover" fill sizes="112px" src={preview.src} unoptimized={preview.src.startsWith("data:")} />
        </div>
        <div className="min-w-0">
          <label className="relative block cursor-pointer">
            <span className="field-label">{t("cover")} <span className="font-normal">({t("optional")})</span></span>
            <input accept={catalogImageTypes.join(",")} aria-describedby={errors.cover ? "meditation-cover-error meditation-cover-hint" : "meditation-cover-hint"} aria-invalid={!!errors.cover} className="peer sr-only" disabled={reading} onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void pickCover(file);
            }} type="file" />
            <span className={`${buttonStyles("secondary")} gap-2 peer-aria-invalid:border-[#9c3d2c] peer-aria-invalid:hover:border-[#9c3d2c] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2`}><ImagePlus aria-hidden="true" className="shrink-0" size={17} />{t(cover ? "replaceCover" : "addCover")}</span>
          </label>
          {errors.cover && <p className="field-error" id="meditation-cover-error" role="alert">{t(errors.cover)}</p>}
          <p className="mt-2 text-sm text-[#68584d]" id="meditation-cover-hint">{t("coverHint")}</p>
          {reading && <p className="mt-1 text-sm" role="status">{t("imageReading")}</p>}
          {rejectedImage && <button className={`${buttonStyles("text")} mt-2`} onClick={() => setRejectedImage(undefined)} type="button">{t("discardCover")}</button>}
        </div>
      </div>
      <MeditationAudioFields draft={audioDraft} title={copy.title[language].trim() || t(meditation ? "edit" : "add")} />
      <div className="flex flex-wrap gap-2">
        <button className={buttonStyles()} disabled={busy} type="submit">{t(meditation ? "save" : "add")}</button>
        <button className={buttonStyles("secondary")} onClick={onCancel} type="button">{t("cancel")}</button>
      </div>
    </form>
  );
}
