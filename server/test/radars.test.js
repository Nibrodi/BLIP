/* Жизнь радара: создание, настройка, оплата, удаление, восстановление, запуски. Т — тупики, М — монеты (docs/scenarios.md). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/radars/service.js';
import { balance } from '../src/economy/ledger.js';
import { runSchedule } from '../src/jobs/scheduler.js';
import { importPrototype } from '../src/radars/legacy.js';
import { makeCtx, newUser, setCoins, activeRadar, addJobs, job } from './helpers.js';

const mk = (ctx, u, x = {}) => R.createRadar(ctx.db, ctx.cfg, ctx.deps, u.id, { roles: ['Florist'], countries: ['DE'], ...x });

test('первый радар бесплатно, второй за 50 монет; должность переводится на языки стран', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx); await setCoins(ctx, u.id, 60);
  const a = await mk(ctx, u, { roles: ['флорист'] });
  assert.deepEqual(a.occupations, ['florist']);
  assert.ok(a.searchTitles.de.includes('Floristin'));
  assert.equal((await R.activateRadar(ctx.db, ctx.cfg, u.id, a.id)).charged, 0);
  const b = await mk(ctx, u, { roles: ['Barista'] });
  assert.equal((await R.activateRadar(ctx.db, ctx.cfg, u.id, b.id)).charged, 50);
  assert.equal(await balance(ctx.db, u.id), 10);
});

test('Т1. Бросила настройку нового радара: монеты целы, черновик один и сам удалится', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx); await setCoins(ctx, u.id, 100);
  await activeRadar(ctx, u.id);
  const d1 = await R.createRadar(ctx.db, ctx.cfg, ctx.deps, u.id, { roles: ['Barista'] });
  const d2 = await R.createRadar(ctx.db, ctx.cfg, ctx.deps, u.id, { roles: ['Cook'] });
  assert.equal(d1.id, d2.id, 'двойной тап и повторное «Создать» — тот же черновик');
  assert.equal(await balance(ctx.db, u.id), 100);
  await ctx.db.query(`UPDATE radars SET created_at=now()-interval '2 days' WHERE id=$1`, [d1.id]);
  await R.purgeStale(ctx.db, ctx.cfg);
  assert.equal((await R.listRadars(ctx.db, ctx.cfg, u.id)).length, 1);
});

test('Т2. Нельзя закончить настройку без стран — понятно, чего не хватает', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx);
  const d = await R.createRadar(ctx.db, ctx.cfg, ctx.deps, u.id, { roles: ['Barista'] });
  assert.equal(d.missing[0].field, 'countries');
  await assert.rejects(R.activateRadar(ctx.db, ctx.cfg, u.id, d.id), e => e.code === 'radar_incomplete' && e.extra.missing[0].field === 'countries');
  await assert.rejects(R.manualSearch(ctx.db, ctx.cfg, ctx.deps, u.id, d.id), e => e.extra.action === 'finish_setup');
});

test('Т3. Не хватает монет на второй радар: черновик остаётся, монеты не тронуты, ответ говорит, сколько нужно', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx); await setCoins(ctx, u.id, 20);
  await activeRadar(ctx, u.id);
  const d = await mk(ctx, u);
  await assert.rejects(R.activateRadar(ctx.db, ctx.cfg, u.id, d.id), e => e.code === 'not_enough_coins' && e.extra.need === 50 && e.extra.have === 20);
  assert.equal((await R.getRadar(ctx.db, u.id, d.id)).state, 'draft');
  await setCoins(ctx, u.id, 50);
  await R.activateRadar(ctx.db, ctx.cfg, u.id, d.id);
  await R.activateRadar(ctx.db, ctx.cfg, u.id, d.id);
  assert.equal(await balance(ctx.db, u.id), 0, 'повтор активации не списывает второй раз');
});

test('Т4. Последний радар удалить нельзя, черновик — можно всегда', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx);
  const a = await activeRadar(ctx, u.id);
  await assert.rejects(R.deleteRadar(ctx.db, ctx.cfg, u.id, a.id), e => e.code === 'last_radar' && e.extra.action === 'edit_or_pause');
  const d = await mk(ctx, u, { countries: [] });
  assert.deepEqual(await R.deleteRadar(ctx.db, ctx.cfg, u.id, d.id), { deleted: true, restorable: false });
});

test('Т5. Удалила по ошибке — возвращается 7 дней вместе с вакансиями, без новой оплаты', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx); await setCoins(ctx, u.id, 50);
  await activeRadar(ctx, u.id);
  const b = await activeRadar(ctx, u.id, { roles: ['Florist'] });
  await addJobs(ctx, [job({ title: 'Florist', description: 'Bouquets' })]);
  await R.manualSearch(ctx.db, ctx.cfg, ctx.deps, u.id, b.id);
  await R.deleteRadar(ctx.db, ctx.cfg, u.id, b.id);
  assert.equal((await R.listRadars(ctx.db, ctx.cfg, u.id)).find(r => r.id === b.id).state, 'deleted');
  const back = await R.restoreRadar(ctx.db, ctx.cfg, u.id, b.id);
  assert.equal(back.charged, 0);
  assert.equal((await ctx.db.query('SELECT count(*)::int AS n FROM radar_matches WHERE radar_id=$1', [b.id])).rows[0].n, 1);
  await R.deleteRadar(ctx.db, ctx.cfg, u.id, b.id);
  await ctx.db.query(`UPDATE radars SET deleted_at=now()-interval '8 days' WHERE id=$1`, [b.id]);
  await assert.rejects(R.restoreRadar(ctx.db, ctx.cfg, u.id, b.id), e => e.code === 'restore_expired');
});

test('М10. «Удалить бесплатный → создать бесплатный → вернуть первый» не даёт второй радар даром', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx); await setCoins(ctx, u.id, 0);
  const a = await activeRadar(ctx, u.id);
  const b0 = await mk(ctx, u);
  await setCoins(ctx, u.id, 50); await R.activateRadar(ctx.db, ctx.cfg, u.id, b0.id); /* платный второй */
  await R.deleteRadar(ctx.db, ctx.cfg, u.id, b0.id);
  await R.deleteRadar(ctx.db, ctx.cfg, u.id, a.id).catch(() => {}); /* последний — нельзя */
  /* обходной путь: у человека один бесплатный радар a; удаляем b0 (платный), возвращаем — без доплаты */
  assert.equal((await R.restoreRadar(ctx.db, ctx.cfg, u.id, b0.id)).charged, 0);
  /* а бесплатный, возвращённый к существующим, — платный */
  const c = await mk(ctx, u, { roles: ['Cook'] });
  await setCoins(ctx, u.id, 50); await R.activateRadar(ctx.db, ctx.cfg, u.id, c.id);
  await R.deleteRadar(ctx.db, ctx.cfg, u.id, a.id);
  await setCoins(ctx, u.id, 0);
  await assert.rejects(R.restoreRadar(ctx.db, ctx.cfg, u.id, a.id), e => e.code === 'not_enough_coins');
});

