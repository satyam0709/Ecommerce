import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import { verifyJwt, signJwt } from "../lib/jwt.js";

export function issueGuestOrderToken(order) {
  return signJwt(
    {
      sub: String(order._id),
      orderNumber: order.orderNumber,
      type: "guest-order",
      jti: randomUUID(),
    },
    env.JWT_SECRET,
    "30d",
  );
}

export function verifyGuestOrderToken(token, order) {
  if (!token || !order) {
    return false;
  }
  try {
    const claims = verifyJwt(token, env.JWT_SECRET);
    return (
      claims.type === "guest-order" &&
      claims.sub === String(order._id) &&
      claims.orderNumber === order.orderNumber
    );
  } catch {
    return false;
  }
}
