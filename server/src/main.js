/* Запуск сервера. SERVER_ROLE решает, что работает в этом процессе:
   api — приложение, радары, монеты, автопоиск (в России при LAUNCH_REGION=ru);
   collector — сборщик каталога и глубокий поиск (за рубежом);
   all — всё сразу (LAUNCH_REGION=world или разработка). */
import { loadConfig } from './config.js';
import { openDb, migrate } from './db/index.js';
import { makeHttp } from './catalog/http.js';
import { makeEmbedder } from './match/embed.js';
import { makeAi } from './ai/index.js';
import { makeDeep } from './deep/service.js';
import { makeBot, COMMANDS } from './telegram/bot.js';
import { retention } from './users/account.js';
import { makeDeadChecker } from './radars/feed.js';
import { onFirstSearch } from './users/service.js';
import { seedOccupations } from './occupations/classify.js';
import { addBoard, tickBoards, tickFeeds, tickGov, sweep } from './catalog/collector.js';
import { pull, sign } from './catalog/mirror.js';
import { runSchedule } from './jobs/scheduler.js';
import { purgeStale } from './radars/service.js';
import { makeApp, listen } from './api/server.js';
import { BOARDS_SEED } from '../data/boards.seed.js';

export async function buildContext(cfg, { db = null, fetchImpl = fetch, anthropicClient } = {}) {
  db ??= await openDb(cfg.databaseUrl);
  await migrate(db);
  await seedOccupations(db);
  const log = (...a) => console.log(new Date().toISOString(), ...a);
  const http = makeHttp({ userAgent: cfg.collector.userAgent, fetchImpl });
  const embedder = makeEmbedder(cfg.embed);
  const bot = makeBot(cfg, { fetchImpl });
  const deps = { http, embedder, bot, checkDead: makeDeadChecker(http) };
  /* Нейросеть зовём там, где она доступна: в api при region=ru только российская, зарубежная — через сборщик.
     Сборщику уходят только должность и страна, данных человека там нет. */
  const aiHere = !(cfg.role === 'api' && cfg.region === 'ru' && cfg.ai.foreign);
  const collector = cfg.role === 'api' && cfg.mirror.collectorUrl
    ? async (path, payload, timeoutMs) => {
      const body = JSON.stringify(payload);
      const r = await fetchImpl(cfg.mirror.collectorUrl.replace(/\/$/, '') + path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-blip-sig': sign(cfg.mirror.secret, body) }, body, signal: AbortSignal.timeout(timeoutMs) });
      if (!r.ok) throw new Error(`collector ${path} ${r.status}`);
      return r.json();
    }
    : null;
  if (aiHere) deps.ai = await makeAi(cfg, { http, fetchImpl, anthropicClient });
  else deps.ai = {
    name: cfg.ai.provider, available: false, canDeep: false, foreign: true,
    /* редкую должность переводит нейросеть сборщика; письмо и разбор резюме здесь выключены — им нужно резюме */
    canTranslate: !!collector,
    async translateRole({ role }) {
      if (!collector) throw new Error('Нет сборщика');
      const r = await collector('/internal/translate', { role }, 60e3);
      if (!r || r.source === 'raw') throw new Error('Сборщик не перевёл должность');
      return { occupation_key: r.key, titles: r.titles };
    },
  };
  if (collector) {
    deps.pullMirror = () => pull(db, cfg, fetchImpl);
    if (!aiHere) deps.remoteDeep = payload => collector('/internal/deep', payload, 15 * 60e3);
  }
  deps.notify = async (userId, text, extra) => {
    const u = (await db.query('SELECT tg_id FROM users WHERE id=$1', [userId])).rows[0];
    if (u?.tg_id) await bot.send(u.tg_id, text, extra);
  };
  deps.onFirstSearch = userId => onFirstSearch(db, cfg, userId);
  deps.deep = makeDeep(db, cfg, deps);
  return { db, cfg, deps, log };
}

function every(ms, name, fn, log) {
  let busy = false;
  const run = async () => { if (busy) return; busy = true; try { await fn(); } catch (e) { log('job', name, e.stack || e.message); } finally { busy = false; } };
  setTimeout(run, 2000);
  return setInterval(run, ms);
}

export async function start(cfg = loadConfig()) {
  const ctx = await buildContext(cfg);
  const { db, deps, log } = ctx;
  const api = cfg.role === 'api' || cfg.role === 'all', col = cfg.role === 'collector' || cfg.role === 'all';
  if (col) for (const [p, t] of BOARDS_SEED) await addBoard(db, p, t, 'seed');
  if (api) {
    every(60e3, 'schedule', () => runSchedule(db, cfg, { notify: deps.notify }), log);
    every(15e3, 'deep', () => deps.deep.tick(), log);
    every(3600e3, 'purge', () => purgeStale(db, cfg), log);
    every(3600e3, 'idem-clean', () => db.query("DELETE FROM idempotency WHERE created_at < now() - interval '2 days'"), log);
    every(24 * 3600e3, 'retention', () => retention(db, cfg, { notify: deps.notify }), log);
    if (cfg.telegram.botToken) deps.bot.call('setMyCommands', { commands: COMMANDS }).catch(e => log('setMyCommands', e.message));
    if (deps.pullMirror) every(cfg.mirror.everyMin * 60e3, 'mirror', deps.pullMirror, log);
  }
  if (col) {
    every(60e3, 'boards', () => tickBoards(db, cfg, { http: deps.http, embedder: deps.embedder, log }), log);
    every(3600e3, 'feeds', () => tickFeeds(db, cfg, { http: deps.http, embedder: deps.embedder, log }), log);
    every(600e3, 'gov', () => tickGov(db, cfg, { http: deps.http, embedder: deps.embedder, log }), log);
    every(24 * 3600e3, 'sweep', () => sweep(db, cfg), log);
  }
  const app = makeApp(ctx);
  const srv = await listen(app, cfg.port);
  log(`Блип: ${cfg.role}, регион ${cfg.region}, нейросеть ${cfg.ai.provider}${deps.ai.available ? '' : ' (выключена)'}, порт ${cfg.port}`);
  return { ctx, srv };
}

if (import.meta.url === `file://${process.argv[1]}`) start().catch(e => { console.error(e); process.exit(1); });
