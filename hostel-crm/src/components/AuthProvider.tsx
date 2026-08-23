"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { apiFetch, ApiError } from "@/lib/api-client";
import { bootstrapTelegramUI, getTelegramInitData } from "@/lib/telegram-client";

export interface SessionUser {
  id: string;
  telegramId: string;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  role: "OWNER" | "ADMIN";
  status: "ACTIVE" | "BLOCKED";
}

interface AuthState {
  user: SessionUser | null;
  loading: boolean;
  error: string | null;
  // Режим интерфейса OWNER: "Режим администратора" — НЕ меняет роль
  // в базе данных, влияет только на то, что показывает фронтенд.
  viewAsAdmin: boolean;
  setViewAsAdmin: (v: boolean) => void;
  effectiveRole: "OWNER" | "ADMIN";
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth должен использоваться внутри <AuthProvider>");
  return ctx;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewAsAdmin, setViewAsAdmin] = useState(false);

  const loadMe = useCallback(async () => {
    const res = await apiFetch<{ user: SessionUser }>("/api/me");
    setUser(res.user);
  }, []);

  const login = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      bootstrapTelegramUI();
      const initData = getTelegramInitData();

      if (initData) {
        await apiFetch("/api/auth/telegram", { method: "POST", body: JSON.stringify({ initData }) });
      } else if (process.env.NODE_ENV !== "production") {
        // Вне Telegram, в режиме разработки — уже есть сессия? проверим /me,
        // иначе ждём ручного dev-логина (форма показывается ниже).
        try {
          await loadMe();
          setLoading(false);
          return;
        } catch {
          setLoading(false);
          setError("DEV_LOGIN_REQUIRED");
          return;
        }
      } else {
        setLoading(false);
        setError("NOT_IN_TELEGRAM");
        return;
      }

      await loadMe();
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "Не удалось войти в систему.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [loadMe]);

  useEffect(() => {
    login();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const effectiveRole = viewAsAdmin && user?.role === "OWNER" ? "ADMIN" : (user?.role ?? "ADMIN");

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        viewAsAdmin,
        setViewAsAdmin,
        effectiveRole,
        refresh: loadMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
