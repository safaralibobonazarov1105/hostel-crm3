"use client";

import { useAuth } from "./AuthProvider";
import { DevLoginForm } from "./DevLoginForm";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading, error } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-inkSoft text-sm">
        Загрузка…
      </div>
    );
  }

  if (error === "DEV_LOGIN_REQUIRED") {
    return <DevLoginForm />;
  }

  if (error === "NOT_IN_TELEGRAM") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center gap-2">
        <div className="text-2xl">🔒</div>
        <div className="font-display font-bold text-navy">Откройте через Telegram</div>
        <div className="text-sm text-inkSoft max-w-xs">
          Это приложение работает как Telegram Mini App. Откройте его по ссылке
          вашего бота в Telegram.
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center gap-2">
        <div className="text-2xl">⛔</div>
        <div className="font-display font-bold text-brick">Доступ невозможен</div>
        <div className="text-sm text-inkSoft max-w-xs">{error}</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-inkSoft text-sm">
        Не удалось загрузить профиль. Обновите страницу.
      </div>
    );
  }

  return <>{children}</>;
}
