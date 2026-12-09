export const catalogImageTypes = ["image/jpeg", "image/png", "image/webp"];
export const maxCatalogImageBytes = 5 * 1024 * 1024;
export type CatalogImageError = "imageFormat" | "imageSize" | "imageRead";

export function parseCatalogPrice(value: string) {
  const trimmed = value.trim();
  return /^\d{1,6}(?:[.,]\d{1,2})?$/.test(trimmed) ? Math.round(Number(trimmed.replace(",", ".")) * 100) : NaN;
}

export function parseCatalogDuration(value: string) {
  const trimmed = value.trim();
  return /^\d{1,4}$/.test(trimmed) ? Number(trimmed) : NaN;
}

export function isCatalogPrice(priceCents: number) {
  return Number.isInteger(priceCents) && priceCents >= 0 && priceCents <= 99_999_999;
}

export function isCatalogDuration(minutes: number) {
  return Number.isInteger(minutes) && minutes >= 1 && minutes <= 1440;
}

export function catalogImageDataError(image: string): CatalogImageError | undefined {
  const separator = image.indexOf(",");
  if (separator < 0 || !catalogImageTypes.some((type) => image.startsWith(`data:${type};base64,`))) return "imageFormat";
  const encodedLength = image.length - separator - 1;
  if (!encodedLength) return "imageRead";
  if (encodedLength > Math.ceil(maxCatalogImageBytes / 3) * 4) return "imageSize";
}

export async function readCatalogImagePreview(file: File): Promise<{src: string} | {error: CatalogImageError}> {
  if (!catalogImageTypes.includes(file.type)) return {error: "imageFormat"};
  if (file.size > maxCatalogImageBytes) return {error: "imageSize"};

  try {
    const src = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject();
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const preview = new window.Image();
    preview.src = src;
    await preview.decode();
    return {src};
  } catch {
    return {error: "imageRead"};
  }
}
