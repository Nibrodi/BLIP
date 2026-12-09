/* Радары: создание, настройка, запуск, удаление и восстановление. Монеты списываются в той же транзакции.
   Правила (docs/scenarios.md):
   - новый радар создаётся черновиком бесплатно; монеты списываются, когда настройка закончена (activate).
     Бросил настройку — монеты целы, черновик сам удалится через сутки. Черновик один: повторное «Создать» вернёт его же;
   - первый радар бесплатный, каждый следующий — prices.radar;
   - последний радар удалить нельзя (можно поставить на паузу или перенастроить);
   - удалённый радар 7 дней можно вернуть вместе с вакансиями; монеты за удаление не возвращаются,
     а бесплатный радар, возвращённый к уже существующим, оплачивается как новый;
   - ручной поиск: пауза 10 минут у каждого радара (буст снимает паузу), не больше RUN_CAP запусков в день на человека. */
import { AppError, bad, notFound } from '../errors.js';
import { spend } from '../economy/ledger.js';
import { cleanPatch, cleanHours, missingForSearch } from './validate.js';
import { translateRole } from '../occupations/classify.js';
import { matchRadar, emptyHints, radarProfile } from '../match/engine.js';

const LIVE = "state IN ('draft','active','paused')";

export async function getRadar(db, userId, id, { withDeleted = false } = {}) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) throw notFound('Радар не найден');
  const r = await db.query(`SELECT * FROM radars WHERE id=$1 AND user_id=$2 ${withDeleted ? '' : "AND state <> 'deleted'"}`, [id, userId]);
  if (!r.rows[0]) throw notFound('Радар не найден');
  return r.rows[0];
}

export async function listRadars(db, cfg, userId) {
  const r = await db.query(`SELECT r.*, (SELECT count(*)::int FROM radar_matches m JOIN jobs j ON j.id=m.job_id
      WHERE m.radar_id=r.id AND m.hidden_reason IS NULL AND j.closed_at IS NULL
        AND (m.fav OR m.status <> 'new' OR m.found_at > now() - $3::interval)) AS live_count
    FROM radars r WHERE user_id=$1 AND (${LIVE} OR (state='deleted' AND deleted_at > now() - $2::interval))
    ORDER BY state='deleted', position, created_at`, [userId, `${cfg.limits.deletedKeepDays} days`, `${cfg.limits.feedLifeDays} days`]);
  return r.rows.map(view);
}

/* Что видит приложение */
export function view(r) {
  return {
    id: r.id, clientId: r.client_id, state: r.state, position: r.position, paid: r.paid,
    roles: r.roles, occupations: r.occupations, searchTitles: r.search_titles, level: r.level,
    countries: r.countries, formats: r.formats, focus: r.focus, salaryMinEur: r.salary_min_eur,
    schedHours: r.sched_hours, hasResume: !!r.resume_id, lastManualAt: r.last_manual_at, personalized: r.personalized !== false,
    createdAt: r.created_at, deletedAt: r.deleted_at, liveCount: r.live_count ?? undefined,
    missing: missingForSearch(r),
  };
}

async function countLive(t, userId, exceptId = null) {
  return (await t.query(`SELECT count(*)::int AS n FROM radars WHERE user_id=$1 AND state IN ('active','paused') AND ($2::uuid IS NULL OR id <> $2)`, [userId, exceptId])).rows[0].n;
}

/* Должности → профессии и названия для поиска на языках стран */
async function resolveRoles(db, deps, roles) {
  const occupations = new Set(), titles = {};
  for (const role of roles) {
    const tr = await translateRole(db, deps.ai, role);
    if (!tr) continue;
    if (tr.key) occupations.add(tr.key);
    for (const [l, arr] of Object.entries(tr.titles || {})) titles[l] = [...new Set([...(titles[l] || []), ...arr])].slice(0, 8);
  }
  return { occupations: [...occupations], search_titles: titles };
}

