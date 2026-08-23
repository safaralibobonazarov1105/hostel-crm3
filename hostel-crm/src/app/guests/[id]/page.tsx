"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api-client";

function tenge(minor: number) {
  return new Intl.NumberFormat("ru-RU").format(minor / 100) + " ₸";
}
function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("ru-RU");
}
function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString("ru-RU");
}

interface StayCard {
  stayId: string;
  guestId: string;
  firstName: string;
  lastName: string | null;
  phone: string | null;
  comment: string | null;
  room: string;
  bed: string;
  checkIn: string;
  checkOut: string;
  checkedOutAt: string | null;
  nights: number;
  costTotal: number;
  paidTotal: number;
  refundTotal: number;
  debtRemaining: number;
  netIncome: number;
  isActive: boolean;
  payments: { id: string; amount: number; method: string; createdAt: string; isSuperseded: boolean; comment: string | null }[];
  refunds: { id: string; amount: number; method: string; createdAt: string; reason: string | null }[];
}

export default function GuestDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const stayId = params.id;

  const [card, setCard] = useState<StayCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [showRefund, setShowRefund] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ stay: StayCard }>(`/api/guests/${stayId}`);
      setCard(res.stay);
    } finally {
      setLoading(false);
    }
  }, [stayId]);

  useEffect(() => {
    load();
  }, [load]);

  const checkout = async () => {
    if (!confirm("Выселить гостя?")) return;
    setBusy(true);
    try {
      await apiFetch(`/api/stays/${stayId}/checkout`, { method: "POST" });
      await load();
    } catch (e) {
      alert(e instanceof ApiError ? e.message : "Ошибка");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="px-4 pt-5 text-sm text-inkSoft">Загрузка…</div>;
  if (!card) return <div className="px-4 pt-5 text-sm text-brick">Не найдено</div>;

  return (
    <div className="px-4 pt-5 pb-8">
      <button onClick={() => router.back()} className="text-xs text-inkSoft mb-3">
        ← Назад
      </button>

      <div className="flex justify-between items-start mb-1">
        <div className="font-display text-lg font-bold">
          {card.firstName} {card.lastName}
        </div>
        {!card.isActive && <span className="text-[10px] bg-paperDim text-inkSoft rounded px-1.5 py-0.5">выселен</span>}
      </div>
      <div className="text-xs text-inkSoft mb-3">
        {card.room} · {card.bed} · {fmtDate(card.checkIn)} – {fmtDate(card.checkOut)} ({card.nights} ноч.)
      </div>
      {card.phone && <div className="text-xs text-inkSoft mb-3">📞 {card.phone}</div>}

      <div className="bg-white border border-line rounded-xl p-3 mb-3 grid grid-cols-2 gap-2 text-xs">
        <div>Стоимость<div className="font-semibold text-sm">{tenge(card.costTotal)}</div></div>
        <div>Оплачено<div className="font-semibold text-sm text-green">{tenge(card.paidTotal)}</div></div>
        <div>Возвращено<div className="font-semibold text-sm text-brick">{tenge(card.refundTotal)}</div></div>
        <div>Остаток<div className={`font-semibold text-sm ${card.debtRemaining > 0 ? "text-brick" : "text-green"}`}>{tenge(card.debtRemaining)}</div></div>
      </div>

      {card.isActive && (
        <div className="grid grid-cols-2 gap-2 mb-4">
          <button onClick={() => setShowPayment(true)} className="bg-navy text-white rounded-lg py-2.5 text-xs font-semibold">
            + Оплата
          </button>
          <button onClick={() => setShowRefund(true)} className="bg-white border border-line rounded-lg py-2.5 text-xs font-semibold">
            Возврат
          </button>
          <button onClick={() => setEditing(true)} className="bg-white border border-line rounded-lg py-2.5 text-xs font-semibold">
            Редактировать
          </button>
          <button onClick={checkout} disabled={busy} className="bg-brick text-white rounded-lg py-2.5 text-xs font-semibold">
            Выселить
          </button>
        </div>
      )}

      <div className="font-display text-sm font-bold mb-2">Платежи</div>
      <div className="flex flex-col gap-1.5 mb-4">
        {card.payments.length === 0 && <div className="text-xs text-inkSoft">Платежей ещё нет.</div>}
        {card.payments
          .filter((p) => !p.isSuperseded)
          .map((p) => (
            <div key={p.id} className="bg-white border border-line rounded-lg px-3 py-2 flex justify-between items-center text-xs">
              <div>
                <div className="font-semibold">{tenge(p.amount)} · {p.method === "CASH" ? "нал." : "безнал."}</div>
                <div className="text-inkSoft">{fmtDateTime(p.createdAt)}</div>
              </div>
              <CorrectPaymentButton paymentId={p.id} currentAmount={p.amount} onDone={load} />
            </div>
          ))}
      </div>

      {card.refunds.length > 0 && (
        <>
          <div className="font-display text-sm font-bold mb-2">Возвраты</div>
          <div className="flex flex-col gap-1.5 mb-4">
            {card.refunds.map((r) => (
              <div key={r.id} className="bg-white border border-line rounded-lg px-3 py-2 text-xs">
                <div className="font-semibold text-brick">-{tenge(r.amount)} · {r.method === "CASH" ? "нал." : "безнал."}</div>
                <div className="text-inkSoft">{fmtDateTime(r.createdAt)}{r.reason ? ` · ${r.reason}` : ""}</div>
              </div>
            ))}
          </div>
        </>
      )}

      {editing && <EditModal card={card} onClose={() => setEditing(false)} onSaved={load} />}
      {showPayment && <AddPaymentModal stayId={stayId} onClose={() => setShowPayment(false)} onSaved={load} />}
      {showRefund && <RefundModal stayId={stayId} onClose={() => setShowRefund(false)} onSaved={load} />}
    </div>
  );
}

function CorrectPaymentButton({ paymentId, currentAmount, onDone }: { paymentId: string; currentAmount: number; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(String(currentAmount / 100));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="text-inkSoft underline text-[11px]">
        исправить
      </button>
    );
  }

  const submit = async () => {
    if (!reason.trim()) return;
    setBusy(true);
    try {
      await apiFetch("/api/payments/correct", {
        method: "POST",
        body: JSON.stringify({ paymentId, newAmount: Number(amount), reason: reason.trim() }),
      });
      setOpen(false);
      onDone();
    } catch (e) {
      alert(e instanceof ApiError ? e.message : "Ошибка");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-end z-50" onClick={() => setOpen(false)}>
      <div className="bg-paper w-full rounded-t-2xl p-4" onClick={(e) => e.stopPropagation()}>
        <div className="font-display font-bold mb-2">Исправить платёж</div>
        <label className="text-xs font-semibold text-inkSoft block mb-1">Правильная сумма (₸)</label>
        <input type="number" className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-2" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <label className="text-xs font-semibold text-inkSoft block mb-1">Причина исправления</label>
        <input className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-3" value={reason} onChange={(e) => setReason(e.target.value)} />
        <button onClick={submit} disabled={busy || !reason.trim()} className="w-full bg-navy text-white rounded-lg py-2.5 text-sm font-semibold disabled:opacity-50">
          Сохранить исправление
        </button>
      </div>
    </div>
  );
}

function AddPaymentModal({ stayId, onClose, onSaved }: { stayId: string; onClose: () => void; onSaved: () => void }) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"CASH" | "CASHLESS">("CASH");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    if (!Number(amount)) return;
    setBusy(true);
    setErr(null);
    try {
      await apiFetch("/api/payments", { method: "POST", body: JSON.stringify({ stayId, amount: Number(amount), method }) });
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
        <div className="font-display font-bold mb-3">Добавить оплату</div>
        <label className="text-xs font-semibold text-inkSoft block mb-1">Сумма (₸)</label>
        <input type="number" className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-2" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
        <label className="text-xs font-semibold text-inkSoft block mb-1">Способ</label>
        <select className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-3" value={method} onChange={(e) => setMethod(e.target.value as any)}>
          <option value="CASH">Наличные</option>
          <option value="CASHLESS">Безналичные</option>
        </select>
        {err && <div className="text-brick text-xs mb-2">{err}</div>}
        <button onClick={submit} disabled={busy || !Number(amount)} className="w-full bg-navy text-white rounded-lg py-2.5 text-sm font-semibold disabled:opacity-50">
          {busy ? "Сохраняем…" : "Добавить"}
        </button>
      </div>
    </div>
  );
}

