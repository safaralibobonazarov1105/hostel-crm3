import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: true, message }, { status });
}

export function zodErrorResponse(err: ZodError) {
  const first = err.errors[0];
  return jsonError(first?.message || "Некорректные данные", 422);
}

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}