export async function createRadar(db, cfg, deps, userId, input = {}) {
  await purgeStale(db, cfg, userId);
  const patch = cleanPatch(input, cfg);
  const existingDraft = (await db.query(`SELECT * FROM radars WHERE user_id=$1 AND state='draft' ORDER BY created_at LIMIT 1`, [userId])).rows[0];
  if (existingDraft) return view(existingDraft); /* двойной тап и брошенная настройка: тот же черновик */
  const live = await countLive(db, userId);
  if (live >= cfg.limits.radarMax) throw new AppError(409, 'radar_limit', `Радаров уже ${cfg.limits.radarMax}. Удали или перенастрой один из них`, { action: 'manage_radars' });
  const resolved = patch.roles?.length ? await resolveRoles(db, deps, patch.roles) : { occupations: [], search_titles: {} };
  const pos = (await db.query('SELECT COALESCE(max(position)+1,0)::int AS p FROM radars WHERE user_id=$1', [userId])).rows[0].p;
  const r = await db.query(`INSERT INTO radars(user_id, client_id, position, roles, occupations, search_titles, level, countries, formats, focus, salary_min_eur, sched_hours, personalized)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
  [userId, input.clientId ? String(input.clientId).slice(0, 40) : null, pos, patch.roles || [], resolved.occupations, JSON.stringify(patch.search_titles || resolved.search_titles),
    patch.level ?? null, patch.countries || [], patch.formats || [], patch.focus || '', patch.salary_min_eur ?? null, patch.sched_hours || [9], patch.personalized ?? true]);
  return view(r.rows[0]);
}

export async function updateRadar(db, cfg, deps, userId, id, input) {
  const cur = await getRadar(db, userId, id);
  const patch = cleanPatch(input, cfg);
  if (patch.roles && !patch.roles.length && cur.state !== 'draft') throw bad('need_roles', 'У радара должна остаться хотя бы одна должность');
  if (patch.countries && !patch.countries.length && cur.state !== 'draft') throw bad('need_countries', 'Оставь хотя бы одну страну или «Удалёнка отовсюду»', { action: 'pick_countries' });
  if (patch.roles && JSON.stringify(patch.roles) !== JSON.stringify(cur.roles)) {
    const res = await resolveRoles(db, deps, patch.roles);
    patch.occupations = res.occupations;
    if (!patch.search_titles) patch.search_titles = res.search_titles;
  }
  const sets = [], vals = [id, userId];
  for (const [k, v] of Object.entries(patch)) { vals.push(k === 'search_titles' ? JSON.stringify(v) : v); sets.push(`${k}=$${vals.length}`); }
  if (!sets.length) return view(cur);
  const r = await db.query(`UPDATE radars SET ${sets.join(', ')}, updated_at=now() WHERE id=$1 AND user_id=$2 RETURNING *`, vals);
  return view(r.rows[0]);
}

/* Конец настройки нового радара: проверяем, что он может искать, и списываем монеты. Повтор — без второго списания. */
export async function activateRadar(db, cfg, userId, id) {
  return db.tx(async t => {
    const r = (await t.query(`SELECT * FROM radars WHERE id=$1 AND user_id=$2 AND state <> 'deleted' FOR UPDATE`, [id, userId])).rows[0];
    if (!r) throw notFound('Радар не найден');
    if (r.state !== 'draft') return { radar: view(r), charged: 0 };
    const miss = missingForSearch(r);
    if (miss.length) throw bad('radar_incomplete', miss[0].text, { missing: miss });
    const live = await countLive(t, userId, id);
    if (live >= cfg.limits.radarMax) throw new AppError(409, 'radar_limit', `Радаров уже ${cfg.limits.radarMax}`, { action: 'manage_radars' });
    const price = live === 0 ? 0 : cfg.prices.radar;
    let bal = null;
    if (price) bal = (await spend(t, { userId, price, kind: 'radar', ref: id, key: `radar:${id}` })).balance;
    const u = await t.query(`UPDATE radars SET state='active', paid=$3, activated_at=now(), updated_at=now() WHERE id=$1 AND user_id=$2 RETURNING *`, [id, userId, price > 0]);
    return { radar: view(u.rows[0]), charged: price, balance: bal };
  });
}

export async function deleteRadar(db, cfg, userId, id) {
  return db.tx(async t => {
    const r = (await t.query(`SELECT * FROM radars WHERE id=$1 AND user_id=$2 AND state <> 'deleted' FOR UPDATE`, [id, userId])).rows[0];
    if (!r) throw notFound('Радар не найден');
    if (r.state === 'draft') { await t.query('DELETE FROM radars WHERE id=$1', [id]); return { deleted: true, restorable: false }; }
    if (await countLive(t, userId, id) === 0) throw new AppError(409, 'last_radar', 'Это последний радар. Его можно перенастроить или поставить на паузу', { action: 'edit_or_pause' });
    await t.query(`UPDATE radars SET state='deleted', deleted_at=now(), updated_at=now() WHERE id=$1`, [id]);
    return { deleted: true, restorable: true, until: new Date(Date.now() + cfg.limits.deletedKeepDays * 864e5).toISOString() };
  });
}

export async function restoreRadar(db, cfg, userId, id) {
  return db.tx(async t => {
    const r = (await t.query(`SELECT * FROM radars WHERE id=$1 AND user_id=$2 AND state='deleted' AND deleted_at > now() - $3::interval FOR UPDATE`, [id, userId, `${cfg.limits.deletedKeepDays} days`])).rows[0];
    if (!r) throw new AppError(410, 'restore_expired', 'Этот радар уже не вернуть: прошло больше 7 дней');
    const live = await countLive(t, userId);
    if (live >= cfg.limits.radarMax) throw new AppError(409, 'radar_limit', `Радаров уже ${cfg.limits.radarMax}. Чтобы вернуть этот, удали другой`, { action: 'manage_radars' });
    /* бесплатный радар, возвращённый к уже существующим, — платный: иначе «удалить → создать бесплатный → вернуть» давал бы второй радар даром */
    let charged = 0;
    if (!r.paid && live > 0) { await spend(t, { userId, price: cfg.prices.radar, kind: 'radar', ref: id, key: `radar-restore:${id}:${new Date(r.deleted_at).getTime()}` }); charged = cfg.prices.radar; }
    const pos = (await t.query('SELECT COALESCE(max(position)+1,0)::int AS p FROM radars WHERE user_id=$1 AND state <> $2', [userId, 'deleted'])).rows[0].p;
    const u = await t.query(`UPDATE radars SET state='active', deleted_at=NULL, paid = paid OR $2, position=$3, updated_at=now() WHERE id=$1 RETURNING *`, [id, charged > 0, pos]);
    return { radar: view(u.rows[0]), charged };
  });
}

export async function setPaused(db, userId, id, paused) {
  const r = await db.query(`UPDATE radars SET state=$3, updated_at=now() WHERE id=$1 AND user_id=$2 AND state IN ('active','paused') RETURNING *`, [id, userId, paused ? 'paused' : 'active']);
  if (!r.rows[0]) throw notFound('Радар не найден или ещё не настроен');
  return view(r.rows[0]);
}

export async function reorder(db, userId, ids) {
  if (!Array.isArray(ids)) throw bad('bad_order', 'Нужен список радаров');
  await db.tx(async t => { for (let i = 0; i < ids.length; i++) await t.query('UPDATE radars SET position=$3 WHERE id=$1 AND user_id=$2', [ids[i], userId, i]); });
  return { ok: true };
}

export async function setSchedule(db, cfg, userId, id, hours) {
  const hs = cleanHours(hours, cfg.limits);
  const r = await db.query(`UPDATE radars SET sched_hours=$3, updated_at=now() WHERE id=$1 AND user_id=$2 AND state <> 'deleted' RETURNING *`, [id, userId, hs]);
  if (!r.rows[0]) throw notFound('Радар не найден');
  /* Деньги не списываем при сохранении: доплатный поиск оплачивается, когда он состоялся (scheduler.js) */
  return { radar: view(r.rows[0]), extraPerDay: (hs.length - 1) * cfg.prices.schedSlot };
}

/* Ручной поиск по каталогу: мгновенно, бесплатно, с паузой и дневным лимитом */
export async function manualSearch(db, cfg, deps, userId, id, { boost = false } = {}) {
  const radar = await getRadar(db, userId, id);
  if (radar.state === 'draft') throw bad('radar_incomplete', 'Сначала закончи настройку радара', { missing: missingForSearch(radar), action: 'finish_setup' });
  const miss = missingForSearch(radar);
  if (miss.length) throw bad('radar_incomplete', miss[0].text, { missing: miss });
  const run = await db.tx(async t => {
    const u = (await t.query('SELECT tz, boosts FROM users WHERE id=$1 FOR UPDATE', [userId])).rows[0];
    const today = (await t.query(`SELECT count(*)::int AS n FROM radar_runs WHERE user_id=$1 AND kind IN ('manual','boost')
      AND (created_at AT TIME ZONE $2)::date = (now() AT TIME ZONE $2)::date`, [userId, u.tz])).rows[0].n;
    if (today >= cfg.limits.manualRunsPerDay) throw new AppError(429, 'day_cap', `Сегодня радары включали ${cfg.limits.manualRunsPerDay} раз. Дальше они ищут сами по расписанию`, { action: 'schedule' });
    const r = (await t.query('SELECT last_manual_at FROM radars WHERE id=$1 FOR UPDATE', [id])).rows[0];
    const next = r.last_manual_at ? new Date(r.last_manual_at).getTime() + cfg.limits.cooldownMin * 60e3 : 0;
    let kind = 'manual';
    if (next > Date.now()) {
      if (!boost || u.boosts < 1) throw new AppError(429, 'cooldown', `Следующий поиск этого радара после ${hhmm(next, u.tz)}`, { nextAt: new Date(next).toISOString(), boosts: u.boosts, action: u.boosts ? 'use_boost' : 'wait' });
      await t.query('UPDATE users SET boosts=boosts-1 WHERE id=$1', [userId]);
      kind = 'boost';
    }
    await t.query('UPDATE radars SET last_manual_at=now() WHERE id=$1', [id]);
    await t.query('UPDATE users SET first_search_at=COALESCE(first_search_at, now()) WHERE id=$1', [userId]);
    return (await t.query(`INSERT INTO radar_runs(radar_id, user_id, kind) VALUES ($1,$2,$3) RETURNING id`, [id, userId, kind])).rows[0].id;
  });
  const res = await matchRadar(db, cfg, radar, { runId: run });
  await db.query('UPDATE radar_runs SET found=$2 WHERE id=$1', [run, res.found]);
  const out = { runId: run, found: res.found, matches: res.matches, nextAt: new Date(Date.now() + cfg.limits.cooldownMin * 60e3).toISOString() };
  if (res.found === 0) {
    out.hints = await emptyHints(db, radar, await radarProfile(db, radar), cfg);
    if (deps.deep) out.deep = await deps.deep.offer(userId, radar).catch(() => null);
  }
  if (deps.onFirstSearch) await deps.onFirstSearch(userId).catch(() => {});
  return out;
}

const hhmm = (t, tz) => new Date(t).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: tz });

/* Черновики старше суток и удалённые старше 7 дней стираем вместе с выдачей */
export async function purgeStale(db, cfg, userId = null) {
  const a = await db.query(`DELETE FROM radars WHERE state='draft' AND created_at < now() - $1::interval AND ($2::bigint IS NULL OR user_id=$2) RETURNING id`, [`${cfg.limits.draftKeepHours} hours`, userId]);
  const b = await db.query(`DELETE FROM radars WHERE state='deleted' AND deleted_at < now() - $1::interval AND ($2::bigint IS NULL OR user_id=$2) RETURNING id`, [`${cfg.limits.deletedKeepDays} days`, userId]);
  return { drafts: a.rows.length, deleted: b.rows.length };
}
