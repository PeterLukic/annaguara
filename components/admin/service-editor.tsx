"use client";

import {ImagePlus} from "lucide-react";
import Image from "next/image";
import {useTranslations} from "next-intl";
import {useEffect, useRef, useState, type FormEvent} from "react";

import {buttonStyles} from "@/components/ui/button-styles";
import {SelectField} from "@/components/ui/select-field";
import type {DemoService, ServiceDraft} from "@/lib/demo/services";

const languages = {sl: "Slovenščina", en: "English"} as const;
const textFields = {name: 100, shortDescription: 300, fullDescription: 3000} as const;
const textFieldNames = Object.keys(textFields) as (keyof typeof textFields)[];
const imageTypes = ["image/jpeg", "image/png", "image/webp"];
const maxImageBytes = 5 * 1024 * 1024;
const emptyText = {sl: "", en: ""};
type TextFieldKey = `${keyof typeof textFields}-${keyof typeof languages}`;
type ImageError = "required" | "imageFormat" | "imageSize" | "imageRead";

async function imagePreview(file: File) {
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject();
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  const preview = new window.Image();
  preview.src = data;
  await preview.decode();
  return data;
}

export function ServiceEditor({service, serviceCount, onSave, onCancel}: {
  service?: DemoService;
  serviceCount: number;
  onSave: (service: ServiceDraft) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("ServiceManagement");
  const [copy, setCopy] = useState({
    name: service?.name ?? emptyText,
    shortDescription: service?.shortDescription ?? emptyText,
    fullDescription: service?.fullDescription ?? emptyText,
  });
  const [price, setPrice] = useState(service ? (service.priceCents / 100).toFixed(2) : "");
  const [duration, setDuration] = useState(service ? String(service.duration) : "");
  const [order, setOrder] = useState(service?.order ?? serviceCount + 1);
  const [active, setActive] = useState(service?.active ?? true);
  const [image, setImage] = useState(service?.image ?? "");
  const [reading, setReading] = useState(false);
  const [imageError, setImageError] = useState<ImageError>();
  const [errors, setErrors] = useState({text: [] as TextFieldKey[], price: false, duration: false});
  const title = useRef<HTMLHeadingElement>(null);
  const formError = useRef<HTMLParagraphElement>(null);
  const lastOrder = service ? serviceCount : serviceCount + 1;

  useEffect(() => {
    title.current?.focus();
  }, []);

  async function pickImage(file: File) {
    setImageError(undefined);
    if (!imageTypes.includes(file.type) || !file.size || file.size > maxImageBytes) {
      setImageError(!imageTypes.includes(file.type) ? "imageFormat" : file.size > maxImageBytes ? "imageSize" : "imageRead");
      return;
    }

    setReading(true);
    try {
      setImage(await imagePreview(file));
    } catch {
      setImageError("imageRead");
    } finally {
      setReading(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reading) return;

    const missing: TextFieldKey[] = [];
    const cleaned = {...copy};
    for (const field of textFieldNames) {
      cleaned[field] = {sl: copy[field].sl.trim(), en: copy[field].en.trim()};
      if (!cleaned[field].sl) missing.push(`${field}-sl`);
      if (!cleaned[field].en) missing.push(`${field}-en`);
    }
    const priceValid = /^\d{1,6}(?:[.,]\d{1,2})?$/.test(price.trim());
    const minutes = Number(duration);
    const durationValid = /^\d{1,4}$/.test(duration.trim()) && minutes > 0 && minutes <= 1440;
    setErrors({text: missing, price: !priceValid, duration: !durationValid});
    if (!image && !imageError) setImageError("required");
    if (missing.length || !priceValid || !durationValid || !image || imageError) {
      formError.current?.focus();
      return;
    }

    onSave({
      ...cleaned,
      priceCents: Math.round(Number(price.replace(",", ".")) * 100),
      duration: minutes,
      image,
      active,
      order,
    });
  }

  return (
    <form aria-labelledby="service-editor-title" className="demo-panel space-y-5" noValidate onSubmit={save}>
      <h2 className="font-serif text-2xl" id="service-editor-title" ref={title} tabIndex={-1}>{t(service ? "edit" : "add")}</h2>
      <p className="text-sm text-[#68584d]" ref={formError} tabIndex={-1}>{t("requiredFields")}</p>
      <div className="grid gap-4 md:grid-cols-2">
        {(["sl", "en"] as const).map((language) => (
          <fieldset className="min-w-0 space-y-3 rounded-xl border border-[#493426]/12 p-4" key={language}>
            <legend className="px-2 font-semibold" lang={language}>{languages[language]}</legend>
            {textFieldNames.map((field) => {
              const key = `${field}-${language}` as const;
              const invalid = errors.text.includes(key);
              const change = (value: string) => setCopy((current) => ({...current, [field]: {...current[field], [language]: value}}));
              const props = {"aria-describedby": invalid ? `${key}-error` : undefined, "aria-invalid": invalid, lang: language, required: true, maxLength: textFields[field], value: copy[field][language]};
              return (
                <label className="block" key={field}>
                  <span className="field-label">{t(field)}</span>
                  {field === "name"
                    ? <input {...props} className="field-input" onChange={(event) => change(event.target.value)} />
                    : <textarea {...props} className="field-input resize-y" onChange={(event) => change(event.target.value)} rows={field === "shortDescription" ? 2 : 4} />}
                  {invalid && <span className="field-error block" id={`${key}-error`}>{t("required")}</span>}
                </label>
              );
            })}
          </fieldset>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block min-w-0">
          <span className="field-label">{t("price")}</span>
          <input aria-describedby={errors.price ? "service-price-error" : undefined} aria-invalid={errors.price} className="field-input" inputMode="decimal" maxLength={14} onChange={(event) => setPrice(event.target.value)} required value={price} />
          {errors.price && <span className="field-error block" id="service-price-error">{t("priceError")}</span>}
        </label>
        <label className="block min-w-0">
          <span className="field-label">{t("duration")}</span>
          <input aria-describedby={errors.duration ? "service-duration-error" : undefined} aria-invalid={errors.duration} className="field-input" inputMode="numeric" maxLength={8} onChange={(event) => setDuration(event.target.value)} required value={duration} />
          {errors.duration && <span className="field-error block" id="service-duration-error">{t("durationError")}</span>}
        </label>
        <label className="block min-w-0">
          <span className="field-label">{t("order")}</span>
          <SelectField onChange={(event) => setOrder(Number(event.target.value))} value={order}>
            {Array.from({length: lastOrder}, (_, index) => <option key={index} value={index + 1}>{index + 1}</option>)}
          </SelectField>
        </label>
        <label className="block min-w-0">
          <span className="field-label">{t("status")}</span>
          <SelectField onChange={(event) => setActive(event.target.value === "active")} value={active ? "active" : "inactive"}>
            <option value="active">{t("active")}</option>
            <option value="inactive">{t("inactive")}</option>
          </SelectField>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#493426]/12 p-4">
        {image && (
          <div className="relative aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-xl bg-[#f3e5d2]">
            <Image alt={t("photoPreview")} className="object-cover" fill sizes="112px" src={image} unoptimized={image.startsWith("data:")} />
          </div>
        )}
        <div className="min-w-0">
          <label className="block cursor-pointer">
            <input accept={imageTypes.join(",")} aria-describedby={imageError ? "service-image-hint service-image-error" : "service-image-hint"} aria-invalid={!!imageError} className="peer sr-only" disabled={reading} onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void pickImage(file);
            }} type="file" />
            <span className={`${buttonStyles("secondary")} gap-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2`}><ImagePlus aria-hidden="true" size={17} />{t(image ? "replacePhoto" : "addPhoto")}</span>
          </label>
          <p className="mt-2 text-sm text-[#68584d]" id="service-image-hint">{t("imageHint")}</p>
          {reading && <p className="mt-1 text-sm" role="status">{t("imageReading")}</p>}
          {imageError && <p className="field-error" id="service-image-error" role="alert">{t(imageError)}</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className={buttonStyles()} disabled={reading} type="submit">{t(service ? "save" : "add")}</button>
        <button className={buttonStyles("secondary")} onClick={onCancel} type="button">{t("cancel")}</button>
      </div>
    </form>
  );
}
