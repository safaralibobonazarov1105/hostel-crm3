import { PrismaClient } from "@prisma/client";

// Стандартный паттерн синглтона для Next.js (dev hot-reload не плодит
// новые подключения к базе данных).
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
