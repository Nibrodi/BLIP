/* Нейросеть за одним интерфейсом. Какая — решает настройка AI_PROVIDER (config.js), код поиска от неё не зависит.
   Методы: translateRole, explain, deepSearch. Если нейросети нет (none или ключей нет), available=false,
   и сервер работает без неё: перевод должностей из словаря, «почему подходит» по правилам, глубокий поиск выключен. */
import { TRANSLATE_SYSTEM, TRANSLATE_SCHEMA, translateUser, DEEP_SYSTEM, deepUser, EXTRACT_SYSTEM, EXPLAIN_SYSTEM, explainUser } from './prompts.js';
import { makeAnthropic } from './anthropic.js';
import { makeYandex, makeGigaChat, makeYandexSearch } from './russian.js';
import { jobPostingsFromHtml } from '../catalog/jsonld.js';
import { htmlToText } from '../catalog/normalize.js';
import { langsFor } from '../occupations/classify.js';
import { COUNTRIES } from '../catalog/geo.js';

const LANGS = ['en', 'de', 'fr', 'es', 'sv', 'nb', 'pl', 'ru'];

export async function makeAi(cfg, { http, fetchImpl = fetch, anthropicClient } = {}) {
  let m = { name: 'none', available: false };
  try {
    if (cfg.ai.provider === 'anthropic') m = await makeAnthropic(cfg, { client: anthropicClient });
    else if (cfg.ai.provider === 'yandex') m = makeYandex(cfg, { fetchImpl });
    else if (cfg.ai.provider === 'gigachat') m = makeGigaChat(cfg, { fetchImpl });
  } catch (e) { m = { name: cfg.ai.provider, available: false, error: e.message }; }
  const search = makeYandexSearch(cfg, { fetchImpl });
  return wrap(cfg, m, { http, search });
}

export function wrap(cfg, m, { http, search }) {
  return {
    name: m.name, available: !!m.available, foreign: cfg.ai.foreign, raw: m,
    canDeep: !!m.available && (m.nativeWeb || search?.available),

    async translateRole({ role, occupations }) {
      const { data } = await m.completeJson({ system: TRANSLATE_SYSTEM, user: translateUser(role, occupations, LANGS), schema: TRANSLATE_SCHEMA, maxTokens: 1500 });
      return data;
    },

    /* Короткое «почему подходит» для лучших вакансий. Сюда попадают только навыки и должность, без имени и контактов. */
    async explain({ job, profile }) {
      const { data } = await m.completeJson({ system: EXPLAIN_SYSTEM, user: explainUser({ job, profile }), maxTokens: 400 });
      return { why: String(data.why || '').slice(0, 120), missing: String(data.missing || '').slice(0, 100) };
    },

    /* Глубокий поиск по одной профессии в одной стране. Возвращает сырые вакансии и найденные доски. */
    async deepSearch({ titles, country, exclude = [] }) {
      const langs = langsFor([country]).concat('ru').filter((x, i, a) => a.indexOf(x) === i);
      const countryName = COUNTRIES[country]?.[0] || country;
      if (m.nativeWeb) {
        const { data, usage, searches } = await m.webJson({ system: DEEP_SYSTEM, user: deepUser({ titles, countryName, country, langs, exclude }), maxSearches: cfg.deep.maxQueries });
        return { jobs: (data.jobs || []).map(j => ({ ...j, postedAt: j.posted })), boards: data.boards || [], usage, searches };
      }
      if (!search?.available) throw Object.assign(new Error('Для глубокого поиска нужен Yandex Search API'), { code: 'no_search' });
      /* Поисковик → страницы → разметка JobPosting → модель только для страниц без разметки */
      const queries = [];
      for (const t of titles.slice(0, 4)) queries.push(`${t} ${countryName} вакансия`, `${t} job ${countryName}`);
      const urls = new Set();
      for (const q of queries.slice(0, cfg.deep.maxQueries)) for (const u of await search.search(q, { region: country === 'RU' ? 'RU' : 'COM' }).catch(() => [])) urls.add(u);
      const jobs = [], boards = [];
      let llmCalls = 0;
      for (const url of [...urls].slice(0, 40)) {
        try {
          const { data: html } = await http.get(url, { json: false });
          const found = jobPostingsFromHtml(html, url);
          if (found.length) { jobs.push(...found); continue; }
          if (llmCalls >= 10) continue;
          llmCalls++;
          const { data } = await m.completeJson({ system: EXTRACT_SYSTEM, user: htmlToText(html).slice(0, 12000), maxTokens: 800 });
          if (data.isJob) jobs.push({ ...data, url, postedAt: data.posted });
          boards.push(url);
        } catch { /* страница не открылась — пропускаем */ }
      }
      return { jobs, boards, searches: queries.length, llmCalls };
    },
  };
}
