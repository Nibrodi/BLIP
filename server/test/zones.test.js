/* Выбор Катерины 9 декабря: запуск в России, вакансии ищет Claude.
   Две зоны: api в России (люди, радары, монеты) и сборщик за рубежом (каталог и нейросеть). */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, listen } from '../src/api/server.js';
import { balance } from '../src/economy/ledger.js';
import { coverLetter } from '../src/ai/assist.js';
import { makeCtx, newUser, setCoins, activeRadar, daysAgo } from './helpers.js';

const asked = { translate: [], deep: [] };
const claude = {
  name: 'anthropic', available: true, canDeep: true, foreign: true,
  async translateRole(a) {
    asked.translate.push(a.role);
    return { occupation_key: null, titles: { en: ['Sommelier', 'Wine Steward'], de: ['Sommelier'], fr: ['Sommelier'], es: ['Sumiller'], sv: ['Sommelier'], nb: ['Sommelier'], pl: ['Sommelier'], ru: ['Сомелье'] } };
  },
  async deepSearch(a) {
    asked.deep.push(a);
    return { jobs: [
      { title: 'Sommelier', company: 'Ayia Napa Wine Bar', url: 'https://ayianapa-wine.example/jobs/sommelier', location: 'Ayia Napa, Cyprus', postedAt: daysAgo(1), description: 'Wine list, tastings, guests' },
      { title: 'Head Sommelier', company: 'Limassol Marina Hotel', url: 'https://boards.greenhouse.io/limassolmarina/jobs/77', location: 'Limassol, Cyprus', postedAt: daysAgo(2) },
    ], usage: { input_tokens: 15000, output_tokens: 2000 }, searches: 8 };
  },
};

/* сборщик за рубежом: своя база, нейросеть Claude */
const col = await makeCtx({ cfg: { role: 'collector', region: 'ru', aiProvider: 'anthropic' } });
col.deps.ai = claude;
col.deps.checkDead = async () => false;
const colSrv = await listen(makeApp(col), 0);
const colBase = `http://127.0.0.1:${colSrv.address().port}`;

/* api в России: своя база, нейросети нет, всё нейросетевое — через сборщик */
const api = await makeCtx({
  cfg: { role: 'api', region: 'ru', aiProvider: 'anthropic', mirror: { collectorUrl: 'http://collector.test' } },
  fetchHandlers: { 'collector.test': async (url, opts) => { const r = await fetch(url.replace('http://collector.test', colBase), opts); return { status: r.status, body: await r.text() }; } },
});
after(() => colSrv.close());

test('Россия + Claude: резюме и люди в России, нейросеть только у сборщика', () => {
  assert.equal(api.cfg.ai.sendResume, false);
  assert.equal(api.deps.ai.available, false, 'в российской зоне своей нейросети нет');
  assert.equal(api.deps.ai.canTranslate, true);
  assert.ok(api.deps.remoteDeep, 'глубокий поиск через сборщик');
});

let user, radar;
test('редкая должность переводится нейросетью сборщика, уходит только название должности', async () => {
  user = await newUser(api); await setCoins(api, user.id, 100);
  radar = await activeRadar(api, user.id, { roles: ['Сомелье'], countries: ['CY'], formats: [] });
  const titles = radar.searchTitles || radar.search_titles;
  assert.ok(titles.en.includes('Sommelier'));
  assert.deepEqual(asked.translate, ['Сомелье']);
  await activeRadar(api, (await newUser(api)).id, { roles: ['Сомелье'], countries: ['CY'], formats: [] });
  assert.equal(asked.translate.length, 1, 'перевод запомнен в российской базе');
});

test('глубокий поиск: ищет сборщик, вакансии приходят мостом и попадают в радар', async () => {
  const q = await api.deps.deep.request(user.id, radar.id);
  assert.equal(q.reason, 'free_empty');
  const done = await api.deps.deep.tick();
  assert.equal(done.error, undefined, done.error);
  assert.equal(done.found, 2);
  const a = asked.deep[0];
  assert.deepEqual(Object.keys(a).sort(), ['country', 'exclude', 'titles'], 'сборщику уходят только должности и страна');
  assert.equal(a.country, 'CY');
  assert.ok(a.titles.includes('Sommelier'));
  const here = (await api.db.query(`SELECT count(*)::int AS n FROM jobs WHERE source='deep'`)).rows[0].n;
  assert.equal(here, 2, 'вакансии в российской базе');
  assert.equal(await balance(api.db, user.id), 100, 'первый поиск по пустому запросу бесплатный');
});

test('письмо и разбор резюме в российской зоне выключены честно, монеты не списываются', async () => {
  const m = (await api.db.query('SELECT m.id FROM radar_matches m WHERE m.radar_id=$1 LIMIT 1', [radar.id])).rows[0];
  await assert.rejects(coverLetter(api.db, api.cfg, api.deps.ai, user.id, m.id, 'letter-0001'), e => e.code === 'ai_off');
  assert.equal(await balance(api.db, user.id), 100);
});
