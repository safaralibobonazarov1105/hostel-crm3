"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";

interface PaymentItem {
  id: string;
  amount: number;
  method: "CASH" | "CASHLESS";
  createdAt: string;
  stay: { id: string; guest: { firstName: string; lastName: string | null } };
  createdBy: { firstName: string | null; lastName: string | null; username: string | null };
}

function tenge(minor: number) {
  return new Intl.NumberFormat("ru-RU").format(minor / 100) + " ₸";
}
function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString("ru-RU");
}

export default function PaymentsPage() {
  const [items, setItems] = useState<PaymentItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ payments: PaymentItem[] }>("/api/payments?pageSize=50")
      .then((r) => setItems(r.payments))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="px-4 pt-5 pb-8">
      <div className="font-display text-lg font-bold mb-4">Оплаты</div>

      {loading && <div className="text-sm text-inkSoft">Загрузка…</div>}
      {!loading && items.length === 0 && <div className="text-sm text-inkSoft">Платежей пока нет.</div>}

      <div className="flex flex-col gap-2">
        {items.map((p) => (
          <Link key={p.id} href={`/guests/${p.stay.id}`} className="bg-white border border-line rounded-xl p-3 flex justify-between items-center">
            <div>
              <div className="text-sm font-semibold">
                {p.stay.guest.firstName} {p.stay.guest.lastName}
              </div>
              <div className="text-[11px] text-inkSoft">
                {fmtDateTime(p.createdAt)} · {p.createdBy.firstName || p.createdBy.username}
              </div>
            </div>
            <div className="text-right">
              <div className="font-semibold text-green">{tenge(p.amount)}</div>
              <div className="text-[10px] text-inkSoft">{p.method === "CASH" ? "наличные" : "безналичные"}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
