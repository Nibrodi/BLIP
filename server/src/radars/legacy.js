/* Перенос радаров из прототипа (localStorage «jr-prof-*»): активный радар лежит в полях профиля, остальные в p.radars.
   Переносим настройки один раз, когда у человека на сервере ещё нет радаров. Монеты прототипа не переносим:
   они считались в браузере и их можно было накрутить. Стартовые монеты сервер даёт сам. */
import { AppError } from '../errors.js';
import { createRadar, activateRadar, getRadar } from './service.js';
import { cleanPatch } from './validate.js';

const RFL = ['roles', 'countries', 'formats', 'focus', 'role', 'level', 'sched'];

export function fromPrototype(p) {
  const list = Array.isArray(p?.radars) && p.radars.length ? p.radars : [{ id: 'r1' }];
  return list.map(r => {
    const src = r.id === p.ar || list.length === 1 ? { ...r, ...Object.fromEntries(RFL.filter(k => k in p).map(k => [k, p[k]])) } : r;
    return {
      clientId: String(src.id || 'r1'),
      roles: (src.roles || []).length ? src.roles : [src.role].filter(Boolean),
      countries: src.countries || [], formats: src.formats || [], focus: src.focus || '', level: src.level || null,
      schedHours: Array.isArray(src.sched) && src.sched.length ? src.sched.slice(0, 3) : [9],
    };
  });
}

export async function importPrototype(db, cfg, deps, userId, profile) {
  const has = (await db.query(`SELECT count(*)::int AS n FROM radars WHERE user_id=$1 AND state IN ('active','paused')`, [userId])).rows[0].n;
  if (has) throw new AppError(409, 'already_imported', 'Радары уже есть на сервере, перенос не нужен');
  const out = [];
  for (const r of fromPrototype(profile).slice(0, cfg.limits.radarMax)) {
    try { cleanPatch(r, cfg); } catch { continue; }
    const v = await createRadar(db, cfg, deps, userId, r);
    /* перенос бесплатный: в прототипе за эти радары уже заплатили */
    if (!v.missing.length) {
      await db.query(`UPDATE radars SET state='active', paid=true, activated_at=now() WHERE id=$1`, [v.id]);
      out.push((await getRadar(db, userId, v.id)).id);
    } else out.push(v.id); /* без стран или должностей — остаётся черновиком, приложение предложит донастроить */
    if (v.missing.length) break; /* черновик может быть только один */
  }
  return { imported: out.length, ids: out };
}

export { activateRadar };
