/* Лента радара и реакции на вакансии: открыть, в избранное, скрыть с причиной, статус отклика, «вакансия мертва». */
import { AppError, bad, notFound } from '../errors.js';
import { ZONE_RU } from '../match/score.js';
import { statusReward, deadReward, checkAchievements } from '../economy/rewards.js';

const STATUS = ['new', 'applied', 'interview', 'offer', 'rejected'];
/* Названия статусов в приложении (src/js/state.js, STATUSES) */
export const STATUS_RU = { new: 'Новая', applied: 'Откликнулась', interview: 'Собеседование', offer: 'Оффер', rejected: 'Отказ' };
const FROM_RU = Object.fromEntries(Object.entries(STATUS_RU).map(([k, v]) => [v, k]));

export async function feed(db, cfg, userId, radarId, { archived = false, limit = 100 } = {}) {
  const own = await db.query(`SELECT personalized FROM radars WHERE id=$1 AND user_id=$2 AND state <> 'deleted'`, [radarId, userId]);
  if (!own.rows[0]) throw notFound('Радар не найден');
  const personalized = own.rows[0].personalized !== false;
  /* Живая лента: найдено за 3 дня, или в избранном, или с откликом. Остальное — архив. */
  const live = `(m.fav OR m.status <> 'new' OR m.found_at > now() - $3::interval) AND j.closed_at IS NULL AND m.hidden_reason IS NULL`;
  const r = await db.query(`SELECT m.*, j.title, j.company, j.url, j.countries, j.cities, j.remote, j.remote_regions, j.relocation,
      j.salary_min_eur, j.salary_max_eur, j.salary_text, j.seniority, j.posted_at, j.lang, j.closed_at, j.scam_flags, j.source
    FROM radar_matches m JOIN jobs j ON j.id=m.job_id
    WHERE m.radar_id=$1 AND ${archived ? `NOT (${live})` : live}
    ORDER BY ${personalized ? 'm.found_at DESC, m.score DESC NULLS LAST, j.posted_at DESC' : 'j.posted_at DESC, m.found_at DESC'} LIMIT $2`, [radarId, limit, `${cfg.limits.feedLifeDays} days`]);
  const fresh = r.rows.filter(x => !x.shown_at).map(x => x.id);
  if (fresh.length) await db.query('UPDATE radar_matches SET shown_at=now() WHERE id = ANY($1)', [fresh]);
  /* подбор выключен: без процентов совпадения и «почему», даже у вакансий, найденных раньше */
  return r.rows.map(x => personalized ? cardView(x) : { ...cardView(x), score: null, zone: null, match: null, why: '', missing: '' });
}

export function cardView(x) {
  return {
    id: x.id, jobId: x.job_id, company: x.company, title: x.title, url: x.url,
    score: x.score, zone: x.zone, match: ZONE_RU[x.zone], why: x.why, missing: x.missing,
    countries: x.countries, cities: x.cities, remote: x.remote, remoteRegions: x.remote_regions, relocation: x.relocation,
    salary: x.salary_min_eur ? { minEur: x.salary_min_eur, maxEur: x.salary_max_eur, text: x.salary_text } : null,
    level: x.seniority, postedAt: x.posted_at, foundAt: x.found_at, lang: x.lang,
    fav: x.fav, hidden: x.hidden_reason, status: x.status, statusRu: STATUS_RU[x.status],
    closed: !!x.closed_at, warn: (x.scam_flags || []).length ? x.scam_flags : undefined, source: x.source,
  };
}

async function ownMatch(t, userId, matchId) {
  const r = await t.query(`SELECT m.*, r.user_id FROM radar_matches m JOIN radars r ON r.id=m.radar_id WHERE m.id=$1 AND r.user_id=$2 FOR UPDATE OF m`, [matchId, userId]);
  if (!r.rows[0]) throw notFound('Вакансия не найдена');
  return r.rows[0];
}

