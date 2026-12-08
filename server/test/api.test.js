/* HTTP целиком: вход через initData, идемпотентность, ошибки с подсказкой, вебхук оплаты звёздами, подпись моста. */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, listen } from '../src/api/server.js';
import { signInitData } from '../src/auth/telegram.js';
import { sign } from '../src/catalog/mirror.js';
import { PACKS } from '../src/telegram/bot.js';
import { makeCtx, addJobs, job, BOT } from './helpers.js';

const ctx = await makeCtx();
const srv = await listen(makeApp(ctx), 0);
const base = `http://127.0.0.1:${srv.address().port}`;
after(() => srv.close());

const tma = (id, extra = {}) => 'tma ' + signInitData({ auth_date: Math.floor(Date.now() / 1000), user: { id, first_name: 'Катя' }, ...extra }, BOT);
async function call(method, path, { auth = tma(777), body, idem, headers = {} } = {}) {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(auth ? { authorization: auth } : {}), ...(idem ? { 'idempotency-key': idem } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, data: await r.json() };
}

test('без Telegram не пускает, с подписью — заводит человека со стартовыми монетами', async () => {
  assert.equal((await call('GET', '/v1/me', { auth: null })).data.error.code, 'no_auth');
  assert.equal((await call('GET', '/v1/me', { auth: 'tma user=1&hash=00' })).status, 401);
  const me = await call('GET', '/v1/me');
  assert.equal(me.status, 200);
  assert.equal(me.data.balance, ctx.cfg.rewards.start);
  assert.equal(me.data.limits.radarMax, 10);
});

test('полный путь: радар → настройка → поиск → лента → реакция; повтор запроса с тем же ключом не дублирует', async () => {
  await addJobs(ctx, [job({ title: 'Product Designer', company: 'Api Co', description: 'Figma prototyping' })]);
  const c1 = await call('POST', '/v1/radars', { body: { roles: ['Product Designer'] }, idem: 'create-0001' });
  assert.equal(c1.status, 200);
  assert.equal(c1.data.state, 'draft');
  const c2 = await call('POST', '/v1/radars', { body: { roles: ['Product Designer'] }, idem: 'create-0001' });
  assert.deepEqual(c2.data, c1.data);
  const id = c1.data.id;
  const noCountries = await call('POST', `/v1/radars/${id}/activate`, { idem: 'act-00001' });
  assert.equal(noCountries.status, 422);
  assert.equal(noCountries.data.error.missing[0].field, 'countries');
  await call('PATCH', `/v1/radars/${id}`, { body: { countries: ['Германия'], formats: ['Удалёнка', 'Офис'] } });
  const act = await call('POST', `/v1/radars/${id}/activate`, { idem: 'act-00002' });
  assert.equal(act.data.radar.state, 'active');
  const s = await call('POST', `/v1/radars/${id}/search`, { body: {}, idem: 'search-0001' });
  assert.equal(s.data.found, 1);
  const s2 = await call('POST', `/v1/radars/${id}/search`, { body: {}, idem: 'search-0002' });
  assert.equal(s2.status, 429);
  assert.equal(s2.data.error.code, 'cooldown');
  assert.ok(s2.data.error.nextAt);
  const f = await call('GET', `/v1/radars/${id}/feed`);
  assert.equal(f.data[0].company, 'Api Co');
  const re = await call('POST', `/v1/matches/${f.data[0].id}/react`, { body: { action: 'fav' } });
  assert.equal(re.status, 200);
  const g = await call('POST', '/v1/games/reward', { body: { runId: s.data.runId, hits: 25 } });
  assert.equal(g.data.coins, 2);
});

test('платное без Idempotency-Key не принимаем', async () => {
  const r = await call('POST', '/v1/shop/buy', { body: { item: 'boost' } });
  assert.equal(r.data.error.code, 'need_idempotency_key');
});

test('ошибки по-русски и с тем, что делать дальше', async () => {
  const r = await call('GET', '/v1/radars/00000000-0000-0000-0000-000000000000/feed');
  assert.equal(r.status, 404);
  assert.match(r.data.error.message, /Радар не найден/);
  assert.equal((await call('GET', '/nope')).status, 404);
});

test('оплата звёздами: проверка перед оплатой и одно зачисление на один платёж', async () => {
  const me = await call('GET', '/v1/me');
  const uid = me.data.user.id, before = me.data.balance;
  const hook = (update, secret = 'hook-secret') => call('POST', '/telegram/webhook', { auth: null, body: update, headers: { 'x-telegram-bot-api-secret-token': secret } });
  assert.equal((await hook({}, 'wrong')).status, 403);
  const pre = await hook({ pre_checkout_query: { id: 'q1', from: { id: 777 }, currency: 'XTR', total_amount: PACKS.c100.stars, invoice_payload: `coins:c100:${uid}` } });
  assert.equal(pre.data.preCheckout, true);
  const bad = await hook({ pre_checkout_query: { id: 'q2', from: { id: 777 }, currency: 'XTR', total_amount: 1, invoice_payload: `coins:c100:${uid}` } });
  assert.equal(bad.data.preCheckout, false);
  const pay = { message: { chat: { id: 777 }, from: { id: 777 }, successful_payment: { currency: 'XTR', total_amount: PACKS.c100.stars, invoice_payload: `coins:c100:${uid}`, telegram_payment_charge_id: 'ch_1' } } };
  await hook(pay); await hook(pay);
  assert.equal((await call('GET', '/v1/me')).data.balance, before + 100);
});

test('мост каталога отвечает только по подписи', async () => {
  const body = JSON.stringify({ since: 0 });
  const no = await fetch(base + '/internal/catalog/changes', { method: 'POST', body });
  assert.equal(no.status, 403);
  const ok = await fetch(base + '/internal/catalog/changes', { method: 'POST', body, headers: { 'x-blip-sig': sign('mirror-secret', body) } });
  const d = await ok.json();
  assert.ok(d.jobs.length >= 1);
  assert.ok(d.next > 0);
  assert.ok(!('user_id' in d.jobs[0]), 'в мосте только вакансии');
});

test('приглашение через start_param: друг засчитывается после его первого поиска', async () => {
  const inv = await call('POST', '/v1/invites', { body: { name: 'Маша' }, idem: 'invite-001' });
  const friend = tma(888, { start_param: inv.data.startParam });
  await call('GET', '/v1/me', { auth: friend });
  const before = (await call('GET', '/v1/me')).data.balance;
  const r = await call('POST', '/v1/radars', { auth: friend, body: { roles: ['Barista'], countries: ['PT'] }, idem: 'fr-create1' });
  await call('POST', `/v1/radars/${r.data.id}/activate`, { auth: friend, idem: 'fr-activ1' });
  await call('POST', `/v1/radars/${r.data.id}/search`, { auth: friend, body: {}, idem: 'fr-search1' });
  assert.equal((await call('GET', '/v1/me')).data.balance, before + 50 + 30);
  const list = await call('GET', '/v1/invites');
  assert.equal(list.data[0].counted, true);
});
