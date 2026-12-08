/* Глубокий поиск с подставной нейросетью: бесплатный при пустом каталоге, кэш на сутки, потолок расходов, возвраты. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { balance } from '../src/economy/ledger.js';
import { makeDeep } from '../src/deep/service.js';
import { makeCtx, newUser, setCoins, activeRadar, daysAgo } from './helpers.js';

function fakeAi(jobs = null, { fail = false } = {}) {
  const calls = [];
  return {
    calls, available: true, canDeep: true,
    async deepSearch(args) {
      calls.push(args);
      if (fail) throw new Error('timeout');
      return { jobs: jobs ?? [
        { title: 'Florist', company: 'Anthos Flowers', url: 'https://anthos.example/jobs/florist', location: 'Limassol, Cyprus', postedAt: daysAgo(2), description: 'Bouquets and arrangements' },
        { title: 'Senior Florist', company: 'Kypros Blooms', url: 'https://boards.greenhouse.io/kyprosblooms/jobs/9', location: 'Nicosia, Cyprus', postedAt: daysAgo(1) },
        { title: 'Florist', company: 'Old Shop', url: 'https://old.example/1', location: 'Paphos', postedAt: daysAgo(40) },
        { title: 'Florist', company: '', url: 'https://nocompany.example/1', postedAt: daysAgo(1) },
      ], boards: ['https://jobs.lever.co/cyflowers'], usage: { input_tokens: 20000, output_tokens: 3000 }, searches: 12 };
    },
    async translateRole() { throw new Error('no'); },
  };
}

async function setup(over = {}, ai = fakeAi()) {
  const ctx = await makeCtx({ cfg: over });
  ctx.deps.ai = ai;
  ctx.deps.checkDead = async () => false;
  const deep = makeDeep(ctx.db, ctx.cfg, ctx.deps);
  const u = await newUser(ctx); await setCoins(ctx, u.id, 100);
  const r = await activeRadar(ctx, u.id, { roles: ['Florist'], countries: ['CY'], formats: [] });
  return { ctx, deep, u, r, ai };
}

test('пустой каталог: первый глубокий поиск бесплатный, находки идут в общий каталог и в радар', async () => {
  const { ctx, deep, u, r, ai } = await setup();
  assert.deepEqual((await deep.offer(u.id, r)).price, 0);
  const q = await deep.request(u.id, r.id);
  assert.equal(q.reason, 'free_empty');
  const done = await deep.tick();
  assert.equal(done.found, 2, 'старше 14 дней и без компании не берём');
  assert.equal(ai.calls[0].country, 'CY');
  assert.ok(ai.calls[0].titles.includes('Florist'));
  assert.equal(await balance(ctx.db, u.id), 100);
  const boards = (await ctx.db.query('SELECT platform, token, found_by FROM boards ORDER BY platform')).rows;
  assert.deepEqual(boards.map(b => `${b.platform}:${b.token}`), ['greenhouse:kyprosblooms', 'lever:cyflowers'], 'доски из находок пополняют список сбора');
});

test('Т10. Двойное нажатие: один поиск, одно списание', async () => {
  const { ctx, deep, u, r } = await setup();
  await ctx.db.query(`INSERT INTO deep_searches(user_id, radar_id, key, reason, status, finished_at) VALUES ($1,$2,'florist|CY','free_empty','done', now()-interval '2 days')`, [u.id, r.id]);
  const [a, b] = await Promise.all([deep.request(u.id, r.id), deep.request(u.id, r.id)]);
  assert.equal(a.reason, 'paid');
  assert.equal(b.note, 'already');
  assert.equal(await balance(ctx.db, u.id), 70);
});

test('тот же запрос за сутки — из каталога, без нейросети и бесплатно', async () => {
  const { ctx, deep, u, r, ai } = await setup();
  await deep.request(u.id, r.id); await deep.tick();
  const u2 = await newUser(ctx); await setCoins(ctx, u2.id, 100);
  const r2 = await activeRadar(ctx, u2.id, { roles: ['Floristin'], countries: ['CY'], formats: [] });
  const res = await deep.request(u2.id, r2.id);
  assert.equal(res.status, 'cached');
  assert.equal(res.found, 2);
  assert.equal(ai.calls.length, 1);
  assert.equal(await balance(ctx.db, u2.id), 100);
});

test('Т11. Потолок расходов на день: поиск встаёт в очередь на ночь, человек это видит', async () => {
  const { ctx, deep, u, r } = await setup({ deep: { dailyBudgetUsd: 0.1 } });
  const q = await deep.request(u.id, r.id);
  assert.equal(q.status, 'deferred');
  assert.match(q.text, /ночью/);
  assert.equal(await deep.tick(), null);
});

test('М13. Платный поиск ничего не нашёл или упал — монеты возвращаются', async () => {
  const empty = await setup({}, fakeAi([]));
  await empty.ctx.db.query(`INSERT INTO deep_searches(user_id, radar_id, key, reason, status, created_at, finished_at) VALUES ($1,$2,'florist|CY','free_empty','done', now()-interval '2 days', now()-interval '2 days')`, [empty.u.id, empty.r.id]);
  await empty.deep.request(empty.u.id, empty.r.id);
  assert.equal(await balance(empty.ctx.db, empty.u.id), 70);
  await empty.deep.tick();
  assert.equal(await balance(empty.ctx.db, empty.u.id), 100);

  const broken = await setup({}, fakeAi(null, { fail: true }));
  await broken.ctx.db.query(`INSERT INTO deep_searches(user_id, radar_id, key, reason, status, created_at, finished_at) VALUES ($1,$2,'florist|CY','free_empty','done', now()-interval '2 days', now()-interval '2 days')`, [broken.u.id, broken.r.id]);
  await broken.deep.request(broken.u.id, broken.r.id);
  const t = await broken.deep.tick();
  assert.match(t.error, /timeout/);
  assert.equal(await balance(broken.ctx.db, broken.u.id), 100);
});

test('без нейросети глубокий поиск честно выключен, обычный поиск работает', async () => {
  const { ctx, u, r } = await setup({}, { available: false, canDeep: false });
  const deep = makeDeep(ctx.db, ctx.cfg, ctx.deps);
  assert.equal((await deep.offer(u.id, r)).available, false);
  await assert.rejects(deep.request(u.id, r.id), e => e.code === 'deep_off');
});
