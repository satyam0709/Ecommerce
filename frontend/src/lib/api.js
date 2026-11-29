import { notifyStorefrontSync } from "@/lib/realtime";

export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api/v1";

const TOKEN_KEY = "ll_access_token";
const REFRESH_KEY = "ll_refresh_token";
export const SESSION_KEY = "ll_session_id";

export function getAccessToken() {
  if (typeof window === "undefined") {
    return null;
  }
  return window.localStorage.getItem(TOKEN_KEY) ?? window.sessionStorage.getItem(TOKEN_KEY);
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
  const storage = rememberMe ? window.localStorage : window.sessionStorage;
  const otherStorage = rememberMe ? window.sessionStorage : window.localStorage;
  otherStorage.removeItem(TOKEN_KEY);
  otherStorage.removeItem(REFRESH_KEY);
  storage.setItem(TOKEN_KEY, access);
  if (refresh) {
    storage.setItem(REFRESH_KEY, refresh);
  }
}

export function clearTokens() {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_KEY);
  window.sessionStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.removeItem(REFRESH_KEY);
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
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "include",
    });
  let response = await request();
  if (response.status === 401 && auth && path !== "/auth/refresh") {
    const refreshToken = getRefreshToken();
    if (refreshToken) {
      try {
        const refreshResponse = await fetch(`${API_BASE}/auth/refresh`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-session-id": getSessionId() },
          body: JSON.stringify({ refreshToken }),
          credentials: "include",
        });
        const refreshPayload = await refreshResponse.json();
        if (refreshResponse.ok && refreshPayload.success) {
          const rememberMe = Boolean(window.localStorage.getItem(REFRESH_KEY));
          setTokens(refreshPayload.data.accessToken, refreshPayload.data.refreshToken, rememberMe);
          token = refreshPayload.data.accessToken;
          requestHeaders.set("authorization", `Bearer ${token}`);
          response = await request();
        } else {
          clearTokens();
        }
      } catch {
        clearTokens();
      }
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
  const token = getAccessToken();
  if (auth && token) {
    requestHeaders.set("authorization", `Bearer ${token}`);
  }
  const response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: requestHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "include",
  });
  const payload = await response.json();
  if (!response.ok || !payload.success) {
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
