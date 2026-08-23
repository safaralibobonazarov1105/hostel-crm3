"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api-client";

interface RoomData {
  id: string;
  name: string;
  beds: { id: string; label: string; occupied: boolean }[];
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export default function NewGuestPage() {
  return (
    <Suspense fallback={<div className="px-4 pt-5 text-sm text-inkSoft">Загрузка…</div>}>
      <NewGuestPageInner />
    </Suspense>
  );
}

function NewGuestPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedBed = searchParams.get("bedId") || "";

  const [rooms, setRooms] = useState<RoomData[]>([]);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [bedId, setBedId] = useState(preselectedBed);
  const [checkIn, setCheckIn] = useState(todayISO());
  const [checkOut, setCheckOut] = useState("");
  const [costTotal, setCostTotal] = useState("");
  const [initialPaymentAmount, setInitialPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "CASHLESS">("CASH");
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiFetch<{ rooms: RoomData[] }>("/api/rooms").then((r) => setRooms(r.rooms));
  }, []);

  const canSave = firstName.trim() && bedId && checkOut && Number(costTotal) >= 0;

  const submit = async () => {
    if (!canSave) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ stayId: string }>("/api/stays", {
        method: "POST",
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: phone.trim(),
          bedId,
          checkIn,
          checkOut,
          costTotal: Number(costTotal) || 0,
          initialPaymentAmount: Number(initialPaymentAmount) || 0,
          paymentMethod,
          comment: comment.trim(),
        }),
      });
      router.push(`/guests/${res.stayId}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Не удалось заселить гостя");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="px-4 pt-5 pb-8">
      <div className="font-display text-lg font-bold mb-4">Заселить гостя</div>

      <label className="text-xs font-semibold text-inkSoft block mt-2 mb-1">Имя</label>
      <input className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white" value={firstName} onChange={(e) => setFirstName(e.target.value)} />

      <label className="text-xs font-semibold text-inkSoft block mt-3 mb-1">Фамилия</label>
      <input className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white" value={lastName} onChange={(e) => setLastName(e.target.value)} />

      <label className="text-xs font-semibold text-inkSoft block mt-3 mb-1">Телефон</label>
      <input className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white" value={phone} onChange={(e) => setPhone(e.target.value)} />

      <label className="text-xs font-semibold text-inkSoft block mt-3 mb-1">Место</label>
      <select className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white" value={bedId} onChange={(e) => setBedId(e.target.value)}>
        <option value="">Выберите место</option>
        {rooms.map((room) => (
          <optgroup key={room.id} label={room.name}>
            {room.beds.map((bed) => (
              <option key={bed.id} value={bed.id} disabled={bed.occupied && bed.id !== preselectedBed}>
                {bed.label} {bed.occupied ? "(занято)" : ""}
              </option>
            ))}
          </optgroup>
        ))}
      </select>

      <div className="flex gap-3 mt-3">
        <div className="flex-1">
          <label className="text-xs font-semibold text-inkSoft block mb-1">Заезд</label>
          <input type="date" className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
        </div>
        <div className="flex-1">
          <label className="text-xs font-semibold text-inkSoft block mb-1">Выезд</label>
          <input type="date" className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
        </div>
      </div>

      <label className="text-xs font-semibold text-inkSoft block mt-3 mb-1">Стоимость проживания (₸)</label>
      <input type="number" className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white" value={costTotal} onChange={(e) => setCostTotal(e.target.value)} placeholder="0" />

      <div className="flex gap-3 mt-3">
        <div className="flex-1">
          <label className="text-xs font-semibold text-inkSoft block mb-1">Сумма оплаты сейчас (₸)</label>
          <input type="number" className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white" value={initialPaymentAmount} onChange={(e) => setInitialPaymentAmount(e.target.value)} placeholder="0" />
        </div>
        <div className="flex-1">
          <label className="text-xs font-semibold text-inkSoft block mb-1">Способ оплаты</label>
          <select className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as any)}>
            <option value="CASH">Наличные</option>
            <option value="CASHLESS">Безналичные</option>
          </select>
        </div>
      </div>

      <label className="text-xs font-semibold text-inkSoft block mt-3 mb-1">Комментарий</label>
      <textarea className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} />

      {error && <div className="text-brick text-xs mt-3">{error}</div>}

      <button
        onClick={submit}
        disabled={!canSave || busy}
        className="w-full bg-navy text-white rounded-lg py-3 text-sm font-semibold mt-5 disabled:opacity-50"
      >
        {busy ? "Заселяем…" : "Заселить"}
      </button>
    </div>
  );
}