function RefundModal({ stayId, onClose, onSaved }: { stayId: string; onClose: () => void; onSaved: () => void }) {
  const [preview, setPreview] = useState<{ paidTotal: number; usedCost: number; maxRefundable: number } | null>(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"CASH" | "CASHLESS">("CASH");
  const [reason, setReason] = useState("");
  const [confirmStep, setConfirmStep] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ preview: any }>("/api/refunds/preview", { method: "POST", body: JSON.stringify({ stayId }) }).then((r) => {
      setPreview(r.preview);
      setAmount(String(r.preview.maxRefundable / 100));
    });
  }, [stayId]);

  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      await apiFetch("/api/refunds", { method: "POST", body: JSON.stringify({ stayId, amount: Number(amount), method, reason }) });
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
      <div className="bg-paper w-full rounded-t-2xl p-4 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="font-display font-bold mb-3">Возврат денег</div>

        {!preview && <div className="text-xs text-inkSoft">Считаем…</div>}
        {preview && (
          <div className="bg-white border border-line rounded-lg p-3 text-xs mb-3 flex flex-col gap-1">
            <div>Оплачено: <b>{tenge(preview.paidTotal)}</b></div>
            <div>Использовано: <b>{tenge(preview.usedCost)}</b></div>
            <div>Доступно к возврату: <b className="text-brick">{tenge(preview.maxRefundable)}</b></div>
          </div>
        )}

        <label className="text-xs font-semibold text-inkSoft block mb-1">Сумма возврата (₸)</label>
        <input type="number" className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-2" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <label className="text-xs font-semibold text-inkSoft block mb-1">Способ</label>
        <select className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-2" value={method} onChange={(e) => setMethod(e.target.value as any)}>
          <option value="CASH">Наличные</option>
          <option value="CASHLESS">Безналичные</option>
        </select>
        <label className="text-xs font-semibold text-inkSoft block mb-1">Комментарий</label>
        <input className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-3" value={reason} onChange={(e) => setReason(e.target.value)} />

        {err && <div className="text-brick text-xs mb-2">{err}</div>}

        {!confirmStep ? (
          <button
            onClick={() => setConfirmStep(true)}
            disabled={!Number(amount) || (preview ? Number(amount) * 100 > preview.maxRefundable : true)}
            className="w-full bg-brick text-white rounded-lg py-2.5 text-sm font-semibold disabled:opacity-50"
          >
            Вернуть {amount ? `${amount} ₸` : ""}
          </button>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="text-xs text-center">Вы уверены, что хотите вернуть {amount} ₸?</div>
            <div className="flex gap-2">
              <button onClick={() => setConfirmStep(false)} className="flex-1 bg-white border border-line rounded-lg py-2.5 text-sm font-semibold">
                Отмена
              </button>
              <button onClick={submit} disabled={busy} className="flex-1 bg-brick text-white rounded-lg py-2.5 text-sm font-semibold">
                {busy ? "…" : "Подтвердить"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function EditModal({ card, onClose, onSaved }: { card: StayCard; onClose: () => void; onSaved: () => void }) {
  const [firstName, setFirstName] = useState(card.firstName);
  const [lastName, setLastName] = useState(card.lastName || "");
  const [phone, setPhone] = useState(card.phone || "");
  const [checkOut, setCheckOut] = useState(card.checkOut.slice(0, 10));
  const [costTotal, setCostTotal] = useState(String(card.costTotal / 100));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      await apiFetch(`/api/guests/${card.stayId}`, {
        method: "PATCH",
        body: JSON.stringify({
          guest: { firstName, lastName, phone },
          stay: { checkOut, costTotal: Number(costTotal) },
        }),
      });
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
      <div className="bg-paper w-full rounded-t-2xl p-4 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="font-display font-bold mb-3">Редактировать</div>
        <label className="text-xs font-semibold text-inkSoft block mb-1">Имя</label>
        <input className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-2" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
        <label className="text-xs font-semibold text-inkSoft block mb-1">Фамилия</label>
        <input className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-2" value={lastName} onChange={(e) => setLastName(e.target.value)} />
        <label className="text-xs font-semibold text-inkSoft block mb-1">Телефон</label>
        <input className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-2" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <label className="text-xs font-semibold text-inkSoft block mb-1">Дата выезда</label>
        <input type="date" className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-2" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
        <label className="text-xs font-semibold text-inkSoft block mb-1">Стоимость (₸)</label>
        <input type="number" className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-3" value={costTotal} onChange={(e) => setCostTotal(e.target.value)} />
        {err && <div className="text-brick text-xs mb-2">{err}</div>}
        <button onClick={submit} disabled={busy} className="w-full bg-navy text-white rounded-lg py-2.5 text-sm font-semibold disabled:opacity-50">
          {busy ? "Сохраняем…" : "Сохранить"}
        </button>
      </div>
    </div>
  );
}
