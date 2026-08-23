"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { StatCard } from "@/components/StatCard";
import { useAuth } from "@/components/AuthProvider";

interface DashboardData {
  occupied: number;
  total: number;
  free: number;
  checkinsToday: number;
  checkoutsToday: number;
  receivedToday: number;
  receivedCashToday: number;
  receivedCashlessToday: number;
  refundedToday: number;
  netIncomeToday: number;
  debtors: number;
  leavingSoon: number;
}

function tenge(minor: number) {
  return new Intl.NumberFormat("ru-RU").format(minor / 100) + " ₸";
}

export default function DashboardPage() {
  const { user, effectiveRole, viewAsAdmin, setViewAsAdmin } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<DashboardData>("/api/dashboard")
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="px-4 pt-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="font-display text-xl font-bold">Hostel CRM</div>
          <div className="text-xs text-inkSoft">
            {user?.firstName} {user?.lastName} · {effectiveRole === "OWNER" ? "Владелец" : "Администратор"}
          </div>
        </div>
        {user?.role === "OWNER" && (
          <button
            onClick={() => setViewAsAdmin(!viewAsAdmin)}
            className="text-xs font-semibold bg-paperDim border border-line rounded-lg px-2.5 py-1.5 text-navy"
          >
            {viewAsAdmin ? "↩ Режим владельца" : "Режим администратора"}
          </button>
        )}
      </div>

      {loading && <div className="text-sm text-inkSoft">Загрузка…</div>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-2.5 mb-3">
            <StatCard label="Проживает" value={`${data.occupied} / ${data.total}`} accent="#12464B" icon="🛏️" />
            <StatCard label="Свободно" value={data.free} accent="#3F7D58" icon="🟢" />
            <StatCard label="Заселения сегодня" value={data.checkinsToday} accent="#B4762A" icon="➕" />
            <StatCard label="Выселения сегодня" value={data.checkoutsToday} accent="#A6483C" icon="🚪" />
            <StatCard label="Получено сегодня" value={tenge(data.receivedToday)} accent="#B4762A" icon="💰" />
            <StatCard label="Возвраты сегодня" value={tenge(data.refundedToday)} accent="#A6483C" icon="↩️" />
            <StatCard label="Чистый доход" value={tenge(data.netIncomeToday)} accent="#3F7D58" icon="📈" />
            <StatCard label="Должники" value={data.debtors} accent="#A6483C" icon="⚠️" />
          </div>

          <div className="flex gap-3 text-xs text-inkSoft mb-5">
            <span>Наличные: <b>{tenge(data.receivedCashToday)}</b></span>
            <span>Безналичные: <b>{tenge(data.receivedCashlessToday)}</b></span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Link href="/guests/new" className="bg-navy text-white rounded-xl py-3 text-center text-sm font-semibold">
              + Заселить
            </Link>
            <Link href="/places" className="bg-white border border-line rounded-xl py-3 text-center text-sm font-semibold">
              Места
            </Link>
            <Link href="/guests?filter=debt" className="bg-white border border-line rounded-xl py-3 text-center text-sm font-semibold">
              Должники ({data.debtors})
            </Link>
            <Link href="/guests?filter=leaving_soon" className="bg-white border border-line rounded-xl py-3 text-center text-sm font-semibold">
              Скоро выезжают ({data.leavingSoon})
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
