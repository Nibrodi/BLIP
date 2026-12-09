/* Люди: вход, стартовые монеты, приглашения, часовой пояс, магазин. */
import { randomBytes } from 'node:crypto';
import { AppError, bad, notFound } from '../errors.js';
import { post, spend, balance } from '../economy/ledger.js';
import { friendReward, checkAchievements } from '../economy/rewards.js';
import { wasDeleted } from './account.js';

/* Первый вход создаёт человека и кошелёк со стартовыми монетами. Приглашение запоминаем, награду даём позже. */
export async function upsertTelegramUser(db, cfg, tg, startParam) {
  return db.tx(async t => {
    const prev = (await t.query('SELECT * FROM users WHERE tg_id=$1', [tg.id])).rows[0];
    if (prev) {
      const u = await t.query('UPDATE users SET username=$2, first_name=$3, last_seen_at=now(), reminded_at=NULL WHERE id=$1 RETURNING *', [prev.id, tg.username, tg.firstName]);
      return { user: u.rows[0], isNew: false };
    }
    const u = (await t.query(`INSERT INTO users(tg_id, username, first_name, lang) VALUES ($1,$2,$3,$4) RETURNING *`, [tg.id, tg.username, tg.firstName, tg.lang || 'ru'])).rows[0];
    /* удалил аккаунт и зашёл снова: всё с нуля, но без стартовых монет и без награды пригласившему */
    const returning = await wasDeleted(t, cfg, tg.id);
    if (cfg.rewards.start && !returning) await post(t, { userId: u.id, delta: cfg.rewards.start, kind: 'start', key: 'start' });
    const code = returning ? null : /^inv_([a-z0-9]{6,16})$/i.exec(startParam || '')?.[1];
    if (code) {
      const inv = (await t.query('SELECT * FROM invites WHERE code=$1 AND joined_user_id IS NULL FOR UPDATE', [code.toLowerCase()])).rows[0];
      if (inv && inv.user_id !== u.id) {
        await t.query('UPDATE invites SET joined_user_id=$2, joined_at=now() WHERE code=$1', [inv.code, u.id]);
        await t.query('UPDATE users SET invited_by=$2, invite_code=$3 WHERE id=$1', [u.id, inv.user_id, inv.code]);
        u.invited_by = inv.user_id;
      }
    }
    return { user: u, isNew: true, returning };
  });
}

/* Друг засчитывается пригласившему, когда сам запустил первый поиск (а не просто открыл ссылку) */
export async function onFirstSearch(db, cfg, userId) {
  return db.tx(async t => {
    const u = (await t.query('SELECT invited_by, invite_code FROM users WHERE id=$1', [userId])).rows[0];
    if (!u?.invited_by) return null;
    const r = await friendReward(t, cfg, u.invited_by, userId);
    if (r.applied) {
      await t.query('UPDATE invites SET rewarded_at=now() WHERE code=$1', [u.invite_code]);
      await checkAchievements(t, u.invited_by);
    }
    return r;
  });
}

export async function createInvite(db, userId, name) {
  const pending = (await db.query('SELECT count(*)::int AS n FROM invites WHERE user_id=$1 AND joined_user_id IS NULL', [userId])).rows[0].n;
  if (pending >= 50) throw bad('too_many_invites', 'Слишком много неотправленных приглашений. Удали ненужные');
  const code = randomBytes(6).toString('hex');
  await db.query('INSERT INTO invites(code, user_id, name) VALUES ($1,$2,$3)', [code, userId, String(name || '').trim().slice(0, 40)]);
  return { code, startParam: `inv_${code}` };
}
export async function deleteInvite(db, userId, code) {
  const r = await db.query('DELETE FROM invites WHERE code=$1 AND user_id=$2 AND joined_user_id IS NULL RETURNING code', [code, userId]);
  if (!r.rows[0]) throw notFound('Приглашение не найдено или друг уже пришёл');
  return { deleted: true };
}
export async function listInvites(db, userId) {
  return (await db.query('SELECT code, name, created_at, joined_at IS NOT NULL AS joined, rewarded_at IS NOT NULL AS counted FROM invites WHERE user_id=$1 ORDER BY created_at DESC', [userId])).rows;
}

/* Пояс меняется не чаще раза в сутки: иначе переводом часов можно получить лишний бесплатный автопоиск */
export async function setTimezone(db, cfg, userId, tz) {
  try { new Intl.DateTimeFormat('ru', { timeZone: tz }); } catch { throw bad('bad_tz', 'Неизвестный часовой пояс'); }
  const u = (await db.query('SELECT tz, tz_changed_at FROM users WHERE id=$1', [userId])).rows[0];
  if (u.tz === tz) return { tz };
  if (u.tz_changed_at && Date.now() - new Date(u.tz_changed_at).getTime() < cfg.limits.tzChangeHours * 3600e3) throw new AppError(429, 'tz_cooldown', 'Часовой пояс можно менять раз в сутки');
  await db.query('UPDATE users SET tz=$2, tz_changed_at=now() WHERE id=$1', [userId, tz]);
  return { tz };
}

export async function setProfile(db, userId, { homeCountry, onboarded } = {}) {
  if (homeCountry !== undefined && homeCountry !== null && !/^[A-Z]{2}$/.test(homeCountry)) throw bad('bad_country', 'Страна — код из двух букв');
  await db.query('UPDATE users SET home_country=COALESCE($2, home_country), onboarded=COALESCE($3, onboarded) WHERE id=$1', [userId, homeCountry ?? null, onboarded ?? null]);
  return { ok: true };
}

/* Скины (src/js/state.js, SKINS) */
export const SKINS = { classic: 0, neon: 1, sonar: 1, pink: 1, rainbow: 1 };

export async function buy(db, cfg, userId, item, idemKey) {
  return db.tx(async t => {
    const u = (await t.query('SELECT owned_skins FROM users WHERE id=$1 FOR UPDATE', [userId])).rows[0];
    if (item === 'boost') {
      const r = await spend(t, { userId, price: cfg.prices.boost, kind: 'boost', key: `boost:${idemKey}` });
      if (r.applied) await t.query('UPDATE users SET boosts=boosts+1 WHERE id=$1', [userId]);
      return { item, balance: r.balance };
    }
    const skin = /^skin:(\w+)$/.exec(item)?.[1];
    if (!skin || !(skin in SKINS)) throw bad('bad_item', 'Такого в магазине нет');
    if (u.owned_skins.includes(skin)) { await t.query('UPDATE users SET skin=$2 WHERE id=$1', [userId, skin]); return { item, already: true }; }
    const r = await spend(t, { userId, price: SKINS[skin] ? cfg.prices.skin : 0, kind: 'skin', ref: skin, key: `skin:${skin}` });
    await t.query('UPDATE users SET owned_skins=array_append(owned_skins, $2), skin=$2 WHERE id=$1', [userId, skin]);
    return { item, balance: r.balance };
  });
}

export async function me(db, cfg, userId) {
  const u = (await db.query('SELECT id, tg_id, username, first_name, tz, home_country, plus_until, skin, owned_skins, boosts, onboarded, created_at FROM users WHERE id=$1', [userId])).rows[0];
  return {
    user: u, balance: await balance(db, userId),
    prices: cfg.prices, limits: { radarMax: cfg.limits.radarMax, manualRunsPerDay: cfg.limits.manualRunsPerDay, cooldownMin: cfg.limits.cooldownMin, schedSlotsMax: cfg.limits.schedSlotsMax },
    region: cfg.region, ai: { provider: cfg.ai.provider },
  };
}
