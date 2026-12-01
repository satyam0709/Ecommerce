import { AppError } from "../lib/AppError.js";

export const ORDER_TRANSITIONS = Object.freeze({
  "Order Placed": ["Order Confirmed", "Cancelled", "Refunded"],
  "Order Confirmed": ["Processing", "Cancelled", "Refunded"],
  Processing: ["Packed", "Cancelled", "Refunded"],
  Packed: ["Shipped", "Cancelled", "Refunded"],
  Shipped: ["Out for Delivery", "Refunded"],
  "Out for Delivery": ["Delivered", "Refunded"],
  Delivered: ["Return Requested", "Refunded"],
  "Return Requested": ["Refunded"],
  Cancelled: ["Refunded"],
  Refunded: [],
});

export function assertOrderTransition(currentStatus, nextStatus) {
  if (currentStatus !== nextStatus && !ORDER_TRANSITIONS[currentStatus]?.includes(nextStatus)) {
    throw AppError.conflict(`Order cannot transition from ${currentStatus} to ${nextStatus}`);
  }
}
