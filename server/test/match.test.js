/* Подбор: фильтры, оценка, зоны, повторный поиск, реакции, подсказки при пустом результате. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/radars/service.js';
import { feed, react } from '../src/radars/feed.js';
import { setResume } from '../src/radars/resume.js';
import { scoreJob, passesHard, DEFAULT_WEIGHTS } from '../src/match/score.js';
import { balance } from '../src/economy/ledger.js';
import { makeCtx, newUser, setCoins, activeRadar, addJobs, job, daysAgo } from './helpers.js';

const RESUME = `Екатерина, Senior Product Designer, katya@mail.ru, +7 999 123-45-67, t.me/katya
Опыт 8 лет: 2017 — н.в. Финтех, B2C. Figma, дизайн-система, прототипирование, кастдев, A/B тесты, usability testing, SQL.`;

test('веса оценки дают в сумме 100', () => {
  assert.equal(Object.values(DEFAULT_WEIGHTS).reduce((a, b) => a + b, 0), 100);
});

test('жёсткий фильтр: страна, формат, удалёнка из страны человека', () => {
  const p = { countries: ['DE'], formats: ['remote'], home: 'RU' };
  const base = { countries: [], remote_regions: [], relocation: false };
  assert.ok(passesHard({ ...base, countries: ['DE'], remote: 'yes' }, p));
  assert.ok(!passesHard({ ...base, countries: ['DE'], remote: 'no' }, p), 'офис, а нужна удалёнка');
  assert.ok(passesHard({ ...base, remote: 'yes', remote_regions: ['EU'] }, p), 'удалёнка по ЕС подходит тому, кто выбрал Германию');
  assert.ok(!passesHard({ ...base, remote: 'yes', remote_regions: ['US'] }, p));
  const ww = { countries: ['WW'], formats: ['remote'], home: 'RU' };
  assert.ok(passesHard({ ...base, remote: 'yes', remote_regions: ['WW'] }, ww));
  assert.ok(!passesHard({ ...base, remote: 'yes', remote_regions: ['US'] }, ww), 'удалёнка только из США не для человека из России');
  const reloc = { countries: ['PT'], formats: ['relocation'], home: 'RU' };
  assert.ok(passesHard({ ...base, countries: ['PT'], remote: 'no', relocation: true }, reloc));
});

test('ручной поиск: свои вакансии за доли секунды, лучшие сверху, зоны и «почему»', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx);
  await ctx.db.query(`UPDATE users SET home_country='RU' WHERE id=$1`, [u.id]);
  const r = await activeRadar(ctx, u.id);
  await setResume(ctx.db, ctx.cfg, ctx.deps, u.id, r.id, RESUME);
  await addJobs(ctx, [
    job({ title: 'Senior Product Designer', company: 'Fintech One', location: 'Berlin, Germany', description: 'Figma, design system, prototyping, A/B testing in a fintech app. Hybrid.', salaryText: '€80,000 per year' }),
    job({ title: 'Product Designer', company: 'Remote Co', location: 'Remote (Europe)', description: 'Figma, user research, usability testing', postedAt: daysAgo(6) }),
    job({ title: 'Junior Graphic Designer', company: 'Print Shop', location: 'Munich, Germany', description: 'Photoshop and InDesign for print' }),
    job({ title: 'Senior Product Designer', company: 'US Only', location: 'Remote - US', description: 'Figma' }),
    job({ title: 'Backend Engineer', company: 'Tech', location: 'Berlin, Germany', description: 'Go, Kafka' }),
    job({ title: 'Product Designer', company: 'Scam LLC', location: 'Berlin, Germany', description: 'Лёгкий заработок! Оплатите обучение и пишите в телеграм' }),
  ]);
  const t0 = Date.now();
  const res = await R.manualSearch(ctx.db, ctx.cfg, ctx.deps, u.id, r.id);
  assert.ok(Date.now() - t0 < 3000);
  const titles = res.matches.map(m => m.company);
  assert.equal(titles[0], 'Fintech One');
  assert.ok(titles.includes('Remote Co'));
  assert.ok(!titles.includes('Tech'), 'чужая профессия не попадает');
  assert.ok(!titles.includes('US Only'), 'удалёнка только для США не для человека из России');
  assert.ok(!titles.includes('Scam LLC'), 'скам не попадает');
  assert.equal(res.matches[0].zone, 'high');
  const f = await feed(ctx.db, ctx.cfg, u.id, r.id);
  assert.match(f[0].why, /профессия/);
  assert.match(f[0].why, /навыки: .*figma/);
  assert.equal(f[0].match, 'Высокое');
  /* второй поиск не повторяет уже найденное */
  await ctx.db.query('UPDATE radars SET last_manual_at=NULL');
  const again = await R.manualSearch(ctx.db, ctx.cfg, ctx.deps, u.id, r.id);
  assert.equal(again.found, 0);
});

test('резюме: контакты вырезаны до сохранения, навыки и стаж найдены, текст зашифрован', async () => {
  const ctx = await makeCtx();
  ctx.cfg.resumeKey = 'k'.repeat(40);
  const u = await newUser(ctx);
  const r = await activeRadar(ctx, u.id);
  const s = await setResume(ctx.db, ctx.cfg, ctx.deps, u.id, r.id, RESUME);
  assert.ok(s.skills.includes('figma') && s.skills.includes('design system') && s.skills.includes('user research'));
  assert.ok(s.years >= 8);
  assert.ok(s.contactsRemoved);
  const raw = (await ctx.db.query('SELECT text_enc FROM resumes')).rows[0].text_enc;
  assert.ok(raw.startsWith('v1:') && !raw.includes('Figma'));
  const { getResumeText } = await import('../src/radars/resume.js');
  const txt = await getResumeText(ctx.db, ctx.cfg, u.id, r.id);
  assert.ok(!/katya@mail\.ru|999 123|t\.me\/katya/.test(txt));
  await assert.rejects(setResume(ctx.db, ctx.cfg, ctx.deps, u.id, r.id, 'коротко'), e => e.code === 'resume_short');
});

