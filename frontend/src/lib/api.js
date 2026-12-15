import { API_BASE } from "@/lib/env";
import { notifyStorefrontSync } from "@/lib/realtime";

export { API_BASE };

const REFRESH_KEY = "ll_refresh_token";
const LEGACY_TOKEN_KEY = "ll_access_token";
const SESSION_REMEMBER_KEY = "ll_session_remember";
const SESSION_HINT_COOKIE = "ll_has_session";
const ADMIN_HINT_COOKIE = "ll_admin_hint";
export const SESSION_KEY = "ll_session_id";
let accessToken = null;
let refreshInFlight = null;
let authGeneration = 0;

export function getAccessToken() {
  return accessToken;
}

export function getRefreshToken() {
  if (typeof window === "undefined") {
    return null;
  }
  return window.localStorage.getItem(REFRESH_KEY) ?? window.sessionStorage.getItem(REFRESH_KEY);
}

export function setTokens(access, refresh, rememberMe = false) {
  if (typeof window === "undefined") {
    return;
  }
  authGeneration += 1;
  accessToken = access ?? null;
  window.localStorage.removeItem(LEGACY_TOKEN_KEY);
  window.sessionStorage.removeItem(LEGACY_TOKEN_KEY);
  const storage = rememberMe ? window.localStorage : window.sessionStorage;
  const otherStorage = rememberMe ? window.sessionStorage : window.localStorage;
  otherStorage.removeItem(SESSION_REMEMBER_KEY);
  storage.setItem(SESSION_REMEMBER_KEY, "1");
  otherStorage.removeItem(REFRESH_KEY);
  if (refresh) {
    storage.setItem(REFRESH_KEY, refresh);
  } else {
    storage.removeItem(REFRESH_KEY);
  }
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  const maxAge = rememberMe ? "; Max-Age=2592000" : "";
  document.cookie = `${SESSION_HINT_COOKIE}=1; Path=/; SameSite=Lax${maxAge}${secure}`;
  window.dispatchEvent(new CustomEvent("ll-auth-changed", { detail: { token: accessToken } }));
}

