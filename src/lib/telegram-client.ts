// Тонкая обёртка над window.Telegram.WebApp. Все обращения защищены
// проверками на существование — вне Telegram (обычный браузер при
// локальной разработке) просто ничего не делает.

export function getTelegramWebApp(): any | null {
  if (typeof window === "undefined") return null;
  return (window as any).Telegram?.WebApp || null;
}

export function getTelegramInitData(): string | null {
  const tg = getTelegramWebApp();
  return tg?.initData || null;
}

export function bootstrapTelegramUI() {
  const tg = getTelegramWebApp();
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
    tg.setHeaderColor?.("#12464B");
    tg.setBackgroundColor?.("#FBF8F2");
    tg.enableClosingConfirmation?.();
    tg.disableVerticalSwipes?.();
  } catch {
    // не критично, если какой-то метод недоступен в конкретной версии клиента
  }
}

export function hapticSuccess() {
  getTelegramWebApp()?.HapticFeedback?.notificationOccurred?.("success");
}
export function hapticError() {
  getTelegramWebApp()?.HapticFeedback?.notificationOccurred?.("error");
}
