/* Глубокий поиск: нейросеть ищет на местных сайтах, когда каталога мало. Редко, за монеты, в копилку для всех.
   - бесплатно: каталог дал радару меньше 3 вакансий, по этой связке «профессия + страна» за 7 дней бесплатного не было,
     и у человека сегодня ещё не было бесплатного; с Блип+ — до 3 в день;
   - тот же запрос за сутки уже искали — берём готовое из каталога, нейросеть не зовём и монеты не берём;
   - дневной потолок расходов: дошли — поиск встаёт в очередь на ночь («Поищу ночью, утром пришлю»);
   - пустой результат или ошибка — монеты возвращаются. */
import { createHash } from 'node:crypto';
import { AppError, bad } from '../errors.js';
import { spend, refund } from '../economy/ledger.js';
import { getRadar } from '../radars/service.js';
import { matchRadar } from '../match/engine.js';
import { upsertJobs } from '../catalog/store.js';
import { addBoardsFromUrls } from '../catalog/collector.js';
import { langsFor } from '../occupations/classify.js';
import { dateOf } from '../catalog/normalize.js';

export const deepKey = (radar, country) => `${radar.occupations[0] || (radar.roles[0] || '').toLowerCase().slice(0, 40)}|${country}`;
const targetCountry = r => r.countries.find(c => c !== 'WW') || 'WW';

