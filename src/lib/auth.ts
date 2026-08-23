import { SignJWT, jwtVerify } from "jose";
import { NextRequest } from "next/server";
import { db } from "./db";
import type { Role, UserStatus } from "@prisma/client";

const SESSION_COOKIE = "hostel_session";
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 дней

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "AUTH_SECRET не задан или слишком короткий (нужно минимум 32 случайных символа). Проверьте .env"
    );
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(userId: string): Promise<string> {
  return await new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecret());
}

async function verifySessionToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    return typeof payload.uid === "string" ? payload.uid : null;
  } catch {
    return null;
  }
}

export interface SessionUser {
  id: string;
  telegramId: string;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  role: Role;
  status: UserStatus;
}

/**
 * Возвращает текущего пользователя, СВЕЖЕ прочитанного из базы данных
 * (не из JWT payload). Это важно: если OWNER заблокировал ADMIN или
 * изменил роль минуту назад, доступ должен закрыться немедленно —
 * а не только после истечения токена.
 */
export async function getCurrentUser(req: NextRequest): Promise<SessionUser | null> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const userId = await verifySessionToken(token);
  if (!userId) return null;

  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return null;

  return {
    id: user.id,
    telegramId: user.telegramId,
    firstName: user.firstName,
    lastName: user.lastName,
    username: user.username,
    role: user.role,
    status: user.status,
  };
}

export const SESSION_COOKIE_NAME = SESSION_COOKIE;
export const SESSION_MAX_AGE = SESSION_TTL_SECONDS;
