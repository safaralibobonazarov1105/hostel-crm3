"use client";

import { useEffect, useState, useCallback } from "react";
import { apiFetch, ApiError } from "@/lib/api-client";
import { useAuth } from "@/components/AuthProvider";

function tenge(minor: number) {
  return new Intl.NumberFormat("ru-RU").format(minor / 100) + " ₸";
}
function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString("ru-RU");
}

interface CashSummary {
  received: number;
  refunded: number;
  transferredConfirmed: number;
  transferredPending: number;
  balance: number;
}
interface Transfer {
  id: string;
  amount: number;
  method: "CASH" | "CASHLESS";
  status: "PENDING" | "CONFIRMED" | "REJECTED";
  comment: string | null;
  createdAt: string;
  fromUser: { id: string; firstName: string | null; lastName: string | null; username: string | null };
}

export default function CashPage() {
  const { effectiveRole, user } = useAuth();
  const [cash, setCash] = useState<CashSummary | null>(null);
  const [cashless, setCashless] = useState<CashSummary | null>(null);
  const [myTransfers, setMyTransfers] = useState<Transfer[]>([]);
  const [pendingAll, setPendingAll] = useState<Transfer[]>([]);
  const [showTransfer, setShowTransfer] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const summary = await apiFetch<{ cash: CashSummary; cashless: CashSummary }>("/api/cash/summary");
      setCash(summary.cash);
      setCashless(summary.cashless);

      const transfers = await apiFetch<{ transfers: Transfer[] }>("/api/cash-transfers");
      setMyTransfers(transfers.transfers);

      if (effectiveRole === "OWNER") {
        const pending = await apiFetch<{ transfers: Transfer[] }>("/api/cash-transfers?status=PENDING");
        setPendingAll(pending.transfers);
      }
    } finally {
      setLoading(false);
    }
  }, [effectiveRole]);

  useEffect(() => {
    load();
  }, [load]);

  const confirmTransfer = async (id: string) => {
    try {
      await apiFetch(`/api/cash-transfers/${id}/confirm`, { method: "POST" });
      load();
    } catch (e) {
      alert(e instanceof ApiError ? e.message : "Ошибка");
    }
  };
  const rejectTransfer = async (id: string) => {
    if (!confirm("Отклонить эту передачу?")) return;
    try {
      await apiFetch(`/api/cash-transfers/${id}/reject`, { method: "POST" });
      load();
    } catch (e) {
      alert(e instanceof ApiError ? e.message : "Ошибка");
    }
  };

  return (
    <div className="px-4 pt-5 pb-8">
      <div className="font-display text-lg font-bold mb-4">Касса</div>

      {loading && <div className="text-sm text-inkSoft">Загрузка…</div>}

      {cash && cashless && (
        <>
          <CashBlock title="Наличные" data={cash} />
          <CashBlock title="Безналичные" data={cashless} />

          <button onClick={() => setShowTransfer(true)} className="w-full bg-navy text-white rounded-lg py-3 text-sm font-semibold mt-2 mb-6">
            Передать деньги владельцу
          </button>
        </>
      )}

      {effectiveRole === "OWNER" && pendingAll.length > 0 && (
        <>
          <div className="font-display font-bold text-sm mb-2">Ожидают подтверждения</div>
          <div className="flex flex-col gap-2 mb-6">
            {pendingAll.map((t) => (
              <div key={t.id} className="bg-white border border-amber rounded-xl p-3">
                <div className="text-sm">
                  <b>{t.fromUser.firstName || t.fromUser.username}</b> передал вам{" "}
                  <b>{tenge(t.amount)}</b> ({t.method === "CASH" ? "наличные" : "безналичные"})
                </div>
                <div className="text-[11px] text-inkSoft mb-2">{fmtDateTime(t.createdAt)}</div>
                <div className="flex gap-2">
                  <button onClick={() => confirmTransfer(t.id)} className="flex-1 bg-green text-white rounded-lg py-2 text-xs font-semibold">
                    Подтвердить получение
                  </button>
                  <button onClick={() => rejectTransfer(t.id)} className="flex-1 bg-white border border-line rounded-lg py-2 text-xs font-semibold">
                    Отклонить
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="font-display font-bold text-sm mb-2">История передач</div>
      <div className="flex flex-col gap-1.5">
        {myTransfers.length === 0 && <div className="text-xs text-inkSoft">Пока нет передач.</div>}
        {myTransfers.map((t) => (
          <div key={t.id} className="bg-white border border-line rounded-lg px-3 py-2 text-xs flex justify-between items-center">
            <div>
              <div className="font-semibold">{tenge(t.amount)} · {t.method === "CASH" ? "нал." : "безнал."}</div>
              <div className="text-inkSoft">{fmtDateTime(t.createdAt)}</div>
            </div>
            <StatusBadge status={t.status} />
          </div>
        ))}
      </div>

      {showTransfer && <TransferModal onClose={() => setShowTransfer(false)} onSaved={load} />}
    </div>
  );
}

function CashBlock({ title, data }: { title: string; data: CashSummary }) {
  return (
    <div className="bg-white border border-line rounded-xl p-3 mb-3">
      <div className="font-display font-bold text-sm mb-2">{title}</div>
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div>Получено<div className="font-semibold text-sm text-green">{tenge(data.received)}</div></div>
        <div>Возвращено<div className="font-semibold text-sm text-brick">{tenge(data.refunded)}</div></div>
        <div>Передано владельцу<div className="font-semibold text-sm">{tenge(data.transferredConfirmed)}</div></div>
        <div>Остаток<div className="font-display font-bold text-base text-navy">{tenge(data.balance)}</div></div>
      </div>
      {data.transferredPending > 0 && (
        <div className="text-[11px] text-amber mt-2">Ожидает подтверждения: {tenge(data.transferredPending)}</div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: Transfer["status"] }) {
  const map = {
    PENDING: { label: "Ожидает", cls: "bg-amberBg text-amber" },
    CONFIRMED: { label: "Подтверждено", cls: "bg-greenBg text-green" },
    REJECTED: { label: "Отклонено", cls: "bg-brickBg text-brick" },
  } as const;
  const m = map[status];
  return <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${m.cls}`}>{m.label}</span>;
}

function TransferModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"CASH" | "CASHLESS">("CASH");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    if (!Number(amount)) return;
    setBusy(true);
    setErr(null);
    try {
      await apiFetch("/api/cash-transfers", { method: "POST", body: JSON.stringify({ amount: Number(amount), method, comment }) });
      onSaved();
      onClose();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Ошибка");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-end z-50" onClick={onClose}>
      <div className="bg-paper w-full rounded-t-2xl p-4" onClick={(e) => e.stopPropagation()}>
        <div className="font-display font-bold mb-3">Передать деньги владельцу</div>
        <label className="text-xs font-semibold text-inkSoft block mb-1">Сумма (₸)</label>
        <input type="number" className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-2" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
        <label className="text-xs font-semibold text-inkSoft block mb-1">Способ</label>
        <select className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-2" value={method} onChange={(e) => setMethod(e.target.value as any)}>
          <option value="CASH">Наличные</option>
          <option value="CASHLESS">Безналичные</option>
        </select>
        <label className="text-xs font-semibold text-inkSoft block mb-1">Комментарий</label>
        <input className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-3" value={comment} onChange={(e) => setComment(e.target.value)} />
        {err && <div className="text-brick text-xs mb-2">{err}</div>}
        <div className="text-[11px] text-inkSoft mb-3">
          Статус будет «Ожидает» до тех пор, пока владелец не подтвердит получение.
        </div>
        <button onClick={submit} disabled={busy || !Number(amount)} className="w-full bg-navy text-white rounded-lg py-2.5 text-sm font-semibold disabled:opacity-50">
          {busy ? "Отправляем…" : "Передать"}
        </button>
      </div>
    </div>
  );
}
