/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Telegram открывает Mini App в iframe — разрешаем встраивание.
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "ALLOWALL" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self' https://web.telegram.org https://telegram.org https://*.telegram.org https://telegram.me;" },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
