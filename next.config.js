/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Telegram открывает Mini App в iframe. X-Frame-Options не имеет
  // стандартного значения "разрешить всем" (ALLOW-FROM устарел и не
  // поддерживается большинством браузеров) — правильный современный
  // способ управлять встраиванием это CSP frame-ancestors, поэтому
  // X-Frame-Options здесь намеренно не отправляется.
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'self' https://web.telegram.org https://telegram.org;",
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
