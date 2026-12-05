import { z } from "zod";
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
});
export function normalizeApiBase(raw) {
  const trimmed = (raw || "http://localhost:5000/api/v1").trim().replace(/\/+$/, "");
  return trimmed.endsWith("/api/v1") ? trimmed : `${trimmed}/api/v1`;
}

export function normalizeSiteUrl(raw) {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (!trimmed) {
    return "http://localhost:3000";
  }
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const cleaned = withScheme.replace(/\/+$/, "");
  try {
    new URL(cleaned);
    return cleaned;
  } catch {
    return "http://localhost:3000";
  }
}

export const API_BASE = normalizeApiBase(process.env.NEXT_PUBLIC_API_URL);
export const API_ORIGIN = API_BASE.replace(/\/api\/v1$/, "");

export const env = publicEnvSchema.parse({
  NEXT_PUBLIC_SITE_URL: normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL),
});