test('Т6. Лимит 10 радаров: и создание, и восстановление подсказывают, что делать', async () => {
  const ctx = await makeCtx({ cfg: { limits: { radarMax: 2 } } });
  const u = await newUser(ctx); await setCoins(ctx, u.id, 500);
  await activeRadar(ctx, u.id);
  const b = await activeRadar(ctx, u.id, { roles: ['Cook'] });
  await assert.rejects(mk(ctx, u), e => e.code === 'radar_limit' && e.extra.action === 'manage_radars');
  await R.deleteRadar(ctx.db, ctx.cfg, u.id, b.id);
  await activeRadar(ctx, u.id, { roles: ['Barista'] });
  await assert.rejects(R.restoreRadar(ctx.db, ctx.cfg, u.id, b.id), e => e.code === 'radar_limit');
});

test('Т7. Пауза 10 минут у каждого радара отдельно, буст снимает паузу, дневной лимит общий', async () => {
  const ctx = await makeCtx({ cfg: { limits: { manualRunsPerDay: 3 } } });
  const u = await newUser(ctx); await setCoins(ctx, u.id, 100);
  const a = await activeRadar(ctx, u.id);
  const b = await activeRadar(ctx, u.id, { roles: ['Florist'] });
  await R.manualSearch(ctx.db, ctx.cfg, ctx.deps, u.id, a.id);
  await assert.rejects(R.manualSearch(ctx.db, ctx.cfg, ctx.deps, u.id, a.id), e => e.code === 'cooldown' && e.extra.action === 'wait');
  await R.manualSearch(ctx.db, ctx.cfg, ctx.deps, u.id, b.id); /* у другого радара своя пауза */
  await ctx.db.query('UPDATE users SET boosts=1 WHERE id=$1', [u.id]);
  await assert.rejects(R.manualSearch(ctx.db, ctx.cfg, ctx.deps, u.id, a.id), e => e.extra.action === 'use_boost');
  await R.manualSearch(ctx.db, ctx.cfg, ctx.deps, u.id, a.id, { boost: true });
  assert.equal((await ctx.db.query('SELECT boosts FROM users WHERE id=$1', [u.id])).rows[0].boosts, 0);
  await ctx.db.query(`UPDATE radars SET last_manual_at=now()-interval '1 hour'`);
  await assert.rejects(R.manualSearch(ctx.db, ctx.cfg, ctx.deps, u.id, b.id), e => e.code === 'day_cap' && e.extra.action === 'schedule');
});

