import crypto from 'node:crypto';

export interface VerifiedEitaaUser {
  id: string;
  firstName: string;
  lastName: string;
  username?: string;
  authDate: number;
  rawParams: Record<string, string>;
}

/**
 * Validates Eitaa Mini App `initData` on the server using the official HMAC-SHA256
 * protocol documented at https://github.com/eitaa/Documentation:
 *
 * 1. Parse URL query string parameters.
 * 2. Extract and remove `hash`.
 * 3. Sort remaining key=value pairs alphabetically and join with '\n'.
 * 4. secret_key = HMAC_SHA256(key = "WebAppData", message = EITAA_BOT_TOKEN)
 * 5. calculated_hash = HMAC_SHA256(key = secret_key, message = data_check_string).hex()
 * 6. Compare using timingSafeEqual.
 */
export function verifyEitaaInitData(
  initData: string,
  botToken: string | undefined,
  maxAgeSeconds = 86400,
): { valid: boolean; user?: VerifiedEitaaUser; reason?: string } {
  if (!initData || typeof initData !== 'string') {
    return { valid: false, reason: 'اطلاعات اولیه ایتا ارسال نشده است.' };
  }
  if (!botToken || botToken.trim() === '') {
    return { valid: false, reason: 'توکن ربات ایتا (EITAA_BOT_TOKEN) روی سرور تنظیم نشده است.' };
  }

  try {
    const params = new URLSearchParams(initData);
    const receivedHash = params.get('hash');
    if (!receivedHash || !/^[a-fA-F0-9]{64}$/.test(receivedHash)) {
      return { valid: false, reason: 'امضای دیجیتال ایتا معتبر نیست.' };
    }

    const entries: string[] = [];
    const rawParams: Record<string, string> = {};
    params.forEach((value, key) => {
      rawParams[key] = value;
      if (key !== 'hash') {
        entries.push(`${key}=${value}`);
      }
    });
    entries.sort();
    const dataCheckString = entries.join('\n');

    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
    const computedHash = crypto
      .createHmac('sha256', secretKey)
      .update(dataCheckString)
      .digest('hex');

    const receivedBuf = Buffer.from(receivedHash.toLowerCase(), 'hex');
    const computedBuf = Buffer.from(computedHash.toLowerCase(), 'hex');
    if (
      receivedBuf.length !== computedBuf.length ||
      !crypto.timingSafeEqual(receivedBuf, computedBuf)
    ) {
      return { valid: false, reason: 'اعتبارسنجی امضای سرور ایتا ناموفق بود.' };
    }

    const authDate = Number(params.get('auth_date') ?? '0');
    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(authDate) || authDate <= 0 || nowSec - authDate > maxAgeSeconds) {
      return { valid: false, reason: 'مهلت نشست احراز هویت ایتا منقضی شده است.' };
    }

    const userJson = params.get('user');
    if (!userJson) {
      return { valid: false, reason: 'اطلاعات کاربری در داده ایتا موجود نیست.' };
    }

    const parsedUser = JSON.parse(userJson) as {
      id?: number | string;
      first_name?: string;
      last_name?: string;
      username?: string;
    };

    if (!parsedUser.id) {
      return { valid: false, reason: 'شناسه کاربری ایتا یافت نشد.' };
    }

    return {
      valid: true,
      user: {
        id: String(parsedUser.id),
        firstName: String(parsedUser.first_name ?? '').trim(),
        lastName: String(parsedUser.last_name ?? '').trim(),
        username: parsedUser.username,
        authDate,
        rawParams,
      },
    };
  } catch {
    return { valid: false, reason: 'خطا در تحلیل اطلاعات اولیه ایتا.' };
  }
}
