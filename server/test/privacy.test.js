/* Данные человека: то, что обещано в политике (src/legal/privacy.html, recommendations.html). */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, listen } from '../src/api/server.js';
import { deleteAccount, retention } from '../src/users/account.js';
import { upsertTelegramUser, createInvite } from '../src/users/service.js';
import { handleUpdate } from '../src/telegram/bot.js';
import { balance } from '../src/economy/ledger.js';
import { setResume } from '../src/radars/resume.js';
import { updateRadar, manualSearch, getRadar } from '../src/radars/service.js';
import { matchRadar } from '../src/match/engine.js';
import { feed } from '../src/radars/feed.js';
import { makeCtx, newUser, activeRadar, addJobs, job, daysAgo } from './helpers.js';

const ctx = await makeCtx();
const { db, cfg } = ctx;
const count = async (sql, p) => (await db.query(sql, p)).rows[0].n;
const hooks = { upsertUser: (tg, param) => upsertTelegramUser(db, cfg, tg, param), deleteAccount: id => deleteAccount(db, cfg, id) };
const sent = () => ctx.fetch.calls.filter(c => c.url.includes('/sendMessage')).map(c => JSON.parse(c.opts.body));

test('«Удалить мои данные»: стирается всё, кроме записи о покупке; повторный вход без стартовых монет', async () => {
  const u = await newUser(ctx, 5551);
  const r = await activeRadar(ctx, u.id);
  await setResume(db, cfg, ctx.deps, u.id, r.id, 'Продуктовый дизайнер, 6 лет. Figma, исследования, прототипы, дизайн-системы. Senior. Почта anna@example.com');
  await handleUpdate(db, cfg, ctx.deps.bot, { message: { from: { id: 5551 }, chat: { id: 5551 }, successful_payment: { invoice_payload: `coins:c100:${u.id}`, currency: 'XTR', total_amount: 50, telegram_payment_charge_id: 'charge-1' } } }, hooks);
  assert.equal(await balance(db, u.id), 220, '100 стартовых + 20 за резюме + 100 купленных');

  assert.deepEqual(await deleteAccount(db, cfg, u.id), { deleted: true });
  assert.equal(await count('SELECT count(*)::int AS n FROM users WHERE tg_id=5551'), 0);
  for (const t of ['radars', 'resumes', 'ledger', 'wallets', 'events']) assert.equal(await count(`SELECT count(*)::int AS n FROM ${t} WHERE user_id=$1`, [u.id]), 0, t);
  const pay = (await db.query(`SELECT user_id, stars, coins FROM payments WHERE charge_id='charge-1'`)).rows[0];
  assert.deepEqual(pay, { user_id: null, stars: 50, coins: 100 }, 'покупка осталась, но без связи с человеком');

  const again = await upsertTelegramUser(db, cfg, { id: 5551, username: 'anna' }, null);
  assert.equal(again.returning, true);
  assert.equal(await balance(db, again.user.id), 0, 'удалить и зайти заново — не способ получить ещё 100 монет');
});

test('удалённый аккаунт, пришедший по приглашению, не засчитывается другом', async () => {
  const host = await newUser(ctx, 5552);
  const gone = await newUser(ctx, 5553);
  await deleteAccount(db, cfg, gone.id);
  const inv = await createInvite(db, host.id); /* имя друга необязательное */
  const back = await upsertTelegramUser(db, cfg, { id: 5553 }, inv.startParam);
  assert.equal(back.user.invited_by, null);
  assert.equal(await count('SELECT count(*)::int AS n FROM invites WHERE joined_user_id IS NOT NULL AND user_id=$1', [host.id]), 0);
});

test('пригласивший удалил аккаунт — у друга ничего не ломается', async () => {
  const host = await newUser(ctx, 5554);
  const inv = await createInvite(db, host.id, 'Маша');
  const friend = await upsertTelegramUser(db, cfg, { id: 5555 }, inv.startParam);
  assert.equal(friend.user.invited_by, host.id);
  await deleteAccount(db, cfg, host.id);
  assert.equal((await db.query('SELECT invited_by FROM users WHERE id=$1', [friend.user.id])).rows[0].invited_by, null);
});

test('бот: /deletedata спрашивает и стирает по кнопке, /paysupport и /privacy отвечают', async () => {
  const u = await newUser(ctx, 5556);
  const before = sent().length;
  await handleUpdate(db, cfg, ctx.deps.bot, { message: { from: { id: 5556 }, chat: { id: 5556 }, text: '/deletedata' } }, hooks);
  const ask = sent()[before];
  assert.match(ask.text, /Вернуть их будет нельзя/);
  assert.equal(ask.reply_markup.inline_keyboard[0][0].callback_data, 'deletedata:yes');
  assert.equal(await count('SELECT count(*)::int AS n FROM users WHERE id=$1', [u.id]), 1, 'без нажатия ничего не стёрто');
  const r = await handleUpdate(db, cfg, ctx.deps.bot, { callback_query: { id: 'q1', from: { id: 5556 }, data: 'deletedata:yes' } }, hooks);
  assert.equal(r.deleted, true);
  assert.equal(await count('SELECT count(*)::int AS n FROM users WHERE id=$1', [u.id]), 0);

  await handleUpdate(db, cfg, ctx.deps.bot, { message: { from: { id: 1 }, chat: { id: 1 }, text: '/paysupport' } }, hooks);
  assert.match(sent().at(-1).text, /payments\.html/);
  await handleUpdate(db, cfg, ctx.deps.bot, { message: { from: { id: 1 }, chat: { id: 1 }, text: '/privacy@BlipBot' } }, hooks);
  assert.match(sent().at(-1).text, /privacy\.html[\s\S]*\/deletedata/);
});

