"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  apiGet,
  apiPost,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from "@/lib/api";
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const refresh = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setReady(true);
      return;
    }
    try {
      setUser(await apiGet("/auth/me"));
    } catch {
      clearTokens();
      setUser(null);
    } finally {
      setReady(true);
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const setSession = useCallback((session, rememberMe = false) => {
    setTokens(session.accessToken, session.refreshToken, rememberMe);
    setUser(session.user);
    setReady(true);
  }, []);
  const login = useCallback(
    async (identifier, password, rememberMe = false) => {
      const session = await apiPost("/auth/login", { identifier, password, rememberMe });
      setSession(session, rememberMe);
      return session.user;
    },
    [setSession],
  );
  const register = useCallback(
    async (input) => {
      const session = await apiPost("/auth/register", input);
      setSession(session);
    },
    [setSession],
  );
  const googleLogin = useCallback(
    async (input) => {
      const session = await apiPost("/auth/google", input);
      setSession(session);
      return session.user;
    },
    [setSession],
  );
  const logout = useCallback(async () => {
    try {
      await apiPost("/auth/logout", { refreshToken: getRefreshToken() });
    } catch {
      // Offline logout still clears local state.
    }
    clearTokens();
    setUser(null);
  }, []);
  const value = useMemo(
    () => ({
      user,
      ready,
      isAdmin: Boolean(user && ["admin", "staff", "superadmin"].includes(user.role)),
      login,
      register,
      googleLogin,
      logout,
      refresh,
      setSession,
      updateUser: (patch) => setUser((current) => (current ? { ...current, ...patch } : current)),
    }),
    [user, ready, login, register, googleLogin, logout, refresh, setSession],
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
