import { z } from "zod";

// Суммы и стоимость приходят с фронтенда в тенге (не в тийинах) —
// человекочитаемые числа. Здесь же конвертируем в тийины (int).
const tengeToMinor = z
  .number()
  .nonnegative("Сумма не может быть отрицательной")
  .transform((v) => Math.round(v * 100));

const positiveTengeToMinor = z
  .number()
  .positive("Сумма должна быть больше нуля")
  .transform((v) => Math.round(v * 100));

export const checkinSchema = z
  .object({
    firstName: z.string().trim().min(1, "Укажите имя"),
    lastName: z.string().trim().optional().default(""),
    phone: z.string().trim().optional().default(""),
    bedId: z.string().min(1, "Выберите место"),
    checkIn: z.coerce.date(),
    checkOut: z.coerce.date(),
    costTotal: tengeToMinor,
    initialPaymentAmount: tengeToMinor.optional().default(0),
    paymentMethod: z.enum(["CASH", "CASHLESS"]).optional().default("CASH"),
    comment: z.string().trim().optional().default(""),
  })
  .refine((d) => d.checkOut > d.checkIn, {
    message: "Дата выезда должна быть позже даты заезда",
    path: ["checkOut"],
  });

export const guestUpdateSchema = z.object({
  firstName: z.string().trim().min(1).optional(),
  lastName: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  comment: z.string().trim().optional(),
});

export const stayUpdateSchema = z
  .object({
    bedId: z.string().optional(),
    checkIn: z.coerce.date().optional(),
    checkOut: z.coerce.date().optional(),
    costTotal: tengeToMinor.optional(),
  })
  .refine((d) => !(d.checkIn && d.checkOut) || d.checkOut > d.checkIn, {
    message: "Дата выезда должна быть позже даты заезда",
    path: ["checkOut"],
  });

export const paymentCreateSchema = z.object({
  stayId: z.string().min(1),
  amount: positiveTengeToMinor,
  method: z.enum(["CASH", "CASHLESS"]),
  comment: z.string().trim().optional().default(""),
});

export const paymentCorrectionSchema = z.object({
  paymentId: z.string().min(1),
  newAmount: positiveTengeToMinor,
  reason: z.string().trim().min(1, "Укажите причину исправления"),
});

export const refundPreviewSchema = z.object({
  stayId: z.string().min(1),
});

export const refundCreateSchema = z.object({
  stayId: z.string().min(1),
  amount: positiveTengeToMinor,
  method: z.enum(["CASH", "CASHLESS"]),
  reason: z.string().trim().optional().default(""),
});

export const cashTransferCreateSchema = z.object({
  amount: positiveTengeToMinor,
  method: z.enum(["CASH", "CASHLESS"]),
  comment: z.string().trim().optional().default(""),
});

export const userCreateSchema = z.object({
  telegramId: z.string().min(1, "Укажите Telegram ID"),
  firstName: z.string().trim().optional().default(""),
  lastName: z.string().trim().optional().default(""),
  username: z.string().trim().optional().default(""),
});

export const roomCreateSchema = z.object({
  name: z.string().trim().min(1, "Укажите название комнаты"),
  bedsCount: z.coerce.number().int().min(1).max(50),
});
