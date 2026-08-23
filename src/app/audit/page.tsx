"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { useAuth } from "@/components/AuthProvider";

interface AuditItem {
  id: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  oldValue: any;
  newValue: any;
  createdAt: string;
  actor: { firstName: string | null; lastName: string | null; username: string | null; role: string };
}

const ACTION_LABELS: Record<string, string> = {
  "auth.login": "Вход в систему",
  "auth.dev_login": "Вход (dev)",
  "user.owner_bootstrap": "Создание первого владельца",
  "user.create": "Добавлен администратор",
  "user.block": "Администратор заблокирован",
  "user.unblock": "Администратор разблокирован",
  "guest.update": "Изменены данные гостя",
  "stay.checkin": "Заселение",
  "stay.checkout": "Выселение",
  "stay.update": "Изменено проживание",
  "payment.create": "Добавлен платёж",
  "payment.correct": "Исправлен платёж",
  "refund.create": "Возврат",
  "cashTransfer.create": "Создана передача денег",
  "cashTransfer.confirm": "Передача подтверждена",
  "cashTransfer.reject": "Передача отклонена",
  "room.create": "Добавлена комната",
  "bed.create": "Добавлено место",
  "owner.access_denied": "⚠️ Попытка доступа к разделу владельца",
};

function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString("ru-RU");
}

export default function AuditPage() {
  const { effectiveRole } = useAuth();
  const [logs, setLogs] = useState<AuditItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (effectiveRole !== "OWNER") return;
    apiFetch<{ logs: AuditItem[] }>("/api/audit?pageSize=100")
      .then((r) => setLogs(r.logs))
      .finally(() => setLoading(false));
  }, [effectiveRole]);

  if (effectiveRole !== "OWNER") {
    return <div className="px-4 pt-5 text-sm text-inkSoft">Недостаточно прав для просмотра этого раздела.</div>;
  }

  return (
    <div className="px-4 pt-5 pb-8">
      <div className="font-display text-lg font-bold mb-4">Аудит</div>

      {loading && <div className="text-sm text-inkSoft">Загрузка…</div>}

      <div className="flex flex-col gap-2">
        {logs.map((log) => (
          <div
            key={log.id}
            className={`bg-white border rounded-lg p-3 text-xs ${
              log.action === "owner.access_denied" ? "border-brick" : "border-line"
            }`}
          >
            <div className="font-semibold">{ACTION_LABELS[log.action] || log.action}</div>
            <div className="text-inkSoft">
              {log.actor.firstName || log.actor.username} ({log.actor.role === "OWNER" ? "владелец" : "админ"}) ·{" "}
              {fmtDateTime(log.createdAt)}
            </div>
            {(log.oldValue || log.newValue) && (
              <div className="mt-1 text-[10px] text-inkSoft bg-paperDim rounded p-1.5 break-all">
                {log.oldValue && <div>Было: {JSON.stringify(log.oldValue)}</div>}
                {log.newValue && <div>Стало: {JSON.stringify(log.newValue)}</div>}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
