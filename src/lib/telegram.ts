import crypto from "crypto";

export interface TelegramUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
}

interface VerifyResult {
  ok: boolean;
  user?: TelegramUser;
  error?: string;
}

// Максимальный возраст initData, после которого он считается
// просроченным (защита от replay-атак старой ссылкой/скриншотом).
const MAX_AUTH_AGE_SECONDS = 24 * 60 * 60; // 24 часа

/**
 * Проверяет подпись Telegram WebApp initData на сервере.
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-web-app
 *
 * НИКОГДА не доверяйте initDataUnsafe с клиента — только результат
 * этой проверки, выполненной здесь, на backend, с BOT_TOKEN, который
 * никогда не попадает во frontend.
 */
export function verifyTelegramInitData(initData: string, botToken: string): VerifyResult {
  if (!initData || !botToken) {
    return { ok: false, error: "missing_init_data_or_token" };
  }

  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return { ok: false, error: "no_hash" };
  params.delete("hash");

  const authDate = Number(params.get("auth_date") || 0);
  if (!authDate) return { ok: false, error: "no_auth_date" };
  const ageSeconds = Math.floor(Date.now() / 1000) - authDate;
  if (ageSeconds > MAX_AUTH_AGE_SECONDS || ageSeconds < -60) {
    return { ok: false, error: "expired" };
  }

  const dataCheckArr: string[] = [];
  Array.from(params.keys())
    .sort()
    .forEach((key) => {
      dataCheckArr.push(`${key}=${params.get(key)}`);
    });
  const dataCheckString = dataCheckArr.join("\n");

  // secret_key = HMAC_SHA256(key="WebAppData", data=bot_token)
  const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
  // computed_hash = HMAC_SHA256(key=secret_key, data=data_check_string)
  const computedHash = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");

  // Сравнение с постоянным временем выполнения, чтобы не допустить
  // тайминг-атаку на побайтовое сравнение хэша.
  const ok = timingSafeEqualHex(computedHash, hash);
  if (!ok) return { ok: false, error: "bad_signature" };

  const userRaw = params.get("user");
  if (!userRaw) return { ok: false, error: "no_user" };

  try {
    const user = JSON.parse(userRaw) as TelegramUser;
    if (!user.id) return { ok: false, error: "no_user_id" };
    return { ok: true, user };
  } catch {
    return { ok: false, error: "bad_user_json" };
  }
}

function timingSafeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
