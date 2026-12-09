/* Вход через Telegram: проверка initData миниапа.
   Telegram подписывает строку параметров HMAC-SHA256 ключом, выведенным из токена бота:
   secret = HMAC_SHA256(key="WebAppData", data=bot_token), hash = hex(HMAC_SHA256(key=secret, data=data_check_string)).
   data_check_string — все пары key=value, кроме hash (и signature), по алфавиту, через \n. */
import { createHmac, timingSafeEqual } from 'node:crypto';

export class AuthError extends Error {
  constructor(code, msg) { super(msg); this.code = code; this.status = 401; }
}

export function checkInitData(initData, botToken, { maxAgeSec = 86400, now = Date.now() } = {}) {
  if (!initData || typeof initData !== 'string') throw new AuthError('no_init_data', 'Нет initData');
  if (!botToken) throw new AuthError('no_bot_token', 'Сервер не настроен: нет токена бота');
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash || !/^[0-9a-f]{64}$/i.test(hash)) throw new AuthError('bad_hash', 'Подпись initData не найдена');
  const pairs = [];
  for (const [k, v] of params) if (k !== 'hash') pairs.push(`${k}=${v}`);
  pairs.sort();
  const secret = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const calc = createHmac('sha256', secret).update(pairs.join('\n')).digest();
  const got = Buffer.from(hash, 'hex');
  if (got.length !== calc.length || !timingSafeEqual(got, calc)) throw new AuthError('bad_hash', 'Подпись initData не сходится');
  const authDate = Number(params.get('auth_date'));
  if (!authDate) throw new AuthError('bad_init_data', 'В initData нет auth_date');
  if (now / 1000 - authDate > maxAgeSec) throw new AuthError('auth_expired', 'initData устарел, открой Блип заново');
  let user;
  try { user = JSON.parse(params.get('user') || 'null'); } catch { user = null; }
  if (!user || !Number.isSafeInteger(user.id)) throw new AuthError('bad_init_data', 'В initData нет пользователя');
  return {
    user: { id: user.id, username: user.username || null, firstName: user.first_name || '', lang: user.language_code || 'ru', isBot: !!user.is_bot },
    startParam: params.get('start_param') || null,
    authDate,
  };
}

/* Для тестов и локальной разработки: собрать подписанный initData */
export function signInitData(fields, botToken) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(fields)) params.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
  const pairs = [...params].map(([k, v]) => `${k}=${v}`).sort();
  const secret = createHmac('sha256', 'WebAppData').update(botToken).digest();
  params.set('hash', createHmac('sha256', secret).update(pairs.join('\n')).digest('hex'));
  return params.toString();
}
