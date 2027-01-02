import {renderReservationReceived} from "./reservation-received";

export const notificationKinds = ["reservation_received"] as const;
export type NotificationKind = (typeof notificationKinds)[number];

type Render = (audience: "customer" | "staff", locale: "en" | "sl", details: unknown) => {subject: string; text: string};

// F2 adds its kinds here, in the migration's kind constraint and in the enqueue trigger.
const templates: Record<NotificationKind, Render> = {
  reservation_received: renderReservationReceived,
};

export function renderNotification(kind: NotificationKind, ...input: Parameters<Render>) {
  return templates[kind](...input);
}
