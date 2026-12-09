import {z} from "zod";

import type {Meditation} from "@/lib/meditations";

export const meditationCheckoutSchema = z.object({
  email: z.string().trim().pipe(z.email().max(254)),
  accepted: z.literal(true),
});

export type MeditationSale = {
  reference: string;
  meditationId: string;
  title: Meditation["title"];
  email: string;
  purchasedAt: number;
  priceCents: number;
  status: "paid" | "refunded";
};

export function meditationSalesSummary(sales: MeditationSale[]) {
  const paid = sales.filter((sale) => sale.status === "paid");
  return {
    sales: sales.length,
    revenueCents: paid.reduce((total, sale) => total + sale.priceCents, 0),
    purchased: new Set(paid.map((sale) => sale.meditationId)).size,
    refunded: sales.length - paid.length,
  };
}
