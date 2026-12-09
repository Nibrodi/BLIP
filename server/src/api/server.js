/* HTTP API для миниапа. Без фреймворка: node:http и маленький роутер.
   Вход — заголовок Authorization: tma <initData> (проверка подписи Telegram на каждом запросе).
   Платные и создающие запросы принимают Idempotency-Key: повтор с тем же ключом вернёт тот же ответ, монеты не спишутся дважды. */
import http from 'node:http';
import { checkInitData, AuthError } from '../auth/telegram.js';
import { AppError, bad, notFound } from '../errors.js';
import * as radars from '../radars/service.js';
import { feed, react } from '../radars/feed.js';
import { setResume, deleteResumes } from '../radars/resume.js';
import { importPrototype } from '../radars/legacy.js';
import * as users from '../users/service.js';
import { deleteAccount } from '../users/account.js';
import { history, balance } from '../economy/ledger.js';
import { gameReward, checkAchievements } from '../economy/rewards.js';
import { coverLetter, resumeReview } from '../ai/assist.js';
import { handleUpdate } from '../telegram/bot.js';
import { changesSince, verify } from '../catalog/mirror.js';
import { runDeepSearch } from '../deep/service.js';
import { translateRole } from '../occupations/classify.js';

export function makeApp(ctx) {
  const { db, cfg } = ctx;
  const routes = [];
  const add = (method, path, opts, fn) => {
    const keys = [];
    const re = new RegExp('^' + path.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
    routes.push({ method, re, keys, fn: fn || opts, opts: fn ? opts : {} });
  };
  const deps = ctx.deps;

  /* ===== служебное ===== */
  add('GET', '/health', { auth: false }, async () => ({ ok: true, role: cfg.role, region: cfg.region, ai: cfg.ai.provider }));

  /* ===== человек ===== */
  add('GET', '/v1/me', async ({ user }) => ({ ...(await users.me(db, cfg, user.id)), radars: await radars.listRadars(db, cfg, user.id) }));
  add('PATCH', '/v1/me', async ({ user, body }) => {
    if (body.tz) await users.setTimezone(db, cfg, user.id, body.tz);
    await users.setProfile(db, user.id, { homeCountry: body.homeCountry, onboarded: body.onboarded });
    return users.me(db, cfg, user.id);
  });
  add('DELETE', '/v1/me/resumes', async ({ user }) => deleteResumes(db, user.id));
  /* «Удалить мои данные»: стирает всё, кроме записей о покупках. Нужно подтверждение, чтобы не стереть случайным запросом. */
  add('DELETE', '/v1/me', async ({ user, body }) => {
    if (body.confirm !== true) throw bad('need_confirm', 'Подтверди удаление: вернуть данные будет нельзя', { action: 'confirm_delete' });
    return deleteAccount(db, cfg, user.id);
  });

  /* ===== радары ===== */
  add('GET', '/v1/radars', async ({ user }) => radars.listRadars(db, cfg, user.id));
  add('POST', '/v1/radars', { idem: true }, async ({ user, body }) => radars.createRadar(db, cfg, deps, user.id, body));
  add('PATCH', '/v1/radars/:id', async ({ user, body, p }) => radars.updateRadar(db, cfg, deps, user.id, p.id, body));
  add('POST', '/v1/radars/:id/activate', { idem: true }, async ({ user, p }) => radars.activateRadar(db, cfg, user.id, p.id));
  add('DELETE', '/v1/radars/:id', async ({ user, p }) => radars.deleteRadar(db, cfg, user.id, p.id));
  add('POST', '/v1/radars/:id/restore', { idem: true }, async ({ user, p }) => radars.restoreRadar(db, cfg, user.id, p.id));
  add('POST', '/v1/radars/:id/pause', async ({ user, p, body }) => radars.setPaused(db, user.id, p.id, body.paused !== false));
  add('PUT', '/v1/radars/order', async ({ user, body }) => radars.reorder(db, user.id, body.ids));
  add('PUT', '/v1/radars/:id/schedule', async ({ user, p, body }) => radars.setSchedule(db, cfg, user.id, p.id, body.hours));
  add('PUT', '/v1/radars/:id/resume', async ({ user, p, body }) => setResume(db, cfg, deps, user.id, p.id, body.text));
  add('POST', '/v1/radars/:id/search', { idem: true }, async ({ user, p, body }) => radars.manualSearch(db, cfg, deps, user.id, p.id, { boost: !!body.boost }));
  add('GET', '/v1/radars/:id/feed', async ({ user, p, q }) => feed(db, cfg, user.id, p.id, { archived: q.get('archived') === '1' }));
  add('GET', '/v1/radars/:id/deep', async ({ user, p }) => deps.deep.offer(user.id, await radars.getRadar(db, user.id, p.id)));
  add('POST', '/v1/radars/:id/deep', { idem: true }, async ({ user, p }) => deps.deep.request(user.id, p.id));
  add('POST', '/v1/radars/:id/review', { idem: true }, async ({ user, p, idemKey }) => resumeReview(db, cfg, deps.ai, user.id, await radars.getRadar(db, user.id, p.id), idemKey));
  add('POST', '/v1/import/prototype', { idem: true }, async ({ user, body }) => importPrototype(db, cfg, deps, user.id, body.profile));

  /* ===== вакансии ===== */
  add('POST', '/v1/matches/:id/react', async ({ user, p, body }) => react(db, cfg, deps, user.id, Number(p.id), body));
  add('POST', '/v1/matches/:id/letter', { idem: true }, async ({ user, p, idemKey }) => coverLetter(db, cfg, deps.ai, user.id, Number(p.id), idemKey));

  /* ===== монеты, магазин, игры, друзья ===== */
  add('GET', '/v1/wallet', async ({ user }) => ({ balance: await balance(db, user.id), history: await history(db, user.id) }));
  add('POST', '/v1/shop/buy', { idem: true }, async ({ user, body, idemKey }) => users.buy(db, cfg, user.id, String(body.item || ''), idemKey));
  add('POST', '/v1/shop/stars', async ({ user, body }) => {
    const link = await deps.bot?.invoiceLink(user.id, String(body.pack || ''));
    if (!link) throw bad('bad_pack', 'Такой пачки монет нет');
    return { link };
  });
  add('POST', '/v1/games/reward', async ({ user, body }) => db.tx(async t => {
    const r = await gameReward(t, cfg, user.id, Number(body.runId), body.hits);
    return { coins: r.applied ? r.entry.delta : 0, reason: r.reason, toNext: r.toNext, balance: r.balance };
  }));
  add('GET', '/v1/invites', async ({ user }) => users.listInvites(db, user.id));
  add('POST', '/v1/invites', { idem: true }, async ({ user, body }) => users.createInvite(db, user.id, body.name));
  add('DELETE', '/v1/invites/:code', async ({ user, p }) => users.deleteInvite(db, user.id, p.code));
  add('GET', '/v1/achievements', async ({ user }) => db.tx(async t => ({ got: await checkAchievements(t, user.id) })));

  /* ===== Telegram ===== */
  add('POST', '/telegram/webhook', { auth: false }, async ({ body, headers }) => {
    if (!cfg.telegram.webhookSecret || headers['x-telegram-bot-api-secret-token'] !== cfg.telegram.webhookSecret) throw new AppError(403, 'forbidden', 'Нет доступа');
    return handleUpdate(db, cfg, deps.bot, body, { upsertUser: (tg, param) => users.upsertTelegramUser(db, cfg, tg, param), deleteAccount: id => deleteAccount(db, cfg, id) });
  });

  /* ===== мост между зонами (только для сервера Блипа, подпись общим секретом) ===== */
  add('POST', '/internal/catalog/changes', { auth: false, signed: true }, async ({ body }) => changesSince(db, Number(body.since) || 0));
  add('POST', '/internal/deep', { auth: false, signed: true }, async ({ body }) =>
    runDeepSearch(db, cfg, deps, { titles: (body.titles || []).slice(0, 8).map(String), country: String(body.country || 'WW'), exclude: (body.exclude || []).slice(0, 40).map(String), occupation: body.occupation ? String(body.occupation) : null }));
  add('POST', '/internal/translate', { auth: false, signed: true }, async ({ body }) => translateRole(db, deps.ai, String(body.role || '').slice(0, 120)));

  /* ===== обработка запроса ===== */
  const buckets = new Map();
  function rateLimit(key, perMin) {
    const now = Date.now(), b = buckets.get(key) || { n: 0, at: now };
    if (now - b.at > 60e3) { b.n = 0; b.at = now; }
    b.n++; buckets.set(key, b);
    if (buckets.size > 50000) buckets.clear();
    return b.n <= perMin;
  }

  async function auth(req) {
    const h = String(req.headers.authorization || '');
    if (h.startsWith('tma ')) {
      const d = checkInitData(h.slice(4), cfg.telegram.botToken, { maxAgeSec: cfg.telegram.initDataMaxAgeSec });
      if (d.user.isBot) throw new AuthError('bot', 'Боты не могут пользоваться Блипом');
      const { user } = await users.upsertTelegramUser(db, cfg, d.user, d.startParam);
      if (user.banned) throw new AppError(403, 'banned', 'Доступ закрыт');
      return user;
    }
    if (h.startsWith('dev ') && cfg.telegram.devUserId && cfg.env !== 'production') {
      const id = Number(h.slice(4));
      if (cfg.telegram.devUserId !== '*' && String(id) !== cfg.telegram.devUserId) throw new AuthError('bad_dev', 'Не тот тестовый пользователь');
      return (await users.upsertTelegramUser(db, cfg, { id, username: 'dev', firstName: 'Dev' }, null)).user;
    }
    throw new AuthError('no_auth', 'Открой Блип из Telegram');
  }

  async function handle(req, res) {
    const url = new URL(req.url, 'http://x');
    const origin = req.headers.origin;
    const cors = origin && cfg.corsOrigins.some(o => o === '*' || o === origin) ? { 'access-control-allow-origin': origin, vary: 'origin', 'access-control-allow-headers': 'authorization, content-type, idempotency-key', 'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE' } : {};
    const send = (status, data) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors }); res.end(JSON.stringify(data)); };
    if (req.method === 'OPTIONS') return send(204, {});
    let route, m;
    for (const r of routes) if (r.method === req.method && (m = r.re.exec(url.pathname))) { route = r; break; }
    try {
      if (!route) throw notFound('Нет такого адреса');
      const raw = await readBody(req, 256 * 1024);
      let body = {};
      if (raw) { try { body = JSON.parse(raw); } catch { throw bad('bad_json', 'Тело запроса — не JSON'); } }
      if (route.opts.signed && !verify(cfg.mirror.secret, raw, req.headers['x-blip-sig'])) throw new AppError(403, 'forbidden', 'Нет доступа');
      const ip = req.headers['x-real-ip'] || req.socket.remoteAddress;
      if (!rateLimit('ip:' + ip, 600)) throw new AppError(429, 'rate', 'Слишком часто, подожди минуту');
      const user = route.opts.auth === false ? null : await auth(req);
      if (user && !rateLimit('u:' + user.id, 120)) throw new AppError(429, 'rate', 'Слишком часто, подожди минуту');
      const p = Object.fromEntries(route.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      let idemKey = null;
      if (route.opts.idem) {
        idemKey = String(req.headers['idempotency-key'] || '').slice(0, 80);
        if (!/^[\w-]{8,80}$/.test(idemKey)) throw bad('need_idempotency_key', 'Нужен заголовок Idempotency-Key (8–80 символов)');
        const prev = (await db.query('SELECT status, body FROM idempotency WHERE user_id=$1 AND key=$2', [user.id, `${route.method} ${url.pathname} ${idemKey}`])).rows[0];
        if (prev) return send(prev.status, prev.body);
      }
      let status = 200, out;
      try { out = await route.fn({ user, body, p, q: url.searchParams, headers: req.headers, idemKey }); }
      catch (e) { if (!(e instanceof AppError) || e.status >= 500 || !idemKey) throw e; status = e.status; out = errBody(e); }
      if (idemKey) await db.query('INSERT INTO idempotency(user_id, key, status, body) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING', [user.id, `${route.method} ${url.pathname} ${idemKey}`, status, JSON.stringify(out ?? null)]);
      send(status, out ?? null);
    } catch (e) {
      if (e instanceof AppError || e instanceof AuthError) return send(e.status, errBody(e));
      ctx.log?.('error', req.method, url.pathname, e.stack || e.message);
      send(500, { error: { code: 'server', message: 'Что-то сломалось на сервере. Мы уже чиним' } });
    }
  }
  return { handle, routes };
}

const errBody = e => ({ error: { code: e.code, message: e.message, ...(e.extra || {}) } });

function readBody(req, max) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > max) { reject(new AppError(413, 'too_big', 'Слишком большой запрос')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export function listen(app, port) {
  const srv = http.createServer((req, res) => app.handle(req, res));
  return new Promise(r => srv.listen(port, () => r(srv)));
}
