/* Нейросеть за общим интерфейсом: выбор настройкой, продолжение после pause_turn, отказ, российская цепочка без нейросети в поиске. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../src/config.js';
import { makeAnthropic } from '../src/ai/anthropic.js';
import { wrap, makeAi } from '../src/ai/index.js';
import { makeYandex } from '../src/ai/russian.js';
import { translateRole } from '../src/occupations/classify.js';
import { parseJson } from '../src/ai/prompts.js';
import { makeCtx } from './helpers.js';

test('выбор нейросети и региона — настройкой', () => {
  assert.equal(loadConfig({ region: 'ru', aiProvider: 'auto' }).ai.provider, 'yandex');
  assert.equal(loadConfig({ region: 'world', aiProvider: 'auto' }).ai.provider, 'anthropic');
  const ruForeign = loadConfig({ region: 'ru', aiProvider: 'anthropic' });
  assert.equal(ruForeign.ai.foreign, true);
  assert.equal(ruForeign.ai.sendResume, false, 'с российского сервера резюме в зарубежную модель не уходит');
  assert.equal(loadConfig({ region: 'ru', aiProvider: 'gigachat' }).ai.sendResume, true);
  assert.throws(() => loadConfig({ region: 'mars' }));
});

test('Claude: глубокий поиск продолжает после pause_turn и возвращает JSON', async () => {
  const cfg = loadConfig({ region: 'world', aiProvider: 'anthropic' });
  const sent = [];
  const client = { beta: { messages: { create: async p => {
    sent.push(p);
    if (sent.length === 1) return { stop_reason: 'pause_turn', content: [{ type: 'server_tool_use', id: 's1', name: 'web_search', input: {} }] };
    return { stop_reason: 'end_turn', content: [{ type: 'text', text: '```json\n{"jobs":[{"title":"Florist","company":"A","url":"https://a.cy/1","posted":"2026-12-07"}],"boards":[]}\n```' }], usage: { input_tokens: 1000, output_tokens: 200, server_tool_use: { web_search_requests: 4 } } };
  } } } };
  const m = await makeAnthropic(cfg, { client });
  const ai = wrap(cfg, m, {});
  const r = await ai.deepSearch({ titles: ['Florist'], country: 'CY' });
  assert.equal(r.jobs[0].title, 'Florist');
  assert.equal(r.searches, 4);
  assert.equal(sent.length, 2);
  assert.equal(sent[1].messages.at(-1).role, 'assistant', 'ответ с паузой отправлен обратно как есть');
  assert.equal(sent[0].model, 'claude-opus-5-5');
  assert.equal(sent[0].fallbacks, 'default');
  assert.ok(sent[0].tools.some(t => t.type === 'web_search_20260318'));
});

test('Claude: отказ модели — понятная ошибка, а не пустой ответ', async () => {
  const cfg = loadConfig({ region: 'world', aiProvider: 'anthropic' });
  const client = { beta: { messages: { create: async () => ({ stop_reason: 'refusal', content: [] }) } } };
  const m = await makeAnthropic(cfg, { client });
  await assert.rejects(m.completeJson({ system: 's', user: 'u' }), e => e.code === 'refusal');
});

test('YandexGPT: запрос в нужном виде, ответ разбирается', async () => {
  const cfg = loadConfig({ region: 'ru', aiProvider: 'yandex' });
  cfg.ai.yandex.apiKey = 'k'; cfg.ai.yandex.folderId = 'f';
  let body;
  const m = makeYandex(cfg, { fetchImpl: async (url, o) => { body = JSON.parse(o.body); return new Response(JSON.stringify({ result: { alternatives: [{ message: { text: '{"occupation_key":"florist","titles":{"en":["Florist"]}}' } }] } })); } });
  const r = await m.completeJson({ system: 'x', user: 'y' });
  assert.equal(r.data.occupation_key, 'florist');
  assert.equal(body.modelUri, 'gpt://f/yandexgpt-lite/latest');
});

test('неизвестная должность переводится один раз и запоминается для всех', async () => {
  const ctx = await makeCtx();
  let n = 0;
  const ai = { available: true, translateRole: async () => { n++; return { occupation_key: 'florist', titles: { en: ['Flower Designer'], de: ['Blumenbinderin'], ru: [] } }; } };
  const a = await translateRole(ctx.db, ai, 'Оформитель букетов');
  const b = await translateRole(ctx.db, ai, 'оформитель  букетов');
  assert.equal(a.key, 'florist');
  assert.deepEqual(b.titles.de, ['Blumenbinderin']);
  assert.equal(n, 1);
  /* нейросети нет — радар всё равно ищет по словам должности */
  const c = await translateRole(ctx.db, { available: false }, 'Кондитер-шоколатье');
  assert.deepEqual(c.titles, { xx: ['Кондитер-шоколатье'] });
});

test('без ключей нейросеть выключена, сервер не падает', async () => {
  const cfg = loadConfig({ region: 'ru', aiProvider: 'yandex' });
  const ai = await makeAi(cfg, {});
  assert.equal(ai.available, false);
  assert.equal(ai.canDeep, false);
});

test('JSON из ответа модели в любом обрамлении', () => {
  assert.deepEqual(parseJson('{"a":1}'), { a: 1 });
  assert.deepEqual(parseJson('Вот: ```json\n{"a":2}\n``` готово'), { a: 2 });
  assert.deepEqual(parseJson('Ответ {"a":3} конец'), { a: 3 });
  assert.throws(() => parseJson('нет'));
});