/* action: open | fav | unfav | hide | unhide | status | dead */
export async function react(db, cfg, deps, userId, matchId, { action, reason, status }) {
  const out = await db.tx(async t => {
    const m = await ownMatch(t, userId, matchId);
    const res = { coins: 0, achievements: [] };
    const ev = (kind, meta = {}) => t.query('INSERT INTO events(user_id, radar_id, match_id, kind, meta) VALUES ($1,$2,$3,$4,$5)', [userId, m.radar_id, m.id, kind, JSON.stringify(meta)]);
    switch (action) {
      case 'open': await t.query('UPDATE radar_matches SET opened_at=COALESCE(opened_at, now()), shown_at=COALESCE(shown_at, now()) WHERE id=$1', [m.id]); await ev('open'); break;
      case 'fav': case 'unfav': await t.query('UPDATE radar_matches SET fav=$2 WHERE id=$1', [m.id, action === 'fav']); await ev(action); break;
      case 'hide': await t.query('UPDATE radar_matches SET hidden_reason=$2 WHERE id=$1', [m.id, String(reason || 'Не подходит').slice(0, 60)]); await ev('hide', { reason }); break;
      case 'unhide': await t.query('UPDATE radar_matches SET hidden_reason=NULL WHERE id=$1', [m.id]); break;
      case 'status': {
        const s = STATUS.includes(status) ? status : FROM_RU[status];
        if (!s) throw bad('bad_status', 'Неизвестный статус');
        await t.query('UPDATE radar_matches SET status=$2, status_at=now() WHERE id=$1', [m.id, s]);
        await ev('status', { status: s });
        /* «Откликнулась» через 3 секунды после показа — это промах пальцем, не отклик: награды нет, статус сохраняем */
        const seen = m.opened_at || m.shown_at;
        const tooFast = s === 'applied' && (!seen || Date.now() - new Date(seen).getTime() < cfg.rewards.applyMinAfterShownSec * 1000);
        if (!tooFast) { const r = await statusReward(t, cfg, userId, m.job_id, s); if (r.applied) res.coins += r.entry.delta; }
        break;
      }
      case 'dead': {
        if (m.dead_reported_at) break;
        await t.query('UPDATE radar_matches SET dead_reported_at=now(), hidden_reason=COALESCE(hidden_reason, $2) WHERE id=$1', [m.id, 'Вакансия мертва']);
        await ev('dead');
        res.checkDead = m.job_id;
        break;
      }
      default: throw bad('bad_action', 'Неизвестное действие');
    }
    res.achievements = await checkAchievements(t, userId);
    res.coins += res.achievements.reduce((s, a) => s + a.coins, 0);
    return res;
  });
  /* «Мертва» награждаем, только если сервер сам убедился: ссылка не открывается или источник её закрыл */
  if (out.checkDead && deps.checkDead) {
    const jobId = out.checkDead; delete out.checkDead;
    const job = (await db.query('SELECT url, closed_at FROM jobs WHERE id=$1', [jobId])).rows[0];
    const dead = job && (job.closed_at || await deps.checkDead(job.url).catch(() => false));
    if (dead) {
      await db.tx(async t => {
        await t.query(`UPDATE jobs SET closed_at=COALESCE(closed_at, now()), rev=nextval('jobs_rev') WHERE id=$1`, [jobId]);
        const r = await deadReward(t, cfg, userId, jobId);
        if (r.applied) out.coins += r.entry.delta;
        const a = await checkAchievements(t, userId); out.achievements.push(...a); out.coins += a.reduce((s, x) => s + x.coins, 0);
      });
      out.deadConfirmed = true;
    } else out.deadConfirmed = false;
  } else delete out.checkDead;
  return out;
}

/* Проверка «вакансия мертва»: 404/410 или текст «вакансия закрыта» на странице */
export function makeDeadChecker(http) {
  const CLOSED = /(no longer (available|accepting)|position (has been )?(filled|closed)|job (is )?(closed|expired)|stelle ist (nicht mehr|bereits) (verfügbar|besetzt)|offre (n'est plus|expirée)|вакансия (закрыта|в архиве|больше не)|не найдена)/i;
  return async url => {
    try { const r = await http.get(url, { json: false }); return CLOSED.test(String(r.data).slice(0, 200000)); }
    catch (e) { return e.status === 404 || e.status === 410; }
  };
}

export { AppError };