test('API: удаление аккаунта только с подтверждением', async () => {
  const srv = await listen(makeApp(ctx), 0);
  after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const del = body => fetch(base + '/v1/me', { method: 'DELETE', headers: { authorization: 'dev 5557', 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, data: await r.json() }));
  const no = await del({});
  assert.equal(no.status, 422);
  assert.equal(no.data.error.action, 'confirm_delete');
  const yes = await del({ confirm: true });
  assert.equal(yes.data.deleted, true);
});

test('сроки: напоминание за 14 дней, удаление через 12 месяцев без входа, вакансии 90 дней, журнал 30 дней', async () => {
  const notes = [];
  const notify = async (id, text) => notes.push({ id, text });
  const now = new Date();
  const day = 864e5;
  const quiet = await newUser(ctx, 5560), back = await newUser(ctx, 5561), old = await newUser(ctx, 5562);
  await db.query('UPDATE users SET last_seen_at=$2 WHERE id=$1', [quiet.id, new Date(now - 355 * day)]);
  await db.query('UPDATE users SET last_seen_at=$2 WHERE id=$1', [back.id, new Date(now - 355 * day)]);
  await db.query('UPDATE users SET last_seen_at=$2 WHERE id=$1', [old.id, new Date(now - 400 * day)]);

  const r1 = await retention(db, cfg, { notify, now });
  assert.equal(r1.deleted, 0, 'без напоминания не удаляем, даже если срок прошёл');
  assert.deepEqual(notes.map(n => n.id).sort(), [quiet.id, back.id, old.id].sort());
  assert.match(notes[0].text, /Через 14 дней/);

  await upsertTelegramUser(db, cfg, { id: 5561 }, null); /* зашёл — срок считается заново */
  const r2 = await retention(db, cfg, { notify, now: new Date(+now + 15 * day) });
  assert.equal(r2.deleted, 2);
  assert.equal(await count('SELECT count(*)::int AS n FROM users WHERE id = ANY($1)', [[quiet.id, old.id]]), 0);
  assert.equal(await count('SELECT count(*)::int AS n FROM users WHERE id=$1', [back.id]), 1);

  const u = await newUser(ctx, 5563);
  const r = await activeRadar(ctx, u.id);
  const [a, b] = (await addJobs(ctx, [job(), job()])).ids;
  await db.query(`INSERT INTO radar_matches(radar_id, job_id, score, zone, found_at, status, status_at) VALUES
    ($1,$2,80,'high',now()-interval '100 days','new',NULL), ($1,$3,80,'high',now()-interval '100 days','applied',now()-interval '10 days')`, [r.id, a, b]);
  await db.query(`INSERT INTO events(user_id, kind, created_at) VALUES ($1,'open',now()-interval '40 days'), ($1,'open',now())`, [u.id]);
  const r3 = await retention(db, cfg, { now: new Date() });
  assert.equal(await count('SELECT count(*)::int AS n FROM radar_matches WHERE radar_id=$1', [r.id]), 1, 'с откликом 10 дней назад вакансия остаётся');
  assert.equal(await count('SELECT count(*)::int AS n FROM events WHERE user_id=$1', [u.id]), 1);
  assert.ok(r3.matches >= 1 && r3.events >= 1);
});

test('«Подбор под резюме» выключен: только введённая должность, без оценки, свежие сверху; включили — снова оценка', async () => {
  const u = await newUser(ctx, 5570);
  await addJobs(ctx, [
    job({ title: 'Product Designer', company: 'Old Co', postedAt: daysAgo(6) }),
    job({ title: 'Senior Product Designer', company: 'New Co', postedAt: daysAgo(1) }),
    job({ title: 'UX Designer', company: 'Related Co', postedAt: daysAgo(0) }),
  ]);
  const r = await activeRadar(ctx, u.id, { roles: ['Product Designer'], countries: ['DE'], formats: ['Офис', 'Гибрид', 'Удалёнка'], personalized: false });
  assert.equal(r.personalized, false);
  await setResume(db, cfg, ctx.deps, u.id, r.id, 'Продуктовый дизайнер, 6 лет. Figma, исследования, прототипы, дизайн-системы, A/B тесты. Senior.');
  const s = await manualSearch(db, cfg, ctx.deps, u.id, r.id, {});
  assert.ok(s.found >= 2);
  const cards = await feed(db, cfg, u.id, r.id);
  assert.ok(!cards.some(c => c.company === 'Related Co'), 'похожие профессии не подмешиваем');
  assert.ok(cards.every(c => c.score === null && c.match === null), 'без процентов совпадения');
  const dates = cards.map(c => new Date(c.postedAt).getTime());
  assert.deepEqual(dates, [...dates].sort((x, y) => y - x), 'свежие сверху');

  const on = await updateRadar(db, cfg, ctx.deps, u.id, r.id, { personalized: true });
  assert.equal(on.personalized, true);
  await addJobs(ctx, [job({ title: 'Lead Product Designer', company: 'Fresh Co', postedAt: daysAgo(0) })]);
  const m = await matchRadar(db, cfg, await getRadar(db, u.id, r.id));
  assert.ok(m.found >= 1 && m.matches.every(x => typeof x.score === 'number' && x.zone), 'включили — новые вакансии снова с оценкой');
  await assert.rejects(updateRadar(db, cfg, ctx.deps, u.id, r.id, { personalized: 'нет' }), e => e.code === 'bad_personalized');
});
