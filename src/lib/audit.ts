import { db } from "./db";
import type { Prisma } from "@prisma/client";

interface AuditParams {
  actorId: string;
  action: string; // например "guest.update", "stay.checkin", "cashTransfer.confirm"
  entityType?: string;
  entityId?: string;
  oldValue?: Prisma.InputJsonValue | null;
  newValue?: Prisma.InputJsonValue | null;
}

/**
 * Пишет одну запись в audit_logs. Вызывается после КАЖДОГО значимого
 * мутирующего действия (см. спецификацию, раздел "Аудит"). Записи
 * никогда не удаляются и не редактируются.
 */
export async function writeAudit(params: AuditParams) {
  await db.auditLog.create({
    data: {
      actorId: params.actorId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      oldValue: params.oldValue ?? undefined,
      newValue: params.newValue ?? undefined,
    },
  });
}
