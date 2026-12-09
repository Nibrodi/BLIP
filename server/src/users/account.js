/* Данные человека: полное удаление аккаунта и сроки хранения.
   Что обещано в политике (src/legal/privacy.html):
   - «Удалить мои данные» в приложении и /deletedata в боте стирают всё, кроме записей о покупках;
   - аккаунт и резюме живут 12 месяцев без входа, за 2 недели до удаления напоминаем в бот;
   - найденная вакансия хранится 90 дней после последнего действия с ней, журнал действий 30 дней. */
import { createHmac } from 'node:crypto';

export function goneHash(cfg, tgId) {
  return createHmac('sha256', cfg.resumeKey || 'blip-dev-key').update(`tg:${tgId}`).digest('hex');
}

export async function wasDeleted(t, cfg, tgId) {
  return !!(await t.query('SELECT 1 FROM gone_accounts WHERE tg_hash=$1', [goneHash(cfg, tgId)])).rows[0];
}

/* Стирает всё о человеке. Остаются: покупки (без связи с человеком) и отпечаток Telegram id против повторных стартовых монет. */
export async function deleteAccount(db, cfg, userId) {
  return db.tx(async t => {
    const u = (await t.query('SELECT id, tg_id FROM users WHERE id=$1 FOR UPDATE', [userId])).rows[0];
    if (!u) return { deleted: false };
    if (u.tg_id != null) await t.query('INSERT INTO gone_accounts(tg_hash) VALUES ($1) ON CONFLICT (tg_hash) DO UPDATE SET gone_at=now()', [goneHash(cfg, u.tg_id)]);
    /* таблицы без внешнего ключа на users */
    await t.query('DELETE FROM events WHERE user_id=$1', [userId]);
    await t.query('DELETE FROM idempotency WHERE user_id=$1', [userId]);
    await t.query(`DELETE FROM settings WHERE k LIKE $1`, [`nocoins:${userId}:%`]);
    /* остальное (кошелёк, журнал монет, резюме, радары, вакансии радаров, приглашения, игры) уходит каскадом;
       payments.user_id и invites.joined_user_id обнуляются */
    await t.query('DELETE FROM users WHERE id=$1', [userId]);
    return { deleted: true };
  });
}

/* Раз в сутки: напоминания, удаление неактивных, старые вакансии радаров и журнал */
export async function retention(db, cfg, { notify = null, now = new Date() } = {}) {
  const k = cfg.retention, day = 864e5;
  const out = { reminded: 0, deleted: 0, matches: 0, events: 0, gone: 0 };
  const remindBefore = new Date(now - (k.accountDays - k.remindDays) * day);
  const deleteBefore = new Date(now - k.accountDays * day);

  const toRemind = (await db.query('SELECT id FROM users WHERE last_seen_at < $1 AND last_seen_at >= $2 AND reminded_at IS NULL LIMIT 500', [remindBefore, deleteBefore])).rows;
  for (const { id } of toRemind) {
    await db.query('UPDATE users SET reminded_at=$2 WHERE id=$1', [id, now]);
    if (notify) await notify(id, `Давно не виделись! Через ${k.remindDays} дней Блип сотрёт твои радары и резюме. Чтобы сохранить их, просто открой приложение`).catch(() => {});
    out.reminded++;
  }
  /* удаляем, только если напоминание ушло хотя бы remindDays назад: человек успел его увидеть */
  const toDelete = (await db.query('SELECT id FROM users WHERE last_seen_at < $1 AND (reminded_at IS NULL OR reminded_at < $2) LIMIT 500',
    [deleteBefore, new Date(now - k.remindDays * day)])).rows;
  for (const { id } of toDelete) {
    const reminded = (await db.query('SELECT reminded_at FROM users WHERE id=$1', [id])).rows[0]?.reminded_at;
    if (!reminded) { /* напоминание не отправляли (например, сервер стоял): сначала напомнить */
      await db.query('UPDATE users SET reminded_at=$2 WHERE id=$1', [id, now]);
      if (notify) await notify(id, `Давно не виделись! Через ${k.remindDays} дней Блип сотрёт твои радары и резюме. Чтобы сохранить их, просто открой приложение`).catch(() => {});
      out.reminded++;
      continue;
    }
    await deleteAccount(db, cfg, id);
    out.deleted++;
  }
  const del = async (sql, at) => (await db.query(`WITH d AS (${sql} RETURNING 1) SELECT count(*)::int AS n FROM d`, [new Date(now - at * day)])).rows[0].n;
  out.matches = await del('DELETE FROM radar_matches WHERE GREATEST(found_at, COALESCE(opened_at, found_at), COALESCE(status_at, found_at)) < $1', k.matchesDays);
  out.events = await del('DELETE FROM events WHERE created_at < $1', k.eventsDays);
  out.gone = await del('DELETE FROM gone_accounts WHERE gone_at < $1', k.goneDays);
  return out;
}
