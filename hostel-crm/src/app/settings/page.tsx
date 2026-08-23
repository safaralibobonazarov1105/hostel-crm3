"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { useAuth } from "@/components/AuthProvider";

function tenge(minor: number) {
  return new Intl.NumberFormat("ru-RU").format(minor / 100) + " ₸";
}

interface AdminSummary {
  userId: string;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  status: "ACTIVE" | "BLOCKED";
  cash: { received: number; refunded: number; transferredConfirmed: number; transferredPending: number; balance: number };
  cashless: { received: number; refunded: number; transferredConfirmed: number; transferredPending: number; balance: number };
}

export default function SettingsPage() {
  const { effectiveRole, user } = useAuth();
  const [admins, setAdmins] = useState<AdminSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (effectiveRole !== "OWNER") return;
    apiFetch<{ admins: AdminSummary[] }>("/api/cash/summary/all")
      .then((r) => setAdmins(r.admins))
      .finally(() => setLoading(false));
  }, [effectiveRole]);

  return (
    <div className="px-4 pt-5 pb-8">
      <div className="font-display text-lg font-bold mb-4">Настройки</div>

      <div className="bg-white border border-line rounded-xl p-3 mb-4 text-xs text-inkSoft">
        Telegram ID: {user?.telegramId} · Роль в базе: {user?.role === "OWNER" ? "Владелец" : "Администратор"}
      </div>

      {effectiveRole === "OWNER" && (
        <div className="grid grid-cols-2 gap-2.5 mb-5">
          <Link href="/reports" className="bg-white border border-line rounded-xl py-3 text-center text-sm font-semibold">
            📈 Отчёты
          </Link>
          <Link href="/users" className="bg-white border border-line rounded-xl py-3 text-center text-sm font-semibold">
            🔑 Пользователи
          </Link>
          <Link href="/audit" className="bg-white border border-line rounded-xl py-3 text-center text-sm font-semibold">
            📋 Аудит
          </Link>
          <Link href="/payments" className="bg-white border border-line rounded-xl py-3 text-center text-sm font-semibold">
            💰 Оплаты
          </Link>
        </div>
      )}

      {effectiveRole === "OWNER" && (
        <>
          <div className="font-display font-bold text-sm mb-2">Касса каждого администратора</div>
          {loading && <div className="text-sm text-inkSoft mb-4">Загрузка…</div>}
          <div className="flex flex-col gap-2 mb-4">
            {admins.map((a) => (
              <div key={a.userId} className="bg-white border border-line rounded-xl p-3">
                <div className="flex justify-between items-start mb-2">
                  <div className="text-sm font-semibold">
                    {a.firstName} {a.lastName}
                  </div>
                  <span className={`text-[10px] font-semibold rounded px-1.5 py-0.5 ${a.status === "ACTIVE" ? "bg-greenBg text-green" : "bg-brickBg text-brick"}`}>
                    {a.status === "ACTIVE" ? "Активен" : "Заблокирован"}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
                  <span className="text-inkSoft">Наличные — остаток</span>
                  <span className="text-right font-semibold">{tenge(a.cash.balance)}</span>
                  <span className="text-inkSoft">Безналичные — остаток</span>
                  <span className="text-right font-semibold">{tenge(a.cashless.balance)}</span>
                  {(a.cash.transferredPending > 0 || a.cashless.transferredPending > 0) && (
                    <>
                      <span className="text-amber">Ожидает подтверждения</span>
                      <span className="text-right text-amber font-semibold">
                        {tenge(a.cash.transferredPending + a.cashless.transferredPending)}
                      </span>
                    </>
                  )}
                </div>
              </div>
            ))}
            {!loading && admins.length === 0 && <div className="text-xs text-inkSoft">Администраторов пока нет.</div>}
          </div>
        </>
      )}

      <div className="text-[11px] text-inkSoft mt-6">Hostel CRM · Telegram Mini App</div>
    </div>
  );
}