export function clearTokens() {
  if (typeof window === "undefined") {
    return;
  }
  authGeneration += 1;
  accessToken = null;
  window.localStorage.removeItem(LEGACY_TOKEN_KEY);
  window.dispatchEvent(new CustomEvent("ll-auth-changed", { detail: { token: null } }));
  window.localStorage.removeItem(REFRESH_KEY);
  window.localStorage.removeItem(SESSION_REMEMBER_KEY);
  window.sessionStorage.removeItem(LEGACY_TOKEN_KEY);
  window.sessionStorage.removeItem(REFRESH_KEY);
  window.sessionStorage.removeItem(SESSION_REMEMBER_KEY);
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${SESSION_HINT_COOKIE}=; Path=/; SameSite=Lax; Max-Age=0${secure}`;
  setAdminRouteHint(false);
}

export function setAdminRouteHint(isAdmin) {
  if (typeof window === "undefined") {
    return;
  }
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = isAdmin
    ? `${ADMIN_HINT_COOKIE}=1; Path=/; SameSite=Lax; Max-Age=2592000${secure}`
    : `${ADMIN_HINT_COOKIE}=; Path=/; SameSite=Lax; Max-Age=0${secure}`;
}

export function hasSessionCredential() {
  if (typeof window === "undefined") {
    return false;
  }
  const hasCookieHint = document.cookie
    .split(";")
    .some((part) => {
      const trimmed = part.trim();
      return trimmed === `${SESSION_HINT_COOKIE}=1` || trimmed === `${ADMIN_HINT_COOKIE}=1`;
    });
  return Boolean(
    hasCookieHint ||
    window.localStorage.getItem(REFRESH_KEY) ||
    window.sessionStorage.getItem(REFRESH_KEY) ||
    window.localStorage.getItem(SESSION_REMEMBER_KEY) ||
    window.sessionStorage.getItem(SESSION_REMEMBER_KEY),
  );
}

export function getSessionId() {
  if (typeof window === "undefined") {
    return "server";
  }
  let id = window.localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    window.localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

export class ApiError extends Error {
  constructor(message, status, code, details) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const AUTH_ENTRY_PATHS = new Set([
  "/auth/login",
  "/auth/admin/login",
  "/auth/register",
  "/auth/google",
  "/auth/refresh",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/verify-email",
  "/auth/resend-otp",
]);

async function refreshAccessToken() {
  if (!refreshInFlight) {
    const requestRefresh = async () => {
      const generation = authGeneration;
      const refreshToken = getRefreshToken();
      const rememberMe =
        typeof window !== "undefined" && window.localStorage.getItem(SESSION_REMEMBER_KEY) === "1";
      const response = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-session-id": getSessionId() },
        body: JSON.stringify(refreshToken ? { refreshToken } : {}),
        credentials: "include",
      });
      const payload = await response.json();
      if (generation !== authGeneration) {
        return null;
      }
      if (!response.ok || !payload.success) {
        clearTokens();
        return null;
      }
      setTokens(payload.data.accessToken, payload.data.refreshToken, rememberMe);
      return payload.data.accessToken;
    };
    const lockManager = typeof navigator === "undefined" ? null : navigator.locks;
    const operation = lockManager
      ? lockManager.request("loomline-auth-refresh", requestRefresh)
      : requestRefresh();
    refreshInFlight = operation
      .catch(() => {
        clearTokens();
        return null;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

export async function api(path, options = {}) {
  const { auth = true, raw = false, body, headers, ...rest } = options;
  const requestHeaders = new Headers(headers);
  if (!raw) {
    requestHeaders.set("content-type", "application/json");
  }
  requestHeaders.set("x-session-id", getSessionId());
  let token = getAccessToken();
  if (auth && token) {
    requestHeaders.set("authorization", `Bearer ${token}`);
  }

  const request = () =>
    fetch(`${API_BASE}${path}`, {
      ...rest,
      cache: rest.cache ?? "no-store",
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "include",
    });
  let response = await request();
  if (response.status === 401 && auth && !AUTH_ENTRY_PATHS.has(path)) {
    token = await refreshAccessToken();
    if (token) {
      requestHeaders.set("authorization", `Bearer ${token}`);
      response = await request();
    }
  }

  if (raw) {
    if (!response.ok) {
      throw new ApiError("Download failed", response.status, "DOWNLOAD_FAILED");
    }
    return response.blob();
  }

  const payload = await response.json();
  if (!response.ok || !payload.success) {
    if (response.status === 401 && typeof window !== "undefined") {
      clearTokens();
    }
    throw new ApiError(
      payload.message ?? "Request failed",
      response.status,
      payload.code ?? "REQUEST_FAILED",
      payload.errors,
    );
  }
  const method = String(rest.method ?? "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    notifyStorefrontSync(path);
  }
  return payload.data;
}

export const apiGet = (path, options) => api(path, { ...options, method: "GET" });

export const apiPost = (path, body, options) => api(path, { ...options, method: "POST", body });

export const apiPatch = (path, body, options) => api(path, { ...options, method: "PATCH", body });

export const apiDelete = (path, body, options) => api(path, { ...options, method: "DELETE", body });

export async function apiList(path, options = {}) {
  const { auth = true, body, headers, ...rest } = options;
  const requestHeaders = new Headers(headers);
  requestHeaders.set("content-type", "application/json");
  requestHeaders.set("x-session-id", getSessionId());
  let token = getAccessToken();
  if (auth && token) {
    requestHeaders.set("authorization", `Bearer ${token}`);
  }
  const request = () =>
    fetch(`${API_BASE}${path}`, {
      ...rest,
      cache: rest.cache ?? "no-store",
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "include",
    });
  let response = await request();
  if (response.status === 401 && auth && !AUTH_ENTRY_PATHS.has(path)) {
    token = await refreshAccessToken();
    if (token) {
      requestHeaders.set("authorization", `Bearer ${token}`);
      response = await request();
    }
  }
  const payload = await response.json();
  if (!response.ok || !payload.success) {
    if (response.status === 401) {
      clearTokens();
    }
    throw new ApiError(
      payload.message ?? "Request failed",
      response.status,
      payload.code ?? "REQUEST_FAILED",
      payload.errors,
    );
  }
  const pagination = payload.meta?.pagination;
  const items = payload.data ?? [];
  return {
    items,
    total: pagination?.total ?? items.length,
    page: pagination?.page ?? 1,
    totalPages: pagination?.totalPages ?? 1,
  };
}

export function errorMessage(error) {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Something went wrong";
}

export function listFrom(data, total) {
  if (Array.isArray(data)) {
    return { items: data, total: total ?? data.length, page: 1, totalPages: 1 };
  }
  const items = data?.items ?? [];
  const meta = data?.meta;
  return {
    items,
    total: total ?? meta?.pagination?.total ?? items.length,
    page: meta?.pagination?.page ?? 1,
    totalPages: meta?.pagination?.totalPages ?? 1,
  };
}
