import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { AuthGate } from "@/components/AuthGate";
import { BottomNav } from "@/components/BottomNav";

export const metadata: Metadata = {
  title: "Hostel CRM",
  description: "Учёт гостей, мест, оплат и кассы хостела",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <head>
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
      </head>
      <body>
        <AuthProvider>
          <AuthGate>
            <div className="pb-16 min-h-screen">{children}</div>
            <BottomNav />
          </AuthGate>
        </AuthProvider>
      </body>
    </html>
  );
}
