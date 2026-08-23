"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { apiFetch } from "@/lib/api-client";

interface GuestItem {
  stayId: string;
  firstName: string;
  lastName: string | null;
  phone: string | null;
  room: string;
  bed: string;
  checkIn: string;
  checkOut: string;
  checkedOutAt: string | null;
  costTotal: number;
  paidTotal: number;
  debtRemaining: number;
  isActive: boolean;
}

function tenge(minor: number) {
  return new Intl.NumberFormat("ru-RU").format(minor / 100) + " ₸";
}
function fmtDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("ru-RU");
}

const FILTERS: { key: string; label: string }[] = [
  { key: "all", label: "Все" },
  { key: "active", label: "Проживают" },
  { key: "debt", label: "Должники" },
  { key: "leaving_soon", label: "Скоро выезжают" },
  { key: "history", label: "История" },
];

export default function GuestsPage() {
  return (
    <Suspense fallback={<div className="px-4 pt-5 text-sm text-inkSoft">Загрузка…</div>}>
      <GuestsPageInner />
    </Suspense>
  );
}

function GuestsPageInner() {
  const searchParams = useSearchParams();
  const initialFilter = searchParams.get("filter") || "all";

  const [filter, setFilter] = useState(initialFilter);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<GuestItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (f: string, q: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ filter: f });
      if (q) params.set("q", q);
      const res = await apiFetch<{ items: GuestItem[] }>(`/api/guests?${params.toString()}`);
      setItems(res.items);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(filter, query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  useEffect(() => {
    const t = setTimeout(() => load(filter, query), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  return (
    <div className="px-4 pt-5">
      <div className="flex items-center justify-between mb-3">
        <div className="font-display text-lg font-bold">Гости</div>
        <Link href="/guests/new" className="bg-navy text-white rounded-lg px-3 py-1.5 text-xs font-semibold">
          + Заселить
        </Link>
      </div>

      <input
        className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-3"
        placeholder="Имя, телефон, комната, место…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      <div className="flex gap-1.5 overflow-x-auto pb-2 mb-2 -mx-4 px-4">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`text-xs font-semibold px-3 py-1.5 rounded-full whitespace-nowrap border ${
              filter === f.key ? "bg-navy text-white border-navy" : "bg-white text-inkSoft border-line"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading && <div className="text-sm text-inkSoft py-4">Загрузка…</div>}
      {!loading && items.length === 0 && <div className="text-sm text-inkSoft py-4">Ничего не найдено.</div>}

      <div className="flex flex-col gap-2 pb-4">
        {items.map((g) => (
          <Link
            key={g.stayId}
            href={`/guests/${g.stayId}`}
            className="bg-white border border-line rounded-xl p-3 flex flex-col gap-1"
          >
            <div className="flex justify-between items-start gap-2">
              <div>
                <div className="font-semibold text-sm">
                  {g.firstName} {g.lastName}
                </div>
                <div className="text-[11px] text-inkSoft">
                  {g.room} · {g.bed} · {fmtDate(g.checkIn)} – {fmtDate(g.checkOut)}
                </div>
              </div>
              {!g.isActive && (
                <span className="text-[10px] bg-paperDim text-inkSoft rounded px-1.5 py-0.5">выселен</span>
              )}
            </div>
            <div className="flex gap-2 text-[11px]">
              <span
                className={`px-1.5 py-0.5 rounded font-semibold ${
                  g.debtRemaining > 0 ? "bg-brickBg text-brick" : "bg-greenBg text-green"
                }`}
              >
                {g.debtRemaining > 0 ? `Долг ${tenge(g.debtRemaining)}` : "Оплачено"}
              </span>
              <span className="text-inkSoft">
                {tenge(g.paidTotal)} / {tenge(g.costTotal)}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
