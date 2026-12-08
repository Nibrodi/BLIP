/* Автопоиск по расписанию: в выбранный час (в поясе человека) радар подбирает свежее из каталога и пишет в Telegram.
   Первый поиск в день у каждого радара бесплатный, каждый следующий — prices.schedSlot монет, списывается,
   только когда поиск состоялся. Не хватило монет — доп. поиск пропускается (один раз в день говорим об этом), основной идёт всегда.
   Радар на паузе не ищет и не тратит монеты. */
import { spend, NotEnoughCoins } from '../economy/ledger.js';
import { matchRadar } from '../match/engine.js';

export async function dueRadars(db) {
  return (await db.query(`
    SELECT r.*, u.tz, to_char(now() AT TIME ZONE u.tz, 'YYYY-MM-DD"T"HH24') AS slot,
           extract(hour FROM now() AT TIME ZONE u.tz)::int AS hour
      FROM radars r JOIN users u ON u.id=r.user_id
     WHERE r.state='active' AND NOT u.banned
       AND extract(hour FROM now() AT TIME ZONE u.tz)::int = ANY(r.sched_hours)
       AND NOT EXISTS (SELECT 1 FROM radar_runs x WHERE x.radar_id=r.id AND x.slot = to_char(now() AT TIME ZONE u.tz, 'YYYY-MM-DD"T"HH24'))
     LIMIT 500`)).rows;
}

export async function runSchedule(db, cfg, { notify } = {}) {
  const stats = { ran: 0, skippedNoCoins: 0, found: 0 };
  for (const r of await dueRadars(db)) {
    const paidSlot = [...r.sched_hours].sort((a, b) => a - b).indexOf(r.hour) > 0;
    let runId;
    try {
      runId = await db.tx(async t => {
        const ins = (await t.query(`INSERT INTO radar_runs(radar_id, user_id, kind, slot) VALUES ($1,$2,'sched',$3) ON CONFLICT (radar_id, slot) DO NOTHING RETURNING id`, [r.id, r.user_id, r.slot])).rows[0];
        if (!ins) return null; /* этот час уже обработан другим процессом */
        if (paidSlot && cfg.prices.schedSlot) await spend(t, { userId: r.user_id, price: cfg.prices.schedSlot, kind: 'sched_slot', ref: r.id, key: `sched:${r.id}:${r.slot}` });
        return ins.id;
      });
    } catch (e) {
      if (!(e instanceof NotEnoughCoins)) throw e;
      stats.skippedNoCoins++;
      /* слот всё равно помечаем, чтобы не пытаться каждую минуту; сообщение — раз в день */
      await db.query(`INSERT INTO radar_runs(radar_id, user_id, kind, slot) VALUES ($1,$2,'sched',$3) ON CONFLICT DO NOTHING`, [r.id, r.user_id, r.slot]);
      const day = r.slot.slice(0, 10);
      const told = await db.query(`INSERT INTO settings(k, v) VALUES ($1, 'true') ON CONFLICT DO NOTHING RETURNING k`, [`nocoins:${r.user_id}:${day}`]);
      if (told.rows[0] && notify) await notify(r.user_id, 'Монетки кончились, поэтому дополнительный автопоиск пропущен. Основной поиск в день остаётся бесплатным').catch(() => {});
      continue;
    }
    if (!runId) continue;
    const m = await matchRadar(db, cfg, r, { runId });
    await db.query('UPDATE radar_runs SET found=$2 WHERE id=$1', [runId, m.found]);
    stats.ran++; stats.found += m.found;
    if (m.found && notify) {
      const strong = m.matches.filter(x => x.zone === 'high').length;
      await notify(r.user_id, `Радар «${(r.roles[0] || 'Радар').slice(0, 40)}» поймал ${m.found} ${plural(m.found)}${strong ? `, ${strong} подходят сильно` : ''}`, { radarId: r.id }).catch(() => {});
    }
  }
  return stats;
}

const plural = n => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? 'вакансию' : m >= 2 && m <= 4 && (h < 12 || h > 14) ? 'вакансии' : 'вакансий'; };