test('Т9. Пусто: подсказки — другие страны, удалёнка, похожие профессии, глубокий поиск, ждать', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx);
  const r = await activeRadar(ctx, u.id, { roles: ['Florist'], countries: ['CY'], formats: ['Офис'] });
  await addJobs(ctx, [job({ title: 'Floristin', location: 'Hamburg, Germany', description: 'Blumen' }), job({ title: 'Florist', location: 'Remote', description: 'Online bouquets' })]);
  const res = await R.manualSearch(ctx.db, ctx.cfg, ctx.deps, u.id, r.id);
  assert.equal(res.found, 0);
  const acts = res.hints.map(h => h.action);
  assert.ok(acts.includes('add_countries') && res.hints.find(h => h.action === 'add_countries').countries.includes('DE'));
  assert.ok(acts.includes('add_remote'));
  assert.ok(acts.includes('add_related'));
  assert.ok(acts.includes('deep') && acts.includes('wait'));
});

test('реакции: скрытое уходит из ленты, понравившееся поднимает похожие, «мертва» награждается только после проверки', async () => {
  const ctx = await makeCtx();
  const u = await newUser(ctx); await setCoins(ctx, u.id, 0);
  const r = await activeRadar(ctx, u.id);
  await addJobs(ctx, [job({ company: 'A' }), job({ company: 'B' }), job({ company: 'C', url: 'https://dead.example/1' })]);
  await R.manualSearch(ctx.db, ctx.cfg, ctx.deps, u.id, r.id);
  let f = await feed(ctx.db, ctx.cfg, u.id, r.id);
  const byCo = Object.fromEntries(f.map(x => [x.company, x.id]));
  await react(ctx.db, ctx.cfg, ctx.deps, u.id, byCo.A, { action: 'hide', reason: 'Не мой уровень' });
  f = await feed(ctx.db, ctx.cfg, u.id, r.id);
  assert.ok(!f.some(x => x.company === 'A'));
  /* «Откликнулась» сразу после показа — промах пальцем: статус есть, монет нет */
  const fast = await react(ctx.db, ctx.cfg, ctx.deps, u.id, byCo.B, { action: 'status', status: 'Откликнулась' });
  assert.equal(fast.coins, 0);
  await ctx.db.query(`UPDATE radar_matches SET shown_at=now()-interval '10 minutes'`);
  await react(ctx.db, ctx.cfg, ctx.deps, u.id, byCo.B, { action: 'status', status: 'interview' });
  assert.equal(await balance(ctx.db, u.id), 30 + 50 /* ачивка «Позвали на созвон» */);
  /* «мертва»: ссылка живая — монет нет; ссылка мёртвая — 3 монеты и ачивка */
  ctx.deps.checkDead = async () => false;
  const alive = await react(ctx.db, ctx.cfg, ctx.deps, u.id, byCo.C, { action: 'dead' });
  assert.equal(alive.deadConfirmed, false);
  await ctx.db.query('UPDATE radar_matches SET dead_reported_at=NULL');
  ctx.deps.checkDead = async () => true;
  const dead = await react(ctx.db, ctx.cfg, ctx.deps, u.id, byCo.C, { action: 'dead' });
  assert.equal(dead.deadConfirmed, true);
  assert.equal(await balance(ctx.db, u.id), 80 + 3 + 15 /* и ачивка «Санитар радара» */);
  assert.ok((await ctx.db.query(`SELECT closed_at FROM jobs WHERE url='https://dead.example/1'`)).rows[0].closed_at);
});

test('чужой радар и чужая вакансия недоступны', async () => {
  const ctx = await makeCtx();
  const a = await newUser(ctx), b = await newUser(ctx);
  const r = await activeRadar(ctx, a.id);
  await addJobs(ctx, [job()]);
  await R.manualSearch(ctx.db, ctx.cfg, ctx.deps, a.id, r.id);
  const [m] = await feed(ctx.db, ctx.cfg, a.id, r.id);
  await assert.rejects(feed(ctx.db, ctx.cfg, b.id, r.id), e => e.status === 404);
  await assert.rejects(react(ctx.db, ctx.cfg, ctx.deps, b.id, m.id, { action: 'fav' }), e => e.status === 404);
  await assert.rejects(R.updateRadar(ctx.db, ctx.cfg, ctx.deps, b.id, r.id, { focus: 'x' }), e => e.status === 404);
});

test('свежесть и уровень меняют оценку предсказуемо', () => {
  const p = { titles: ['Product Designer'], titleStems: [['product', 'design']], titleVecs: [], occupations: ['product-designer'], related: [], level: 'senior', countries: ['DE'], formats: [], home: 'RU', salaryMin: null, focusStems: [], skills: [], resumeVec: null };
  const j = d => ({ title: 'Senior Product Designer', description: '', occupation_key: 'product-designer', seniority: 'senior', countries: ['DE'], remote: 'no', remote_regions: [], posted_at: daysAgo(d) });
  assert.ok(scoreJob(j(0), p).score > scoreJob(j(7), p).score);
  assert.ok(scoreJob(j(0), p).score > scoreJob({ ...j(0), seniority: 'junior' }, p).score);
});
