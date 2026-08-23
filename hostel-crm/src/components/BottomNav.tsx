"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "./AuthProvider";

const ADMIN_ITEMS = [
  { href: "/dashboard", label: "Главная", icon: "🏠" },
  { href: "/guests", label: "Гости", icon: "👥" },
  { href: "/places", label: "Места", icon: "🛏️" },
  { href: "/payments", label: "Оплаты", icon: "💰" },
  { href: "/cash", label: "Касса", icon: "🧾" },
];

const OWNER_ITEMS = [
  { href: "/dashboard", label: "Главная", icon: "🏠" },
  { href: "/guests", label: "Гости", icon: "👥" },
  { href: "/places", label: "Места", icon: "🛏️" },
  { href: "/cash", label: "Касса", icon: "🧾" },
  { href: "/settings", label: "Ещё", icon: "⚙️" },
];

export function BottomNav() {
  const { effectiveRole, user } = useAuth();
  const pathname = usePathname();

  // В нижней навигации не более 5 пунктов (мобильный UX), поэтому
  // для OWNER показываем базовые + важнейшие; полный список — на
  // экране "Настройки".
  const items = effectiveRole === "OWNER" ? OWNER_ITEMS : ADMIN_ITEMS;

  if (!user) return null;

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-line flex z-40 pb-[env(safe-area-inset-bottom)]">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + "/");
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex-1 flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold ${
              active ? "text-navy" : "text-inkSoft"
            }`}
          >
            <span className="text-base leading-none">{item.icon}</span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
