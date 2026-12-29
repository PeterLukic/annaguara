"use client";

import {useAdminGuard} from "./use-admin-guard";
import {getBrowserClient} from "@/lib/supabase/browser";
import {serviceImageBucket, serviceImagePrefix, isStoredServiceImage, serviceImageSource} from "@/lib/services/images";
import {ImagePlus} from "lucide-react";
import Image from "next/image";
import {useLocale, useTranslations} from "next-intl";
import {useEffect, useRef, useState, type FormEvent} from "react";

import {buttonStyles} from "@/components/ui/button-styles";
import {useDemo} from "@/components/demo/demo-provider";
import {SelectField} from "@/components/ui/select-field";
import {maxCapacity, parseCapacity} from "@/lib/demo/capacity";
import {
  catalogImageTypes, parseCatalogDuration, parseCatalogPrice, readCatalogImagePreview, type CatalogImageError,
} from "@/lib/demo/catalog-fields";
import {serviceTextFields, serviceTextLimits, validateServiceDraft, type ServiceField} from "@/lib/demo/service-validation";
import type {DemoService, ParticipantTerm, PricingMode, ServiceDraft, ServiceType} from "@/lib/demo/services";
import {appointmentRange, displayDate, type AppointmentConflict} from "@/lib/demo/data";

const languages = {sl: "Slovenščina", en: "English"} as const;
const emptyText = {sl: "", en: ""};

