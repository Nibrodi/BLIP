/* Монеты: журнал, идемпотентность, параллельные списания, потолки наград. Номера — разделы docs/scenarios.md. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { post, spend, refund, balance } from '../src/economy/ledger.js';
import { statusReward, friendReward, gameReward, checkAchievements } from '../src/economy/rewards.js';
import { buy } from '../src/users/service.js';
import { onFirstSearch, createInvite } from '../src/users/service.js';
import { makeCtx, newUser, setCoins } from './helpers.js';

test('стартовые монеты один раз', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx, 1001);
  assert.equal(await balance(ctx.db, u.id), ctx.cfg.rewards.start);
  await newUser(ctx, 1001); /* второй вход того же человека */
  assert.equal(await balance(ctx.db, u.id), ctx.cfg.rewards.start);
});

test('М1. Баланс не уходит в минус, двойное списание по одному ключу — одно', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx); await setCoins(ctx, u.id, 30);
  await ctx.db.tx(t => spend(t, { userId: u.id, price: 25, kind: 'letter', key: 'k1' }));
  await ctx.db.tx(t => spend(t, { userId: u.id, price: 25, kind: 'letter', key: 'k1' }));
  assert.equal(await balance(ctx.db, u.id), 5);
  await assert.rejects(ctx.db.tx(t => spend(t, { userId: u.id, price: 25, kind: 'letter', key: 'k2' })), e => e.code === 'not_enough_coins' && e.extra.have === 5);
});

test('М2. Два параллельных списания на последние монеты — проходит одно', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx); await setCoins(ctx, u.id, 50);
  const rs = await Promise.allSettled([1, 2, 3].map(i => ctx.db.tx(t => spend(t, { userId: u.id, price: 50, kind: 'radar', key: 'p' + i }))));
  assert.equal(rs.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(await balance(ctx.db, u.id), 0);
});

test('М3. Возврат ровно один раз и не больше списанного', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx); await setCoins(ctx, u.id, 100);
  await ctx.db.tx(t => spend(t, { userId: u.id, price: 80, kind: 'review', key: 'rv' }));
  await ctx.db.tx(t => refund(t, u.id, 'rv', 'ai_error'));
  await ctx.db.tx(t => refund(t, u.id, 'rv', 'ai_error'));
  assert.equal(await balance(ctx.db, u.id), 100);
  const r = await ctx.db.tx(t => refund(t, u.id, 'nothing', 'x'));
  assert.equal(r.applied, false);
});

test('М4. Отклики: 10 монет за вакансию один раз, не больше 10 наград в день, туда-обратно не фармится', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx); await setCoins(ctx, u.id, 0);
  for (let i = 0; i < 15; i++) await ctx.db.tx(t => statusReward(t, ctx.cfg, u.id, 1000 + i, 'applied'));
  assert.equal(await balance(ctx.db, u.id), 100);
  await ctx.db.tx(t => statusReward(t, ctx.cfg, u.id, 1000, 'applied'));
  assert.equal(await balance(ctx.db, u.id), 100);
});

test('М5. Оффер — не чаще раза в неделю, собеседования — 3 в день', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx); await setCoins(ctx, u.id, 0);
  for (let i = 0; i < 3; i++) await ctx.db.tx(t => statusReward(t, ctx.cfg, u.id, 2000 + i, 'offer'));
  for (let i = 0; i < 5; i++) await ctx.db.tx(t => statusReward(t, ctx.cfg, u.id, 3000 + i, 'interview'));
  assert.equal(await balance(ctx.db, u.id), 100 + 3 * 30);
});

test('М6. Друг: себя пригласить нельзя, один друг — одна награда, засчитывается за первый поиск', async () => {
  const ctx = await makeCtx();
  const a = await newUser(ctx, 2001); await setCoins(ctx, a.id, 0);
  assert.equal((await ctx.db.tx(t => friendReward(t, ctx.cfg, a.id, a.id))).applied, false);
  const inv = await createInvite(ctx.db, a.id, 'Маша');
  const b = await newUser(ctx, 2002, inv.startParam);
  assert.equal(await balance(ctx.db, a.id), 0, 'просто открыть ссылку мало');
  await onFirstSearch(ctx.db, ctx.cfg, b.id);
  await onFirstSearch(ctx.db, ctx.cfg, b.id);
  assert.equal(await balance(ctx.db, a.id), ctx.cfg.rewards.friend + 30 /* ачивка «Своя банда» */);
  /* уже существующий человек по чужой ссылке другом не становится */
  const inv2 = await createInvite(ctx.db, a.id, 'Петя');
  await newUser(ctx, 2002, inv2.startParam);
  assert.equal((await ctx.db.query('SELECT joined_user_id FROM invites WHERE code=$1', [inv2.code])).rows[0].joined_user_id, null);
});

test('М7. Мини-игра: только во время настоящего запуска, одна игра на запуск, 3 монеты в день', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx); await setCoins(ctx, u.id, 0);
  assert.equal((await ctx.db.tx(t => gameReward(t, ctx.cfg, u.id, 999999, 40))).reason, 'no_run');
  const r = (await ctx.db.query(`INSERT INTO radars(user_id, state, roles, countries) VALUES ($1,'active','{a}','{DE}') RETURNING id`, [u.id])).rows[0];
  const runs = [];
  for (let i = 0; i < 5; i++) runs.push((await ctx.db.query(`INSERT INTO radar_runs(radar_id, user_id, kind) VALUES ($1,$2,'manual') RETURNING id`, [r.id, u.id])).rows[0].id);
  await ctx.db.tx(t => gameReward(t, ctx.cfg, u.id, runs[0], 10_000)); /* очки режутся до возможного максимума */
  assert.equal((await ctx.db.tx(t => gameReward(t, ctx.cfg, u.id, runs[0], 40))).reason, 'already');
  for (const id of runs.slice(1)) await ctx.db.tx(t => gameReward(t, ctx.cfg, u.id, id, 40));
  assert.equal(await balance(ctx.db, u.id), ctx.cfg.rewards.gamePerDay);
});

test('М8. Ачивки — по засчитанным наградам и один раз', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx); await setCoins(ctx, u.id, 0);
  await ctx.db.tx(t => statusReward(t, ctx.cfg, u.id, 1, 'applied'));
  await ctx.db.tx(t => checkAchievements(t, u.id));
  await ctx.db.tx(t => checkAchievements(t, u.id));
  assert.equal(await balance(ctx.db, u.id), 10 + 20);
});

test('М9. Скин покупается один раз, повторная покупка только надевает', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx); await setCoins(ctx, u.id, 300);
  await buy(ctx.db, ctx.cfg, u.id, 'skin:neon', 'key-1');
  await buy(ctx.db, ctx.cfg, u.id, 'skin:neon', 'key-2');
  assert.equal(await balance(ctx.db, u.id), 180);
  await buy(ctx.db, ctx.cfg, u.id, 'boost', 'key-3');
  await buy(ctx.db, ctx.cfg, u.id, 'boost', 'key-3');
  assert.equal(await balance(ctx.db, u.id), 150);
  assert.equal((await ctx.db.query('SELECT boosts FROM users WHERE id=$1', [u.id])).rows[0].boosts, 1);
});

test('журнал — единственный источник баланса', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx);
  await ctx.db.tx(t => post(t, { userId: u.id, delta: 7, kind: 'admin', key: 'a' }));
  const sum = (await ctx.db.query('SELECT sum(delta)::int AS s FROM ledger WHERE user_id=$1', [u.id])).rows[0].s;
  assert.equal(await balance(ctx.db, u.id), sum);
});
