/* Монеты считает только сервер. Каждая проводка — строка журнала с ключом идемпотентности:
   повтор того же запроса (двойной тап, обрыв сети, повтор вебхука) ничего не меняет.
   Баланс в wallets — кэш суммы журнала, в одной транзакции с проводкой, CHECK не даёт уйти в минус.
   Перед проводкой кошелёк блокируется (FOR UPDATE), поэтому два параллельных списания не проходят оба. */
import { AppError } from '../errors.js';

export class NotEnoughCoins extends AppError {
  constructor(need, have) {
    super(402, 'not_enough_coins', `Нужно ${need} монет, у тебя ${have}`, { need, have, action: 'earn' });
  }
}

export async function lockWallet(t, userId) {
  await t.query('INSERT INTO wallets(user_id) VALUES ($1) ON CONFLICT DO NOTHING', [userId]);
  return (await t.query('SELECT balance FROM wallets WHERE user_id=$1 FOR UPDATE', [userId])).rows[0].balance;
}

export async function balance(db, userId) {
  const r = await db.query('SELECT balance FROM wallets WHERE user_id=$1', [userId]);
  return r.rows[0]?.balance ?? 0;
}

/* Проводка внутри уже открытой транзакции. Возвращает {applied, balance, entry}. */
export async function post(t, { userId, delta, kind, ref = null, key, meta = {} }) {
  if (!key) throw new Error('post: нужен ключ идемпотентности');
  if (!Number.isInteger(delta) || delta === 0) throw new Error('post: delta — ненулевое целое');
  const have = await lockWallet(t, userId);
  const prev = await t.query('SELECT id, delta, kind FROM ledger WHERE user_id=$1 AND idem_key=$2', [userId, key]);
  if (prev.rows.length) return { applied: false, balance: have, entry: prev.rows[0] };
  if (have + delta < 0) throw new NotEnoughCoins(-delta, have);
  const e = await t.query(
    'INSERT INTO ledger(user_id, delta, kind, ref, idem_key, meta) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, delta, kind',
    [userId, delta, kind, ref, key, JSON.stringify(meta)]);
  const b = await t.query('UPDATE wallets SET balance=balance+$2, updated_at=now() WHERE user_id=$1 RETURNING balance', [userId, delta]);
  return { applied: true, balance: b.rows[0].balance, entry: e.rows[0] };
}

export const spend = (t, { userId, price, kind, ref, key, meta }) =>
  price > 0 ? post(t, { userId, delta: -price, kind, ref, key, meta }) : lockWallet(t, userId).then(b => ({ applied: false, balance: b }));

/* Возврат за неудавшуюся платную операцию: ровно один раз и не больше, чем списали */
export async function refund(t, userId, origKey, reason) {
  const o = await t.query('SELECT delta, kind, ref FROM ledger WHERE user_id=$1 AND idem_key=$2', [userId, origKey]);
  const row = o.rows[0];
  if (!row || row.delta >= 0) return { applied: false };
  return post(t, { userId, delta: -row.delta, kind: 'refund', ref: row.ref, key: 'refund:' + origKey, meta: { of: row.kind, reason } });
}

/* Сколько монет человек получил по этому виду наград за период: для потолков */
export async function earnedSince(t, userId, kinds, sinceSql) {
  const r = await t.query(
    `SELECT COALESCE(sum(delta),0)::int AS s, count(*)::int AS n FROM ledger
      WHERE user_id=$1 AND kind = ANY($2) AND delta > 0 AND created_at > now() - $3::interval`,
    [userId, kinds, sinceSql]);
  return r.rows[0];
}

/* Награда с потолком: {kind, amount, cap: {count, per}} — не больше count наград за период per.
   Сверх потолка — тихо ничего, без ошибки: человек не должен упираться в «ошибку» за отклик. */
export async function reward(t, { userId, kind, amount, ref, key, cap, meta }) {
  if (!amount) return { applied: false, reason: 'zero' };
  await lockWallet(t, userId);
  const dup = await t.query('SELECT 1 FROM ledger WHERE user_id=$1 AND idem_key=$2', [userId, key]);
  if (dup.rows.length) return { applied: false, reason: 'already' };
  if (cap) {
    const got = await earnedSince(t, userId, [kind], cap.per);
    if (got.n >= cap.count) return { applied: false, reason: 'cap' };
  }
  const r = await post(t, { userId, delta: amount, kind, ref, key, meta });
  return { ...r, reason: 'ok' };
}

export async function history(db, userId, limit = 50) {
  return (await db.query('SELECT delta, kind, ref, meta, created_at FROM ledger WHERE user_id=$1 ORDER BY id DESC LIMIT $2', [userId, limit])).rows;
}