test('М11. Пауза переживает удаление и возврат радара', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx); await setCoins(ctx, u.id, 100);
  await activeRadar(ctx, u.id);
  const b = await activeRadar(ctx, u.id, { roles: ['Cook'] });
  await R.manualSearch(ctx.db, ctx.cfg, ctx.deps, u.id, b.id);
  await R.deleteRadar(ctx.db, ctx.cfg, u.id, b.id);
  await R.restoreRadar(ctx.db, ctx.cfg, u.id, b.id);
  await assert.rejects(R.manualSearch(ctx.db, ctx.cfg, ctx.deps, u.id, b.id), e => e.code === 'cooldown');
});

test('М12. Автопоиск: первый в день бесплатно, доплатный списывается, когда состоялся; нет монет — пропуск и одно сообщение', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx); await setCoins(ctx, u.id, 1);
  await ctx.db.query(`UPDATE users SET tz='UTC' WHERE id=$1`, [u.id]);
  const a = await activeRadar(ctx, u.id);
  const h = new Date().getUTCHours();
  const other = h > 0 ? h - 1 : 23;
  /* текущий час — второй по порядку слот, значит платный */
  const hours = [Math.min(h, other), Math.max(h, other)];
  const res = await R.setSchedule(ctx.db, ctx.cfg, u.id, a.id, hours);
  assert.equal(res.extraPerDay, 1);
  assert.equal(await balance(ctx.db, u.id), 1, 'при сохранении не списываем');
  const sent = [];
  const notify = async (id, text) => sent.push(text);
  await runSchedule(ctx.db, ctx.cfg, { notify });
  await runSchedule(ctx.db, ctx.cfg, { notify }); /* тот же час второй раз — ничего */
  const paid = hours.indexOf(h) > 0;
  assert.equal(await balance(ctx.db, u.id), paid ? 0 : 1);
  /* «следующий день»: новый слот с новым ключом оплаты, а монет уже нет */
  await ctx.db.query('DELETE FROM radar_runs'); await ctx.db.query("DELETE FROM ledger WHERE kind='sched_slot'");
  await runSchedule(ctx.db, ctx.cfg, { notify });
  await ctx.db.query('DELETE FROM radar_runs');
  await runSchedule(ctx.db, ctx.cfg, { notify });
  if (paid) {
    assert.equal(await balance(ctx.db, u.id), 0);
    assert.equal(sent.filter(s => s.startsWith('Монетки кончились')).length, 1);
  }
});

test('Т8. Пояс меняется раз в сутки (иначе лишний бесплатный автопоиск)', async () => {
  const ctx = await makeCtx();
  const { setTimezone } = await import('../src/users/service.js');
  const u = await newUser(ctx);
  await setTimezone(ctx.db, ctx.cfg, u.id, 'Asia/Tbilisi');
  await assert.rejects(setTimezone(ctx.db, ctx.cfg, u.id, 'Europe/Berlin'), e => e.code === 'tz_cooldown');
  await assert.rejects(setTimezone(ctx.db, ctx.cfg, u.id, 'Mars/Olympus'), e => e.code === 'bad_tz');
});

test('перенос радаров из прототипа: страны и форматы по-русски, второй перенос не нужен', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx);
  const profile = { ar: 'r1', roles: ['Senior Product Designer'], countries: ['Германия', 'Удалёнка отовсюду'], formats: ['Удалёнка', 'Релокация'], level: 'Senior', sched: [9],
    radars: [{ id: 'r1' }, { id: 'rabc', roles: ['Florist'], countries: ['Кипр'], formats: ['Офис'], sched: [10, 18] }] };
  const r = await importPrototype(ctx.db, ctx.cfg, ctx.deps, u.id, profile);
  assert.equal(r.imported, 2);
  const list = await R.listRadars(ctx.db, ctx.cfg, u.id);
  assert.deepEqual(list[0].countries, ['DE', 'WW']);
  assert.deepEqual(list[0].formats, ['remote', 'relocation']);
  assert.equal(list[1].clientId, 'rabc');
  assert.deepEqual(list[1].schedHours, [10, 18]);
  await assert.rejects(importPrototype(ctx.db, ctx.cfg, ctx.deps, u.id, profile), e => e.code === 'already_imported');
});
