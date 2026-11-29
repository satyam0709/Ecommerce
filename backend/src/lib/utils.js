export function slugify(value) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}
export function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
export function generateOrderNumber() {
  const date = new Date();
  const stamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
  const random = Math.floor(Math.random() * 1_000_000)
    .toString()
    .padStart(6, "0");
  return `LL${stamp}${random}`;
}
export function generateToken(bytes = 24) {
  // Lazy import keeps this module usable in synchronous contexts.
  return (
    globalThis.crypto.randomUUID().replace(/-/g, "") +
    Math.random().toString(36).slice(2, 10) +
    bytes
  );
}
export function parseBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }
  return String(value).toLowerCase() === "true" || value === "1";
}
