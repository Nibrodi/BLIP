/* Общее для тестов: сервер на PGlite в памяти, подставной fetch, генератор вакансий. */
import { loadConfig } from '../src/config.js';
import { openDb } from '../src/db/index.js';
import { buildContext } from '../src/main.js';
import { upsertJobs } from '../src/catalog/store.js';
import { upsertTelegramUser } from '../src/users/service.js';

export const BOT = '123456:TEST-TOKEN';

export function fakeFetch(handlers = {}) {
  const calls = [];
  const f = async (url, opts = {}) => {
    calls.push({ url: String(url), opts });
    for (const [pat, h] of Object.entries(handlers)) {
      if (String(url).includes(pat)) {
        const r = await h(String(url), opts);
        const status = r?.status ?? 200, body = r?.body ?? r;
        return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...(r?.headers || {}) } });
      }
    }
    if (String(url).includes('api.telegram.org')) return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }));
    return new Response('not found', { status: 404 });
  };
  f.calls = calls;
  return f;
}

export async function makeCtx({ cfg: over = {}, fetchHandlers = {}, ai = null } = {}) {
  process.env.LAUNCH_REGION = over.region || 'world';
  const cfg = loadConfig({ botToken: BOT, aiProvider: over.aiProvider || 'none', role: 'all', ...over });
  cfg.telegram.devUserId = '*';
  cfg.telegram.webhookSecret = 'hook-secret';
  cfg.mirror.secret = 'mirror-secret';
  Object.assign(cfg.limits, over.limits || {});
  Object.assign(cfg.deep, over.deep || {});
  Object.assign(cfg.rewards, over.rewards || {});
  Object.assign(cfg.mirror, over.mirror || {});
  const fetchImpl = fakeFetch(fetchHandlers);
  const db = await openDb('');
  const ctx = await buildContext(cfg, { db, fetchImpl });
  if (ai) { ctx.deps.ai = ai; }
  ctx.fetch = fetchImpl;
  return ctx;
}

export async function newUser(ctx, tgId = Math.floor(Math.random() * 1e9), startParam = null) {
  const { user } = await upsertTelegramUser(ctx.db, ctx.cfg, { id: tgId, username: 'u' + tgId, firstName: 'Тест' }, startParam);
  return user;
}

export async function setCoins(ctx, userId, n) {
  await ctx.db.query('INSERT INTO wallets(user_id, balance) VALUES ($1,$2) ON CONFLICT (user_id) DO UPDATE SET balance=$2', [userId, n]);
}

const daysAgo = d => new Date(Date.now() - d * 864e5).toISOString();
let seq = 0;
export function job(over = {}) {
  seq++;
  return {
    source: 'test', sourceRank: 1, sourceId: `t${seq}`, url: `https://jobs.example.com/${seq}`,
    title: 'Senior Product Designer', company: `Company ${seq}`,
    description: 'We are looking for a product designer with Figma, user research, prototyping and design system experience. Remote within Europe.',
    location: 'Berlin, Germany', postedAt: daysAgo(1), ...over,
  };
}
export const addJobs = (ctx, list) => upsertJobs(ctx.db, ctx.cfg, ctx.deps.embedder, list);
export { daysAgo };

/* Готовый активный радар */
export async function activeRadar(ctx, userId, patch = {}) {
  const { createRadar, activateRadar } = await import('../src/radars/service.js');
  const r = await createRadar(ctx.db, ctx.cfg, ctx.deps, userId, { roles: ['Product Designer'], countries: ['DE', 'WW'], formats: ['Удалёнка', 'Офис', 'Гибрид'], level: 'Senior', ...patch });
  const a = await activateRadar(ctx.db, ctx.cfg, userId, r.id);
  return a.radar;
}
