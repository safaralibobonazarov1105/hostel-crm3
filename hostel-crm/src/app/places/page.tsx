"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { useAuth } from "@/components/AuthProvider";

interface RoomData {
  id: string;
  name: string;
  beds: {
    id: string;
    label: string;
    occupied: boolean;
    guest: { stayId: string; firstName: string; lastName: string | null; checkOut: string } | null;
  }[];
}

export default function PlacesPage() {
  const router = useRouter();
  const { effectiveRole } = useAuth();
  const [rooms, setRooms] = useState<RoomData[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddRoom, setShowAddRoom] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ rooms: RoomData[] }>("/api/rooms");
      setRooms(res.rooms);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="px-4 pt-5 pb-8">
      <div className="flex items-center justify-between mb-4">
        <div className="font-display text-lg font-bold">Места</div>
        {effectiveRole === "OWNER" && (
          <button onClick={() => setShowAddRoom(true)} className="bg-navy text-white rounded-lg px-3 py-1.5 text-xs font-semibold">
            + Комната
          </button>
        )}
      </div>

      {loading && <div className="text-sm text-inkSoft">Загрузка…</div>}

      <div className="flex flex-col gap-4">
        {rooms.map((room) => (
          <div key={room.id}>
            <div className="font-display font-bold text-sm mb-2">
              {room.name} <span className="text-inkSoft font-normal text-xs">· {room.beds.length} мест</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {room.beds.map((bed) => (
                <button
                  key={bed.id}
                  onClick={() =>
                    bed.occupied
                      ? router.push(`/guests/${bed.guest!.stayId}`)
                      : router.push(`/guests/new?bedId=${bed.id}`)
                  }
                  className={`rounded-xl border-2 p-2.5 text-left ${
                    bed.occupied ? "border-brick bg-brickBg" : "border-green bg-greenBg"
                  }`}
                >
                  <div className="text-[11px] font-semibold flex items-center gap-1">
                    <span>{bed.occupied ? "🔴" : "🟢"}</span> {bed.label}
                  </div>
                  {bed.occupied && bed.guest && (
                    <div className="text-[10px] text-inkSoft mt-0.5 truncate">{bed.guest.firstName}</div>
                  )}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {showAddRoom && <AddRoomModal onClose={() => setShowAddRoom(false)} onSaved={load} />}
    </div>
  );
}

function AddRoomModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState("");
  const [bedsCount, setBedsCount] = useState("4");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      await apiFetch("/api/rooms", { method: "POST", body: JSON.stringify({ name: name.trim(), bedsCount: Number(bedsCount) }) });
      onSaved();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-end z-50" onClick={onClose}>
      <div className="bg-paper w-full rounded-t-2xl p-4" onClick={(e) => e.stopPropagation()}>
        <div className="font-display font-bold mb-3">Новая комната</div>
        <label className="text-xs font-semibold text-inkSoft block mb-1">Название</label>
        <input className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-2" value={name} onChange={(e) => setName(e.target.value)} placeholder="Комната №4" />
        <label className="text-xs font-semibold text-inkSoft block mb-1">Количество мест</label>
        <input type="number" className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-3" value={bedsCount} onChange={(e) => setBedsCount(e.target.value)} />
        <button onClick={submit} disabled={busy || !name.trim()} className="w-full bg-navy text-white rounded-lg py-2.5 text-sm font-semibold disabled:opacity-50">
          {busy ? "Создаём…" : "Создать"}
        </button>
      </div>
    </div>
  );
}
