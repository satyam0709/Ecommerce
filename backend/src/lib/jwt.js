import { createHmac, timingSafeEqual } from "node:crypto";
function base64Url(input) {
  return Buffer.from(input).toString("base64url");
}
export function signJwt(payload, secret, ttl) {
  const now = Math.floor(Date.now() / 1000);
  const body = {
    ...payload,
    iat: now,
    exp: now + parseTtl(ttl),
  };
  const header = base64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const claims = base64Url(JSON.stringify(body));
  const signature = createHmac("sha256", secret).update(`${header}.${claims}`).digest("base64url");
  return `${header}.${claims}.${signature}`;
}
export function verifyJwt(token, secret) {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new Error("Malformed token");
  }
  const [header, claims, signature] = parts;
  let expected;
  let received;
  try {
    expected = createHmac("sha256", secret).update(`${header}.${claims}`).digest();
    received = Buffer.from(signature, "base64url");
  } catch {
    throw new Error("Malformed token");
  }
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    throw new Error("Invalid token signature");
  }
  let parsed;
  try {
    parsed = JSON.parse(Buffer.from(claims, "base64url").toString("utf8"));
  } catch {
    throw new Error("Malformed token payload");
  }
  if (typeof parsed.exp !== "number" || parsed.exp < Math.floor(Date.now() / 1000)) {
    throw new Error("Token expired");
  }
  return parsed;
}
export function parseTtl(ttl) {
  const match = /^(\d+)(s|m|h|d)$/i.exec(ttl.trim());
  if (!match) {
    return 900;
  }
  const amount = Number(match[1]);
  const unit = match[2]?.toLowerCase();
  const multipliers = {
    s: 1,
    m: 60,
    h: 3600,
    d: 86_400,
  };
  return amount * (multipliers[unit ?? "s"] ?? 1);
}
