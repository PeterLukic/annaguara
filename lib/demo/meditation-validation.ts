import {routing, type AppLocale} from "@/i18n/routing";
import {catalogImageDataError, isCatalogDuration, isCatalogPrice, type CatalogImageError} from "@/lib/demo/catalog-fields";
import {meditationAudioFileError, type MeditationAudioError} from "@/lib/demo/meditation-audio";
import {defaultMeditationCover, demoMeditations} from "@/lib/demo/meditations";
import {meditationAudioKinds, type MeditationAudioKind, type MeditationDraft} from "@/lib/meditations";

export const meditationTextFields = ["title", "description", "category"] as const;
export const meditationTextLimits = {title: 100, description: 500, category: 60};

type TextField = `${(typeof meditationTextFields)[number]}-${AppLocale}`;
export type MeditationField = TextField | "price" | "duration" | "cover" | "order" | "status" | `${MeditationAudioKind}Audio`;
type ValidationError = CatalogImageError | MeditationAudioError | "required" | "textTooLong" | "priceError" | "durationError" | "orderError" | "statusError";

export function validateMeditationDraft(draft: MeditationDraft, lastOrder: number) {
  const errors: Partial<Record<MeditationField, ValidationError>> = {};

  for (const field of meditationTextFields) {
    for (const language of routing.locales) {
      const value = draft[field]?.[language]?.trim();
      if (!value) errors[`${field}-${language}`] = "required";
      else if (value.length > meditationTextLimits[field]) errors[`${field}-${language}`] = "textTooLong";
    }
  }

  if (!isCatalogPrice(draft.priceCents)) errors.price = "priceError";
  if (!isCatalogDuration(draft.durationMinutes)) errors.duration = "durationError";
  if (typeof draft.active !== "boolean") errors.status = "statusError";
  if (!Number.isInteger(draft.displayOrder) || draft.displayOrder < 1 || draft.displayOrder > lastOrder) errors.order = "orderError";

  if (draft.cover) {
    const {src} = draft.cover;
    const isLocalCover = src === defaultMeditationCover.src || demoMeditations.some((item) => item.cover.src === src);
    const coverError = isLocalCover ? undefined : catalogImageDataError(src);
    if (coverError) errors.cover = coverError;
  }

  for (const kind of meditationAudioKinds) {
    const recording = draft.audio?.[kind];
    const audioError = recording && meditationAudioFileError(recording.file);
    if (audioError) errors[`${kind}Audio`] = audioError;
  }

  return errors;
}
