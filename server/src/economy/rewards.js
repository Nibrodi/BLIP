/* Награды и ачивки. Всё, что даёт монеты, проходит здесь и только по событиям, которые сервер может проверить
   или ограничить. Разбор способов накрутки — docs/scenarios.md, раздел «Лишние монеты». */
import { reward, post } from './ledger.js';

/* Ачивки прототипа (src/js/state.js, ACH): id, монеты, условие по серверным счётчикам */
export const ACH = [
  ['resume', 20, s => s.resume],
  ['globe', 20, s => s.countries >= 5],
  ['a1', 20, s => s.applied >= 1], ['a5', 40, s => s.applied >= 5], ['a10', 60, s => s.applied >= 10],
  ['a25', 120, s => s.applied >= 25], ['a50', 250, s => s.applied >= 50], ['a100', 500, s => s.applied >= 100],
  ['int', 50, s => s.interviews >= 1], ['offer', 150, s => s.offers >= 1],
  ['friend', 30, s => s.friends >= 1], ['dead', 15, s => s.dead >= 1], ['swipe', 40, s => s.decided >= 50],
];

/* Счётчики для ачивок — по засчитанным наградам, а не по нажатиям: накликанные статусы сверх потолка не считаются */
export async function stats(t, userId) {
  const l = (await t.query(`SELECT kind, count(*)::int AS n FROM ledger WHERE user_id=$1 AND kind IN ('apply','interview','offer','friend','dead') AND delta > 0 GROUP BY kind`, [userId])).rows;
  const by = Object.fromEntries(l.map(r => [r.kind, r.n]));
  const r = (await t.query(`SELECT bool_or(resume_id IS NOT NULL) AS resume, max(cardinality(countries))::int AS countries FROM radars WHERE user_id=$1 AND state IN ('active','paused')`, [userId])).rows[0];
  const d = (await t.query(`SELECT count(*)::int AS n FROM radar_matches m JOIN radars r ON r.id=m.radar_id WHERE r.user_id=$1 AND (m.fav OR m.hidden_reason IS NOT NULL)`, [userId])).rows[0];
  return { applied: by.apply || 0, interviews: by.interview || 0, offers: by.offer || 0, friends: by.friend || 0, dead: by.dead || 0, resume: !!r.resume, countries: r.countries || 0, decided: d.n };
}

export async function checkAchievements(t, userId) {
  const s = await stats(t, userId);
  const got = [];
  for (const [id, coins, ok] of ACH) {
    if (!ok(s)) continue;
    const r = await post(t, { userId, delta: coins, kind: 'ach', ref: id, key: `ach:${id}` });
    if (r.applied) got.push({ id, coins });
  }
  return got;
}

/* Статус отклика → награда. Ключ по вакансии, а не по радару: одна вакансия в двух радарах — одна награда.
   Возврат статуса назад ничего не отнимает и повторно не награждает. */
export async function statusReward(t, cfg, userId, jobId, status) {
  const R = cfg.rewards;
  if (status === 'applied') return reward(t, { userId, kind: 'apply', amount: R.apply, ref: String(jobId), key: `apply:${jobId}`, cap: { count: R.applyPerDay, per: '1 day' } });
  if (status === 'interview') return reward(t, { userId, kind: 'interview', amount: R.interview, ref: String(jobId), key: `interview:${jobId}`, cap: { count: R.interviewPerDay, per: '1 day' } });
  if (status === 'offer') return reward(t, { userId, kind: 'offer', amount: R.offer, ref: String(jobId), key: `offer:${jobId}`, cap: { count: R.offerPerWeek, per: '7 days' } });
  return { applied: false };
}

export const deadReward = (t, cfg, userId, jobId) =>
  reward(t, { userId, kind: 'dead', amount: cfg.rewards.dead, ref: String(jobId), key: `dead:${jobId}`, cap: { count: cfg.rewards.deadPerDay, per: '1 day' } });

/* Друг засчитывается, когда новый человек открыл Блип по ссылке и сам запустил первый поиск.
   Себя пригласить нельзя (тот же tg_id), один человек засчитывается один раз, не больше 10 друзей за 30 дней. */
export async function friendReward(t, cfg, inviterId, friendId) {
  if (!inviterId || inviterId === friendId) return { applied: false, reason: 'self' };
  return reward(t, { userId: inviterId, kind: 'friend', amount: cfg.rewards.friend, ref: String(friendId), key: `friend:${friendId}`, cap: { count: cfg.rewards.friendPer30d, per: '30 days' } });
}

/* Мини-игра: монеты только за игру во время настоящего запуска поиска, одна игра на запуск,
   очки ограничены тем, что физически можно набрать за раунд, и дневным потолком. */
export const GAME_MAX_HITS = 40;
export async function gameReward(t, cfg, userId, runId, hits) {
  const run = (await t.query('SELECT id, created_at FROM radar_runs WHERE id=$1 AND user_id=$2', [runId, userId])).rows[0];
  if (!run) return { applied: false, reason: 'no_run' };
  if (Date.now() - new Date(run.created_at).getTime() > 15 * 60e3) return { applied: false, reason: 'late' };
  const h = Math.max(0, Math.min(GAME_MAX_HITS, Math.floor(Number(hits) || 0)));
  const ins = await t.query('INSERT INTO game_rounds(user_id, run_id, hits) VALUES ($1,$2,$3) ON CONFLICT (run_id) DO NOTHING RETURNING id', [userId, runId, h]);
  if (!ins.rows[0]) return { applied: false, reason: 'already' };
  const today = (await t.query(`SELECT COALESCE(sum(hits),0)::int AS hits FROM game_rounds WHERE user_id=$1 AND created_at > date_trunc('day', now())`, [userId])).rows[0].hits;
  const earned = (await t.query(`SELECT COALESCE(sum(delta),0)::int AS s FROM ledger WHERE user_id=$1 AND kind='game' AND created_at > date_trunc('day', now())`, [userId])).rows[0].s;
  const due = Math.min(cfg.rewards.gamePerDay, Math.floor(today / cfg.rewards.gameHitsPerCoin)) - earned;
  if (due <= 0) return { applied: false, reason: earned >= cfg.rewards.gamePerDay ? 'cap' : 'more_hits', toNext: cfg.rewards.gameHitsPerCoin - (today % cfg.rewards.gameHitsPerCoin) };
  await t.query('UPDATE game_rounds SET coins=$2 WHERE run_id=$1', [runId, due]);
  return post(t, { userId, delta: due, kind: 'game', ref: String(runId), key: `game:${runId}` });
}
