/* Российские модели: YandexGPT (Yandex Cloud Foundation Models) и GigaChat (Сбер).
   Своего веб-поиска у них в API нет, поэтому глубокий поиск идёт так: Yandex Search API даёт ссылки,
   сервер сам открывает страницы и читает разметку JobPosting, модель нужна только для страниц без разметки.
   Адреса и форматы — по документации на декабрь 2026, перед запуском сверить. GigaChat требует сертификат
   НУЦ Минцифры: NODE_EXTRA_CA_CERTS=/путь/russian_trusted_root_ca.pem. */
import { randomUUID } from 'node:crypto';
import { parseJson } from './prompts.js';

export function makeYandex(cfg, { fetchImpl = fetch } = {}) {
  const y = cfg.ai.yandex;
  const available = !!(y.apiKey && y.folderId);
  return {
    name: 'yandex', available, nativeWeb: false,
    async completeJson({ system, user, maxTokens = 2000 }) {
      const r = await fetchImpl('https://llm.api.cloud.yandex.net/foundationModels/v1/completion', {
        method: 'POST', signal: AbortSignal.timeout(cfg.ai.timeoutMs),
        headers: { authorization: `Api-Key ${y.apiKey}`, 'x-folder-id': y.folderId, 'content-type': 'application/json' },
        body: JSON.stringify({
          modelUri: `gpt://${y.folderId}/${y.model}`,
          completionOptions: { stream: false, temperature: 0.1, maxTokens: String(maxTokens) },
          messages: [{ role: 'system', text: system + '\nОтвечай только JSON.' }, { role: 'user', text: user }],
        }),
      });
      if (!r.ok) throw new Error(`yandexgpt ${r.status}`);
      const d = await r.json();
      return { data: parseJson(d.result?.alternatives?.[0]?.message?.text), usage: d.result?.usage };
    },
  };
}

export function makeGigaChat(cfg, { fetchImpl = fetch } = {}) {
  const g = cfg.ai.gigachat;
  let token = null, until = 0;
  async function auth() {
    if (token && Date.now() < until - 60e3) return token;
    const r = await fetchImpl('https://ngw.devices.sberbank.ru:9443/api/v2/oauth', {
      method: 'POST', signal: AbortSignal.timeout(30000),
      headers: { authorization: `Basic ${g.authKey}`, RqUID: randomUUID(), 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: `scope=${encodeURIComponent(g.scope)}`,
    });
    if (!r.ok) throw new Error(`gigachat auth ${r.status}`);
    const d = await r.json();
    token = d.access_token; until = Number(d.expires_at) || Date.now() + 25 * 60e3;
    return token;
  }
  return {
    name: 'gigachat', available: !!g.authKey, nativeWeb: false,
    async completeJson({ system, user, maxTokens = 2000 }) {
      const r = await fetchImpl('https://gigachat.devices.sberbank.ru/api/v1/chat/completions', {
        method: 'POST', signal: AbortSignal.timeout(cfg.ai.timeoutMs),
        headers: { authorization: `Bearer ${await auth()}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model: g.model, temperature: 0.1, max_tokens: maxTokens, messages: [{ role: 'system', content: system + '\nОтвечай только JSON.' }, { role: 'user', content: user }] }),
      });
      if (!r.ok) throw new Error(`gigachat ${r.status}`);
      const d = await r.json();
      return { data: parseJson(d.choices?.[0]?.message?.content), usage: d.usage };
    },
  };
}

/* Yandex Search API v2: ссылки по запросу. Ответ — XML в base64 (rawData). */
export function makeYandexSearch(cfg, { fetchImpl = fetch } = {}) {
  const y = cfg.ai.yandex;
  return {
    available: !!(y.apiKey && y.folderId),
    async search(query, { region = 'COM' } = {}) {
      const r = await fetchImpl(y.searchUrl, {
        method: 'POST', signal: AbortSignal.timeout(30000),
        headers: { authorization: `Api-Key ${y.apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ query: { searchType: region === 'RU' ? 'SEARCH_TYPE_RU' : 'SEARCH_TYPE_COM', queryText: query }, folderId: y.folderId, responseFormat: 'FORMAT_XML', groupSpec: { groupsOnPage: '20' } }),
      });
      if (!r.ok) throw new Error(`yandex search ${r.status}`);
      const d = await r.json();
      const xml = Buffer.from(d.rawData || '', 'base64').toString('utf8');
      return [...xml.matchAll(/<url>([^<]+)<\/url>/g)].map(m => m[1].replace(/&amp;/g, '&'));
    },
  };
}
