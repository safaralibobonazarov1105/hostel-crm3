"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { useAuth } from "@/components/AuthProvider";

function tenge(minor: number) {
  return new Intl.NumberFormat("ru-RU").format(minor / 100) + " ₸";
}

interface ReportData {
  guests: number;
  checkins: number;
  checkouts: number;
  occupiedNow: number;
  freeNow: number;
  receivedTotal: number;
  receivedCash: number;
  receivedCashless: number;
  refundedTotal: number;
  netIncome: number;
  transferredToOwner: number;
}

const PERIODS = [
  { key: "day", label: "День" },
  { key: "week", label: "Неделя" },
  { key: "month", label: "Месяц" },
];

export default function ReportsPage() {
  const { effectiveRole } = useAuth();
  const [period, setPeriod] = useState("day");
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (effectiveRole !== "OWNER") return;
    setLoading(true);
    apiFetch<ReportData>(`/api/reports?period=${period}`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [period, effectiveRole]);

  if (effectiveRole !== "OWNER") {
    return <div className="px-4 pt-5 text-sm text-inkSoft">Недостаточно прав для просмотра этого раздела.</div>;
  }

  return (
    <div className="px-4 pt-5 pb-8">
      <div className="font-display text-lg font-bold mb-4">Отчёты</div>

      <div className="flex gap-1.5 mb-4">
        {PERIODS.map((p) => (
          <button
            key={p.key}
            onClick={() => setPeriod(p.key)}
            className={`text-xs font-semibold px-3 py-1.5 rounded-full border ${
              period === p.key ? "bg-navy text-white border-navy" : "bg-white text-inkSoft border-line"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {loading && <div className="text-sm text-inkSoft">Загрузка…</div>}

      {data && (
        <div className="bg-white border border-line rounded-xl p-4 flex flex-col gap-3">
          <Row label="Гостей" value={data.guests} />
          <Row label="Заселений" value={data.checkins} />
          <Row label="Выселений" value={data.checkouts} />
          <Row label="Занято сейчас" value={data.occupiedNow} />
          <Row label="Свободно сейчас" value={data.freeNow} />
          <hr className="border-line" />
          <Row label="Получено (наличные)" value={tenge(data.receivedCash)} />
          <Row label="Получено (безналичные)" value={tenge(data.receivedCashless)} />
          <Row label="Получено всего" value={tenge(data.receivedTotal)} bold />
          <Row label="Возвраты" value={tenge(data.refundedTotal)} accent="brick" />
          <Row label="Чистый доход" value={tenge(data.netIncome)} accent="green" bold />
          <hr className="border-line" />
          <Row label="Передано владельцу" value={tenge(data.transferredToOwner)} />
        </div>
      )}
    </div>
  );
}

function Row({ label, value, bold, accent }: { label: string; value: string | number; bold?: boolean; accent?: "green" | "brick" }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-inkSoft">{label}</span>
      <span
        className={`font-semibold ${bold ? "font-display text-base" : ""} ${
          accent === "green" ? "text-green" : accent === "brick" ? "text-brick" : ""
        }`}
      >
        {value}
      </span>
    </div>
  );
}
