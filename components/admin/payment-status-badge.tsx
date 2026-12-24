import {useTranslations} from "next-intl";
import type {PaymentStatus} from "@/lib/demo/payments";

const colors: Record<PaymentStatus, string> = {
  pending: "bg-[#f7ebd8] text-[#6d491f]",
  paid: "bg-[#e6ebdf] text-[#395136]",
  unpaid: "bg-[#f8e6df] text-[#842f22]",
  refunded: "bg-[#e1edf8] text-[#234e74]",
  cancelled: "bg-[#f0ece8] text-[#594b42]",
};

export function PaymentStatusBadge({status}: {status: PaymentStatus}) {
  const t = useTranslations("Payments");
  return <span className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${colors[status]}`}>{t(status)}</span>;
}
