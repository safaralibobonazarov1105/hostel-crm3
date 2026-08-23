/**
 * Тестовые данные для локальной разработки.
 * Запуск: npm run db:seed
 *
 * НЕ запускайте этот скрипт на production-базе — он создаёт
 * тестового OWNER/ADMIN и тестовых гостей поверх текущих данных.
 * Реальный первый OWNER создаётся автоматически при первом входе
 * через Telegram (см. OWNER_TELEGRAM_ID в .env), сидинг для этого
 * не нужен.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Сидинг тестовых данных…");

  const ownerTelegramId = process.env.SEED_OWNER_TELEGRAM_ID || "100000001";
  const adminTelegramId = process.env.SEED_ADMIN_TELEGRAM_ID || "100000002";

  const owner = await prisma.user.upsert({
    where: { telegramId: ownerTelegramId },
    update: {},
    create: {
      telegramId: ownerTelegramId,
      firstName: "Тестовый",
      lastName: "Владелец",
      role: "OWNER",
      status: "ACTIVE",
    },
  });

  const admin = await prisma.user.upsert({
    where: { telegramId: adminTelegramId },
    update: {},
    create: {
      telegramId: adminTelegramId,
      firstName: "Тестовый",
      lastName: "Администратор",
      role: "ADMIN",
      status: "ACTIVE",
    },
  });

  console.log(`OWNER: telegramId=${owner.telegramId} (используйте для dev-login)`);
  console.log(`ADMIN: telegramId=${admin.telegramId} (используйте для dev-login)`);

  const roomsData = [
    { name: "Комната №1", bedsCount: 4 },
    { name: "Комната №2", bedsCount: 6 },
    { name: "Комната №3", bedsCount: 8 },
  ];

  const rooms = [];
  for (const r of roomsData) {
    const existing = await prisma.room.findFirst({ where: { name: r.name } });
    if (existing) {
      rooms.push(existing);
      continue;
    }
    const room = await prisma.room.create({
      data: {
        name: r.name,
        beds: { create: Array.from({ length: r.bedsCount }, (_, i) => ({ label: `Место ${i + 1}` })) },
      },
      include: { beds: true },
    });
    rooms.push(room);
  }

  const allBeds = await prisma.bed.findMany({ where: { roomId: { in: rooms.map((r) => r.id) } } });

  // Пара тестовых гостей, если ещё не заселены
  const activeCount = await prisma.stay.count({ where: { checkedOutAt: null } });
  if (activeCount === 0 && allBeds.length >= 2) {
    const today = new Date();
    const in5days = new Date(today.getTime() + 5 * 86400000);
    const in1day = new Date(today.getTime() + 1 * 86400000);

    const guest1 = await prisma.guest.create({
      data: { firstName: "Ахмад", lastName: "Саидов", phone: "+7 700 000 00 01" },
    });
    const stay1 = await prisma.stay.create({
      data: {
        guestId: guest1.id,
        bedId: allBeds[0].id,
        checkIn: today,
        checkOut: in5days,
        costTotal: 7 * 5000 * 100, // 7 ночей условно по 5000 тг -> тийины
        createdById: admin.id,
      },
    });
    await prisma.payment.create({
      data: { stayId: stay1.id, amount: 70000 * 100, method: "CASH", createdById: admin.id },
    });

    const guest2 = await prisma.guest.create({
      data: { firstName: "Рустам", lastName: "Каримов", phone: "+7 700 000 00 02" },
    });
    await prisma.stay.create({
      data: {
        guestId: guest2.id,
        bedId: allBeds[1].id,
        checkIn: today,
        checkOut: in1day,
        costTotal: 20000 * 100,
        createdById: admin.id,
      },
    });

    console.log("Созданы тестовые гости: Ахмад Саидов (с оплатой), Рустам Каримов (без оплаты, выезд завтра)");
  }

  console.log("Сидинг завершён.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
