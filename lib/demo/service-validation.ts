import {routing} from "@/i18n/routing";
import {catalogImageDataError, isCatalogDuration, isCatalogPrice, type CatalogImageError} from "@/lib/demo/catalog-fields";
import {seedServices, type ServiceDraft} from "@/lib/demo/services";

export const serviceTextFields = ["name", "shortDescription", "fullDescription"] as const;
export const serviceTextLimits = {name: 100, shortDescription: 300, fullDescription: 3000};
export const defaultServiceImage = "/images/annaguara-hero.png";

type TextField = `${(typeof serviceTextFields)[number]}-${(typeof routing.locales)[number]}`;
export type ServiceField = TextField | "price" | "duration" | "image";
type ServiceError = CatalogImageError | "required" | "textTooLong" | "priceError" | "durationError";

export function validateServiceDraft(draft: ServiceDraft) {
  const errors: Partial<Record<ServiceField, ServiceError>> = {};

  for (const field of serviceTextFields) {
    for (const language of routing.locales) {
      const value = draft[field]?.[language]?.trim();
      if (!value) errors[`${field}-${language}`] = "required";
      else if (value.length > serviceTextLimits[field]) errors[`${field}-${language}`] = "textTooLong";
    }
  }

  if (!isCatalogPrice(draft.priceCents)) errors.price = "priceError";
  if (!isCatalogDuration(draft.duration)) errors.duration = "durationError";

  const image = draft.image?.trim();
  if (image && image !== defaultServiceImage && !seedServices.some((service) => image === service.image)) {
    const imageError = catalogImageDataError(image);
    if (imageError) errors.image = imageError;
  }

  return errors;
}
