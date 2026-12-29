import type {ServiceDraft} from "@/lib/demo/services";

type ServiceTarget = {slug: string; version: string};
export type CatalogCommand =
  | {operation: "create"; slug: string; draft: ServiceDraft}
  | ({operation: "save"; draft: ServiceDraft} & ServiceTarget)
  | ({operation: "status"; active: boolean} & ServiceTarget)
  | ({operation: "move"; order: number} & ServiceTarget)
  | ({operation: "archive"} & ServiceTarget);
export type CatalogResult = "ok" | "stale" | "failed";
