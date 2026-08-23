"use client";

import { useEffect, useState, useCallback } from "react";
import { apiFetch, ApiError } from "@/lib/api-client";
import { useAuth } from "@/components/AuthProvider";

interface UserRow {
  id: string;
  telegramId: string;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  role: "OWNER" | "ADMIN";
  status: "ACTIVE" | "BLOCKED";
}

export default function UsersPage() {
  const { effectiveRole } = useAuth();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ users: UserRow[] }>("/api/users");
      setUsers(res.users);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (effectiveRole === "OWNER") load();
  }, [effectiveRole, load]);

  if (effectiveRole !== "OWNER") {
    return <div className="px-4 pt-5 text-sm text-inkSoft">Недостаточно прав для просмотра этого раздела.</div>;
  }

  const toggleBlock = async (u: UserRow) => {
    try {
      await apiFetch(`/api/users/${u.id}/${u.status === "ACTIVE" ? "block" : "unblock"}`, { method: "POST" });
      load();
    } catch (e) {
      alert(e instanceof ApiError ? e.message : "Ошибка");
    }
  };

  return (
    <div className="px-4 pt-5 pb-8">
      <div className="flex justify-between items-center mb-4">
        <div className="font-display text-lg font-bold">Пользователи</div>
        <button onClick={() => setShowAdd(true)} className="bg-navy text-white rounded-lg px-3 py-1.5 text-xs font-semibold">
          + Добавить
        </button>
      </div>

      {loading && <div className="text-sm text-inkSoft">Загрузка…</div>}

      <div className="flex flex-col gap-2">
        {users.map((u) => (
          <div key={u.id} className="bg-white border border-line rounded-xl p-3 flex justify-between items-center">
            <div>
              <div className="text-sm font-semibold">
                {u.firstName} {u.lastName} {u.username && <span className="text-inkSoft font-normal">@{u.username}</span>}
              </div>
              <div className="text-[11px] text-inkSoft">ID: {u.telegramId}</div>
              <div className="flex gap-1.5 mt-1">
                <span className="text-[10px] font-semibold bg-paperDim rounded px-1.5 py-0.5">
                  {u.role === "OWNER" ? "Владелец" : "Администратор"}
                </span>
                <span className={`text-[10px] font-semibold rounded px-1.5 py-0.5 ${u.status === "ACTIVE" ? "bg-greenBg text-green" : "bg-brickBg text-brick"}`}>
                  {u.status === "ACTIVE" ? "Активен" : "Заблокирован"}
                </span>
              </div>
            </div>
            {u.role === "ADMIN" && (
              <button
                onClick={() => toggleBlock(u)}
                className={`text-xs font-semibold rounded-lg px-3 py-1.5 ${
                  u.status === "ACTIVE" ? "bg-brick text-white" : "bg-green text-white"
                }`}
              >
                {u.status === "ACTIVE" ? "Заблокировать" : "Разблокировать"}
              </button>
            )}
          </div>
        ))}
      </div>

      {showAdd && <AddAdminModal onClose={() => setShowAdd(false)} onSaved={load} />}
    </div>
  );
}

function AddAdminModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [telegramId, setTelegramId] = useState("");
  const [firstName, setFirstName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    if (!telegramId.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      await apiFetch("/api/users", { method: "POST", body: JSON.stringify({ telegramId: telegramId.trim(), firstName: firstName.trim() }) });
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
        <div className="font-display font-bold mb-3">Добавить администратора</div>
        <div className="text-[11px] text-inkSoft mb-3">
          Узнать Telegram ID можно, например, через бота @userinfobot — попросите
          будущего администратора написать ему и прислать вам свой ID.
        </div>
        <label className="text-xs font-semibold text-inkSoft block mb-1">Telegram ID</label>
        <input className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-2" value={telegramId} onChange={(e) => setTelegramId(e.target.value)} placeholder="123456789" />
        <label className="text-xs font-semibold text-inkSoft block mb-1">Имя (необязательно)</label>
        <input className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white mb-3" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
        {err && <div className="text-brick text-xs mb-2">{err}</div>}
        <button onClick={submit} disabled={busy || !telegramId.trim()} className="w-full bg-navy text-white rounded-lg py-2.5 text-sm font-semibold disabled:opacity-50">
          {busy ? "Добавляем…" : "Добавить"}
        </button>
      </div>
    </div>
  );
}
