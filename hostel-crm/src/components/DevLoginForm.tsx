"use client";

import { useState } from "react";
import { apiFetch, ApiError } from "@/lib/api-client";

export function DevLoginForm() {
  const [telegramId, setTelegramId] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    if (!telegramId.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      await apiFetch("/api/auth/dev-login", {
        method: "POST",
        body: JSON.stringify({ telegramId: telegramId.trim() }),
      });
      window.location.reload();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Ошибка входа");
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 gap-3 text-center">
      <div className="font-display text-lg font-bold text-navy">Dev-вход (без Telegram)</div>
      <div className="text-sm text-inkSoft max-w-xs">
        Этот экран доступен только в режиме разработки. Введите Telegram ID
        пользователя из вашего .env (OWNER_TELEGRAM_ID) для первого входа.
      </div>
      <input
        className="w-full max-w-xs border border-line rounded-lg px-3 py-2 text-sm bg-white"
        placeholder="Telegram ID, например 123456789"
        value={telegramId}
        onChange={(e) => setTelegramId(e.target.value)}
      />
      {err && <div className="text-brick text-xs">{err}</div>}
      <button
        onClick={submit}
        disabled={busy}
        className="bg-navy text-white rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50"
      >
        {busy ? "Входим…" : "Войти"}
      </button>
    </div>
  );
}
