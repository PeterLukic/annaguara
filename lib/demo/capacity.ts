import type {DemoService, ServiceType} from "@/lib/demo/services";

export const maxCapacity = 1000;

export function parseCapacity(value: string) {
  return /^\d+$/.test(value.trim()) ? Number(value) : NaN;
}

export function validCapacity(type: ServiceType, capacity: number) {
  return Number.isInteger(capacity) && capacity >= 1
    && (type === "individual" ? capacity === 1 : type === "group" && capacity <= maxCapacity);
}

export function validParticipantCount(type: ServiceType, count: number, availablePlaces: number) {
  return validCapacity(type, count) && count <= availablePlaces;
}

export function bookingPrice(service: DemoService, participantCount: number) {
  const {priceCents: unitPriceCents, pricingMode} = service;
  const totalPriceCents = pricingMode === "perParticipant" ? unitPriceCents * participantCount : unitPriceCents;
  return {unitPriceCents, totalPriceCents, pricingMode};
}
