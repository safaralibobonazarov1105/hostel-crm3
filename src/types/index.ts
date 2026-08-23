// Общие типы предметной области. Продублированы как строковые union
// (а не импортом enum из @prisma/client), чтобы клиентские компоненты
// не тянули за собой Prisma Client — он предназначен только для
// серверного кода (API routes, src/lib/db.ts).

export type Role = "OWNER" | "ADMIN";
export type UserStatus = "ACTIVE" | "BLOCKED";
export type PaymentMethod = "CASH" | "CASHLESS";
export type TransferStatus = "PENDING" | "CONFIRMED" | "REJECTED";

export interface SessionUser {
  id: string;
  telegramId: string;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  role: Role;
  status: UserStatus;
}
