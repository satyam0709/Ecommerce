"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  apiGet,
  apiPost,
  clearTokens,
  getRefreshToken,
  hasSessionCredential,
  setAdminRouteHint,
  setTokens,
} from "@/lib/api";
const ADMIN_ROLES = ["staff", "manager", "admin", "superadmin", "viewer"];
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const refresh = useCallback(async () => {
    if (!hasSessionCredential()) {
      clearTokens();
      setReady(true);
      return;
    }
    try {
      const currentUser = await apiGet("/auth/me");
      setAdminRouteHint(ADMIN_ROLES.includes(currentUser.role));
      setUser(currentUser);
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) {
        clearTokens();
      }
      setUser(null);
    } finally {
      setReady(true);
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const setSession = useCallback((session, rememberMe = false) => {
    setLoggingOut(false);
    setTokens(session.accessToken, session.refreshToken, rememberMe);
    setAdminRouteHint(ADMIN_ROLES.includes(session.user?.role));
    setUser(session.user);
    setReady(true);
  }, []);
  const login = useCallback(
    async (identifier, password, rememberMe = false, totpCode) => {
      const session = await apiPost(
        "/auth/login",
        { identifier, password, rememberMe, ...(totpCode ? { totpCode } : {}) },
        { auth: false },
      );
      setSession(session, rememberMe);
      return session.user;
    },
    [setSession],
  );
  const adminLogin = useCallback(
    async (identifier, password, rememberMe = false, totpCode) => {
      const session = await apiPost(
        "/auth/admin/login",
        { identifier, password, rememberMe, ...(totpCode ? { totpCode } : {}) },
        { auth: false },
      );
      setSession(session, rememberMe);
      return session.user;
    },
    [setSession],
  );
  const register = useCallback(
    async (input) => {
      const session = await apiPost("/auth/register", input, { auth: false });
      setSession(session);
    },
    [setSession],
  );
  const googleLogin = useCallback(
    async (input) => {
      const session = await apiPost("/auth/google", input, { auth: false });
      setSession(session);
      return session.user;
    },
    [setSession],
  );
  const logout = useCallback(async () => {
    setLoggingOut(true);
    try {
      const refreshToken = getRefreshToken();
      await apiPost("/auth/logout", refreshToken ? { refreshToken } : {}, { auth: false });
    } catch {
      // Offline logout still clears local state.
    }
    clearTokens();
    setUser(null);
  }, []);
  const logoutAll = useCallback(async () => {
    setLoggingOut(true);
    await apiPost("/auth/logout-all", {});
    clearTokens();
    setUser(null);
  }, []);
  const value = useMemo(
    () => ({
      user,
      ready,
      loggingOut,
      isAdmin: Boolean(user && ADMIN_ROLES.includes(user.role)),
      login,
      adminLogin,
      register,
      googleLogin,
      logout,
      logoutAll,
      refresh,
      setSession,
      updateUser: (patch) => setUser((current) => (current ? { ...current, ...patch } : current)),
    }),
    [
      user,
      ready,
      loggingOut,
      login,
      adminLogin,
      register,
      googleLogin,
      logout,
      logoutAll,
      refresh,
      setSession,
    ],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