export function makeDeep(db, cfg, deps) {
  async function decide(t, userId, radar) {
    const key = deepKey(radar, targetCountry(radar));
    const cached = (await t.query(`SELECT id FROM deep_searches WHERE key=$1 AND status='done' AND finished_at > now() - $2::interval LIMIT 1`, [key, `${cfg.deep.cacheHours} hours`])).rows[0];
    if (cached) return { key, mode: 'cached', price: 0 };
    const live = (await t.query(`SELECT count(*)::int AS n FROM radar_matches m JOIN jobs j ON j.id=m.job_id WHERE m.radar_id=$1 AND j.closed_at IS NULL AND m.hidden_reason IS NULL AND m.found_at > now() - interval '3 days'`, [radar.id])).rows[0].n;
    const u = (await t.query('SELECT plus_until FROM users WHERE id=$1', [userId])).rows[0];
    if (u?.plus_until && new Date(u.plus_until) > new Date()) {
      const n = (await t.query(`SELECT count(*)::int AS n FROM deep_searches WHERE user_id=$1 AND reason='plus' AND created_at > now() - interval '1 day'`, [userId])).rows[0].n;
      if (n < cfg.deep.plusPerDay) return { key, mode: 'plus', price: 0 };
    }
    if (live < cfg.deep.freeWhenUnder) {
      const keyFree = (await t.query(`SELECT 1 FROM deep_searches WHERE key=$1 AND reason='free_empty' AND created_at > now() - $2::interval LIMIT 1`, [key, `${cfg.deep.freePerKeyDays} days`])).rows[0];
      const userFree = (await t.query(`SELECT count(*)::int AS n FROM deep_searches WHERE user_id=$1 AND reason='free_empty' AND created_at > now() - interval '1 day'`, [userId])).rows[0].n;
      if (!keyFree && userFree < cfg.deep.freePerUserPerDay) return { key, mode: 'free_empty', price: 0 };
    }
    return { key, mode: 'paid', price: cfg.prices.deepSearch };
  }

  async function budgetLeft(t) {
    const r = await t.query(`SELECT COALESCE(sum(CASE WHEN status='running' THEN $1 ELSE cost_usd END),0)::float AS s FROM deep_searches
      WHERE (finished_at > date_trunc('day', now()) OR status='running')`, [cfg.deep.estCostUsd]);
    return cfg.deep.dailyBudgetUsd - r.rows[0].s;
  }

  return {
    /* Что предложить человеку, не списывая: для кнопки «Глубокий поиск» */
    async offer(userId, radar) {
      if (!deps.ai?.canDeep && !deps.remoteDeep) return { available: false, text: 'Глубокий поиск пока выключен' };
      const d = await decide(db, userId, radar);
      return { available: true, mode: d.mode, price: d.price, text: d.price ? `Глубокий поиск за ${d.price} монет` : 'Глубокий поиск бесплатно' };
    },

    async request(userId, radarId) {
      if (!deps.ai?.canDeep && !deps.remoteDeep) throw new AppError(503, 'deep_off', 'Глубокий поиск пока выключен', { action: 'wait' });
      const radar = await getRadar(db, userId, radarId);
      if (radar.state !== 'active') throw bad('radar_incomplete', 'Глубокий поиск работает у настроенного радара');
      return db.tx(async t => {
        await t.query('SELECT 1 FROM users WHERE id=$1 FOR UPDATE', [userId]);
        const open = (await t.query(`SELECT * FROM deep_searches WHERE radar_id=$1 AND status IN ('queued','deferred','running') LIMIT 1`, [radarId])).rows[0];
        if (open) return view(open, 'already');
        const d = await decide(t, userId, radar);
        if (d.mode === 'cached') {
          const row = (await t.query(`INSERT INTO deep_searches(user_id, radar_id, key, reason, status, finished_at) VALUES ($1,$2,$3,'paid','cached', now()) RETURNING *`, [userId, radarId, d.key])).rows[0];
          return { ...view(row), rematch: true };
        }
        const left = await budgetLeft(t);
        const deferred = left < cfg.deep.estCostUsd;
        const runAfter = deferred ? nextNight(cfg.deep.nightHourUtc) : new Date();
        const row = (await t.query(`INSERT INTO deep_searches(user_id, radar_id, key, reason, price, status, run_after) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
          [userId, radarId, d.key, d.mode === 'paid' ? 'paid' : d.mode, d.price, deferred ? 'deferred' : 'queued', runAfter])).rows[0];
        let balance;
        if (d.price) balance = (await spend(t, { userId, price: d.price, kind: 'deep', ref: String(row.id), key: `deep:${row.id}` })).balance;
        return { ...view(row), balance };
      }).then(async v => {
        if (v.rematch) { const r = await matchRadar(db, cfg, radar); v.found = r.found; delete v.rematch; }
        return v;
      });
    },

    /* Один шаг очереди. Возвращает обработанную запись или null. */
    async tick() {
      const job = await db.tx(async t => {
        const r = (await t.query(`SELECT * FROM deep_searches WHERE status IN ('queued','deferred') AND run_after <= now() ORDER BY run_after LIMIT 1 FOR UPDATE SKIP LOCKED`)).rows[0];
        if (!r) return null;
        if (await budgetLeft(t) < cfg.deep.estCostUsd) {
          await t.query(`UPDATE deep_searches SET status='deferred', run_after=$2 WHERE id=$1`, [r.id, nextNight(cfg.deep.nightHourUtc)]);
          return null;
        }
        await t.query(`UPDATE deep_searches SET status='running', started_at=now() WHERE id=$1`, [r.id]);
        return r;
      });
      if (!job) return null;
      try {
        const radar = (await db.query('SELECT * FROM radars WHERE id=$1', [job.radar_id])).rows[0];
        if (!radar || radar.state === 'deleted') throw Object.assign(new Error('Радар удалён'), { code: 'radar_gone' });
        const country = targetCountry(radar);
        const langs = langsFor([country]);
        const titles = [...new Set([...radar.roles, ...langs.flatMap(l => radar.search_titles?.[l] || [])])].slice(0, 8);
        const known = (await db.query(`SELECT j.company || ' — ' || j.title AS x FROM jobs j WHERE j.occupation_key = ANY($1) AND $2 = ANY(j.countries) AND j.closed_at IS NULL ORDER BY j.posted_at DESC LIMIT 40`, [radar.occupations, country])).rows.map(r => r.x);
        let added = 0, cost = 0;
        if (deps.remoteDeep) {
          /* российский сервер: поиск делает сборщик за рубежом, сюда приходят только вакансии */
          const r = await deps.remoteDeep({ titles, country, exclude: known, occupation: radar.occupations[0] || null });
          added = r.added; cost = r.costUsd || cfg.deep.estCostUsd;
          if (deps.pullMirror) await deps.pullMirror();
        } else {
          const r = await runDeepSearch(db, cfg, deps, { titles, country, exclude: known, occupation: radar.occupations[0] });
          added = r.added; cost = r.costUsd;
        }
        const run = (await db.query(`INSERT INTO radar_runs(radar_id, user_id, kind) VALUES ($1,$2,'deep') RETURNING id`, [radar.id, job.user_id])).rows[0].id;
        const m = await matchRadar(db, cfg, radar, { runId: run });
        await db.query('UPDATE radar_runs SET found=$2 WHERE id=$1', [run, m.found]);
        await db.query(`UPDATE deep_searches SET status='done', finished_at=now(), found=$2, cost_usd=$3 WHERE id=$1`, [job.id, m.found, cost]);
        if (m.found === 0 && job.price && cfg.deep.refundOnEmpty) await db.tx(t => refund(t, job.user_id, `deep:${job.id}`, 'empty'));
        if (deps.notify) await deps.notify(job.user_id, m.found ? `Глубокий поиск нашёл ${m.found} ${plural(m.found)}` : `Глубокий поиск ничего не нашёл${job.price ? ', монеты вернули' : ''}. Радар продолжит искать сам`, { radarId: radar.id }).catch(() => {});
        return { id: job.id, found: m.found, added };
      } catch (e) {
        await db.query(`UPDATE deep_searches SET status='failed', finished_at=now(), error=$2 WHERE id=$1`, [job.id, String(e.message).slice(0, 300)]);
        if (job.price) await db.tx(t => refund(t, job.user_id, `deep:${job.id}`, 'error'));
        if (deps.notify && e.code !== 'radar_gone') await deps.notify(job.user_id, 'Глубокий поиск не получился, монеты вернули. Попробуй позже').catch(() => {});
        return { id: job.id, error: e.message };
      }
    },
  };
}

/* Сам поиск: нейросеть → проверка → каталог. Работает в зоне, где доступна нейросеть (сборщик или world). */
export async function runDeepSearch(db, cfg, deps, { titles, country, exclude = [], occupation = null, now = new Date() }) {
  const r = await deps.ai.deepSearch({ titles, country, exclude });
  const maxAge = cfg.limits.jobMaxAgeDays * 864e5;
  const raws = [];
  for (const j of r.jobs || []) {
    const url = String(j.url || '');
    if (!/^https:\/\//.test(url) || !j.title || !j.company) continue;
    const d = dateOf(j.postedAt);
    if (!d || now - d > maxAge) continue; /* без даты или старше 14 дней не берём */
    raws.push({
      source: 'deep', sourceRank: 6, sourceId: createHash('sha1').update(url).digest('hex').slice(0, 24), url,
      title: j.title, company: j.company, description: j.description || '', location: j.location || '', countries: country !== 'WW' && !j.location ? [country] : [],
      remote: j.remote === 'yes' ? true : j.remote === 'hybrid' ? 'hybrid' : undefined, postedAt: d, salaryText: j.salary || null,
      occupationHint: occupation,
    });
  }
  /* ссылка должна открываться: мёртвые не добавляем */
  const alive = [];
  for (const x of raws.slice(0, 20)) if (!deps.checkDead || !(await deps.checkDead(x.url).catch(() => false))) alive.push(x);
  const res = await upsertJobs(db, cfg, deps.embedder, alive);
  await addBoardsFromUrls(db, [...(r.boards || []), ...alive.map(x => x.url)], 'deep');
  const u = r.usage || {};
  const costUsd = ((u.input_tokens || 0) * cfg.deep.usdPerMIn + (u.output_tokens || 0) * cfg.deep.usdPerMOut) / 1e6 + (r.searches || 0) * cfg.deep.usdPerSearch;
  return { added: res.added, ids: res.ids, costUsd: Math.round(costUsd * 1e4) / 1e4 || cfg.deep.estCostUsd };
}

function nextNight(hourUtc) {
  const d = new Date();
  d.setUTCHours(hourUtc, 0, 0, 0);
  if (d <= new Date()) d.setUTCDate(d.getUTCDate() + 1);
  return d;
}
const plural = n => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? 'вакансию' : m >= 2 && m <= 4 && (h < 12 || h > 14) ? 'вакансии' : 'вакансий'; };
const view = (r, note) => ({ id: r.id, status: r.status, reason: r.reason, price: r.price, runAfter: r.run_after, note,
  text: r.status === 'deferred' ? 'Поищу ночью, утром пришлю' : r.status === 'cached' ? 'Это уже искали сегодня: показываю, что нашлось' : note === 'already' ? 'Глубокий поиск уже идёт' : 'Ищу на местных сайтах, пришлю сообщение, когда закончу' });