export function ServiceEditor({service, serviceCount, onSave, onCancel}: {
  service?: DemoService;
  serviceCount: number;
  onSave: (service: ServiceDraft) => Promise<boolean>;
  onCancel: () => void;
}) {
  const t = useTranslations("ServiceManagement");
  const capacityText = useTranslations("Capacity");
  const locale = useLocale();
  const verifyStaff = useAdminGuard();
  const {checkServiceDuration, serviceInUse, persistentServices} = useDemo();
  const typeLocked = service && serviceInUse(service.id);
  const [serviceType, setServiceType] = useState<ServiceType>(service?.serviceType ?? "individual");
  const group = serviceType === "group";
  const [capacity, setCapacity] = useState(service?.serviceType === "group" ? String(service.defaultCapacity) : "");
  const [pricingMode, setPricingMode] = useState<PricingMode>(service?.serviceType === "group" ? service.pricingMode : "perParticipant");
  const [term, setTerm] = useState<ParticipantTerm>(service?.participantTerm ?? "participants");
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
  const [upload, setUpload] = useState<File>();
  const saving = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [reading, setReading] = useState(false);
  const [imageError, setImageError] = useState<CatalogImageError>();
  const [saveFailure, setSaveFailure] = useState<{uploadFailed?: boolean; conflict?: AppointmentConflict}>();
  const form = useRef<HTMLFormElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const formError = useRef<HTMLParagraphElement>(null);
  const lastOrder = service ? serviceCount : serviceCount + 1;
  const draft: ServiceDraft = {
    ...copy, priceCents: parseCatalogPrice(price), duration: parseCatalogDuration(duration), image, active, order,
    serviceType, defaultCapacity: group ? parseCapacity(capacity) : 1,
    pricingMode: group ? pricingMode : "perBooking", participantTerm: group ? term : "participants",
  };
  const errors = validateServiceDraft(draft);
  if (!price.trim()) errors.price = "required";
  if (!duration.trim()) errors.duration = "required";
  if (imageError) errors.image = imageError;
  const invalid = Object.keys(errors).length > 0;
  const showFormError = saveFailure && (invalid || saveFailure.conflict || saveFailure.uploadFailed);

  function fieldError(field: ServiceField) {
    return saveFailure ? errors[field] : undefined;
  }
  const priceError = fieldError("price");
  const durationError = fieldError("duration");
  const capacityError = fieldError("defaultCapacity");

  useEffect(() => {
    title.current?.focus();
  }, []);

  useEffect(() => {
    if (!saveFailure) return;
    const firstInvalid = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    const target = firstInvalid ?? formError.current;
    target?.focus({preventScroll: true});
    (target?.closest("label") ?? target)?.scrollIntoView({block: "center"});
  }, [saveFailure]);

  async function pickImage(file: File) {
    setImageError(undefined);
    setReading(true);
    const result = await readCatalogImagePreview(file);
    if ("error" in result) setImageError(result.error);
    else {
      setImage(result.src);
      setUpload(file);
    }
    setReading(false);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reading || saving.current) return;
    if (invalid) {
      setSaveFailure({});
      return;
    }
    saving.current = true;
    setSubmitting(true);
    try {
      const conflict = service && draft.duration !== service.duration ? checkServiceDuration(service.id, draft.duration) : undefined;
      if (conflict) {
        setSaveFailure({conflict});
        return;
      }
      let imageToSave = draft.image;
      if (persistentServices && upload) {
        if (!await verifyStaff()) return;
        const client = getBrowserClient();
        if (!client) throw new Error("Missing storage configuration");
        const extension = upload.type === "image/jpeg" ? "jpg" : upload.type === "image/png" ? "png" : "webp";
        const key = `${crypto.randomUUID()}.${extension}`;
        const {error} = await client.storage.from(serviceImageBucket).upload(key, upload, {upsert: false});
        if (error) throw new Error("Image upload failed");
        imageToSave = serviceImagePrefix + key;
        setImage(imageToSave);
        setUpload(undefined);
      }
      await onSave({...draft, image: imageToSave});
    } catch {
      setSaveFailure({uploadFailed: true});
    } finally {
      saving.current = false;
      setSubmitting(false);
    }
  }

  const conflict = saveFailure?.conflict?.appointment;

  return (
    <form aria-labelledby="service-editor-title" className="demo-panel space-y-5" noValidate onSubmit={save} ref={form}>
      <fieldset className="min-w-0 space-y-5" disabled={submitting}>
      <h2 className="font-serif text-2xl" id="service-editor-title" ref={title} tabIndex={-1}>{t(service ? "edit" : "add")}</h2>
      <p className="text-sm text-[#68584d]">{t("requiredFields")}</p>
      {showFormError && <p className="rounded-xl bg-[#f8e6df] px-4 py-3 text-sm text-[#842f22]" ref={formError} role="alert" tabIndex={-1}>{conflict ? t("durationConflict", {
        service: conflict.serviceName[locale === "sl" ? "sl" : "en"],
        date: displayDate(conflict.date, locale), range: appointmentRange(conflict, locale),
      }) : t(saveFailure.uploadFailed ? "uploadFailed" : "saveError")}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {(["sl", "en"] as const).map((language) => (
          <fieldset className="min-w-0 space-y-3 rounded-xl border border-[#493426]/12 p-4" key={language}>
            <legend className="px-2 font-semibold" lang={language}>{languages[language]}</legend>
            {serviceTextFields.map((field) => {
              const key = `${field}-${language}` as const;
              const error = fieldError(key);
              const change = (value: string) => setCopy((current) => ({...current, [field]: {...current[field], [language]: value}}));
              const props = {"aria-describedby": error ? `${key}-error` : undefined, "aria-invalid": !!error, lang: language, required: true, maxLength: serviceTextLimits[field], value: copy[field][language]};
              return (
                <label className="block" key={field}>
                  <span className="field-label">{t(field)} <span aria-hidden="true">*</span></span>
                  {field === "name"
                    ? <input {...props} className="field-input" onChange={(event) => change(event.target.value)} />
                    : <textarea {...props} className="field-input resize-y" onChange={(event) => change(event.target.value)} rows={field === "shortDescription" ? 2 : 4} />}
                  {error && <span className="field-error block" id={`${key}-error`}>{t(error)}</span>}
                </label>
              );
            })}
          </fieldset>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block min-w-0">
          <span className="field-label">{t("serviceType")} <span aria-hidden="true">*</span></span>
          <SelectField disabled={typeLocked} onChange={(event) => setServiceType(event.target.value === "group" ? "group" : "individual")} required value={serviceType}>
            <option value="individual">{t("individual")}</option>
            <option value="group">{t("group")}</option>
          </SelectField>
          {typeLocked && <span className="mt-1 block text-sm text-[#68584d]">{t("typeLocked")}</span>}
        </label>
        <label className="block min-w-0">
          <span className="field-label">{t("defaultCapacity")} <span aria-hidden="true">*</span></span>
          <input aria-describedby={capacityError ? "service-capacity-error" : undefined} aria-invalid={!!capacityError} className="field-input disabled:bg-[#f3eee6]" disabled={!group} inputMode="numeric" onChange={(event) => setCapacity(event.target.value)} required value={group ? capacity : "1"} />
          {capacityError && <span className="field-error block" id="service-capacity-error">{t(capacityError, {max: maxCapacity})}</span>}
          {group && <span className="mt-1 block text-sm text-[#68584d]">{t("capacityHint")}</span>}
        </label>
        {group && <>
          <label className="block min-w-0">
            <span className="field-label">{t("pricingMode")} <span aria-hidden="true">*</span></span>
            <SelectField onChange={(event) => setPricingMode(event.target.value === "perBooking" ? "perBooking" : "perParticipant")} required value={pricingMode}>
              <option value="perParticipant">{capacityText("perParticipant")}</option>
              <option value="perBooking">{capacityText("perBooking")}</option>
            </SelectField>
            <span className="mt-1 block text-sm text-[#68584d]">{t(`${pricingMode}Hint`)}</span>
          </label>
          <label className="block min-w-0">
            <span className="field-label">{t("participantTerm")}</span>
            <SelectField onChange={(event) => setTerm(event.target.value === "children" ? "children" : "participants")} value={term}>
              <option value="participants">{capacityText("participants")}</option>
              <option value="children">{capacityText("children")}</option>
            </SelectField>
          </label>
        </>}
        <label className="block min-w-0">
          <span className="field-label">{t("price")} <span aria-hidden="true">*</span></span>
          <input aria-describedby={priceError ? "service-price-error" : undefined} aria-invalid={!!priceError} className="field-input" inputMode="decimal" maxLength={14} onChange={(event) => setPrice(event.target.value)} required value={price} />
          {priceError && <span className="field-error block" id="service-price-error">{t(priceError)}</span>}
        </label>
        <label className="block min-w-0">
          <span className="field-label">{t("duration")} <span aria-hidden="true">*</span></span>
          <input aria-describedby={durationError ? "service-duration-error" : undefined} aria-invalid={!!durationError} className="field-input" inputMode="numeric" maxLength={8} onChange={(event) => setDuration(event.target.value)} required value={duration} />
          {durationError && <span className="field-error block" id="service-duration-error">{t(durationError)}</span>}
        </label>
        <label className="block min-w-0">
          <span className="field-label">{t("order")} <span className="font-normal">({t("optional")})</span></span>
          <SelectField onChange={(event) => setOrder(Number(event.target.value))} value={order}>
            {Array.from({length: lastOrder}, (_, index) => <option key={index} value={index + 1}>{index + 1}</option>)}
          </SelectField>
        </label>
        <label className="block min-w-0">
          <span className="field-label">{t("status")} <span className="font-normal">({t("optional")})</span></span>
          <SelectField onChange={(event) => setActive(event.target.value === "active")} value={active ? "active" : "inactive"}>
            <option value="active">{t("active")}</option>
            <option value="inactive">{t("inactive")}</option>
          </SelectField>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#493426]/12 p-4">
        {image && (
          <div className="relative aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-xl bg-[#f3e5d2]">
            <Image alt={t("photoPreview")} className="object-cover" fill sizes="112px" src={serviceImageSource(image)} unoptimized={image.startsWith("data:") || isStoredServiceImage(image)} />
          </div>
        )}
        <div className="min-w-0">
          <label className="block cursor-pointer">
            <span className="field-label">{t("photo")} <span className="font-normal">({t("optional")})</span></span>
            <input accept={catalogImageTypes.join(",")} aria-describedby={errors.image ? "service-image-hint service-image-error" : "service-image-hint"} aria-invalid={!!errors.image} className="peer sr-only" disabled={reading} onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void pickImage(file);
            }} type="file" />
            <span className={`${buttonStyles("secondary")} gap-2 peer-aria-invalid:border-[#9c3d2c] peer-aria-invalid:hover:border-[#9c3d2c] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2`}><ImagePlus aria-hidden="true" size={17} />{t(image ? "replacePhoto" : "addPhoto")}</span>
          </label>
          {errors.image && <p className="field-error" id="service-image-error" role="alert">{t(errors.image)}</p>}
          <p className="mt-2 text-sm text-[#68584d]" id="service-image-hint">{t("imageHint")}</p>
          {reading && <p className="mt-1 text-sm" role="status">{t("imageReading")}</p>}
          {imageError && <button className={`${buttonStyles("text")} mt-2`} onClick={() => setImageError(undefined)} type="button">{t("discardPhoto")}</button>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className={buttonStyles()} disabled={reading} type="submit">{t(submitting ? "saving" : service ? "save" : "add")}</button>
        <button className={buttonStyles("secondary")} onClick={onCancel} type="button">{t("cancel")}</button>
      </div>
      </fieldset>
    </form>
  );
}
