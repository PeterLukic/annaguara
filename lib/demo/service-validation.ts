import {routing} from "@/i18n/routing";
import {seedServices, type ServiceDraft} from "@/lib/demo/services";

export const serviceTextFields = ["name", "shortDescription", "fullDescription"] as const;
export const serviceTextLimits = {name: 100, shortDescription: 300, fullDescription: 3000};
export const serviceImageTypes = ["image/jpeg", "image/png", "image/webp"];
export const maxServiceImageBytes = 5 * 1024 * 1024;
export const defaultServiceImage = "/images/annaguara-hero.png";

type TextField = `${(typeof serviceTextFields)[number]}-${(typeof routing.locales)[number]}`;
export type ServiceField = TextField | "price" | "duration" | "image";
export type ServiceImageError = "imageFormat" | "imageSize" | "imageRead";
type ServiceError = ServiceImageError | "required" | "textTooLong" | "priceError" | "durationError";

export function parseServicePrice(value: string) {
  const trimmed = value.trim();
  return /^\d{1,6}(?:[.,]\d{1,2})?$/.test(trimmed) ? Math.round(Number(trimmed.replace(",", ".")) * 100) : NaN;
}

export function parseServiceDuration(value: string) {
  const trimmed = value.trim();
  return /^\d{1,4}$/.test(trimmed) ? Number(trimmed) : NaN;
}

function serviceImageError(image: string): ServiceImageError | undefined {
  if (image === defaultServiceImage || seedServices.some((service) => image === service.image)) return;
  const separator = image.indexOf(",");
  if (separator < 0 || !serviceImageTypes.some((type) => image.startsWith(`data:${type};base64,`))) return "imageFormat";
  const encodedLength = image.length - separator - 1;
  if (!encodedLength) return "imageRead";
  if (encodedLength > Math.ceil(maxServiceImageBytes / 3) * 4) return "imageSize";
}

export function validateServiceDraft(draft: ServiceDraft) {
  const errors: Partial<Record<ServiceField, ServiceError>> = {};

  for (const field of serviceTextFields) {
    for (const language of routing.locales) {
      const value = draft[field]?.[language]?.trim();
      if (!value) errors[`${field}-${language}`] = "required";
      else if (value.length > serviceTextLimits[field]) errors[`${field}-${language}`] = "textTooLong";
    }
  }

  if (!Number.isInteger(draft.priceCents) || draft.priceCents < 0 || draft.priceCents > 99_999_999) errors.price = "priceError";
  if (!Number.isInteger(draft.duration) || draft.duration < 1 || draft.duration > 1440) errors.duration = "durationError";

  const image = draft.image?.trim();
  const imageError = image && serviceImageError(image);
  if (imageError) errors.image = imageError;

  return errors;
}
