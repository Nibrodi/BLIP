/* Claude (зарубежная модель). Звать только из зарубежной зоны (сборщик) или при LAUNCH_REGION=world:
   из России API недоступен, оплата — через зарубежное юрлицо. Модель по умолчанию claude-opus-5-5, меняется ANTHROPIC_MODEL.
   Глубокий поиск — встроенные в API инструменты web_search и web_fetch. */
import { parseJson } from './prompts.js';

const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

export async function makeAnthropic(cfg, { client = null } = {}) {
  let c = client;
  if (!c) {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    c = new Anthropic({ timeout: cfg.ai.timeoutMs }); /* ключ из ANTHROPIC_API_KEY */
  }
  const model = cfg.ai.anthropic.model;

  /* Отказ по правилам безопасности — server-side fallback на другую модель; если отказали все, ошибка */
  async function create(params) {
    let messages = params.messages;
    let res;
    for (let i = 0; i < 6; i++) {
      res = await c.beta.messages.create({ model, betas: [FALLBACK_BETA], fallbacks: 'default', ...params, messages });
      if (res.stop_reason !== 'pause_turn') break;
      /* серверный цикл инструментов взял паузу: отправляем ответ обратно как есть, он продолжит */
      messages = [...messages, { role: 'assistant', content: res.content }];
    }
    if (res.stop_reason === 'refusal') throw Object.assign(new Error('Модель отказалась отвечать'), { code: 'refusal' });
    if (res.stop_reason === 'pause_turn') throw new Error('Поиск не закончился за 6 продолжений');
    return res;
  }
  const textOf = res => res.content.filter(b => b.type === 'text').map(b => b.text).join('\n');

  return {
    name: 'anthropic', available: true, nativeWeb: true,
    async completeJson({ system, user, schema, maxTokens = 4000, effort = cfg.ai.anthropic.effort }) {
      const res = await create({
        max_tokens: maxTokens, system, messages: [{ role: 'user', content: user }],
        output_config: { effort, ...(schema ? { format: { type: 'json_schema', schema } } : {}) },
      });
      return { data: parseJson(textOf(res)), usage: res.usage };
    },
    async webJson({ system, user, maxSearches = 20, maxTokens = 32000 }) {
      const res = await create({
        max_tokens: maxTokens, system, messages: [{ role: 'user', content: user }],
        output_config: { effort: cfg.ai.anthropic.deepEffort },
        tools: [
          { type: 'web_search_20260318', name: 'web_search', max_uses: maxSearches },
          { type: 'web_fetch_20260318', name: 'web_fetch', max_uses: 30 },
        ],
      });
      const searches = res.usage?.server_tool_use?.web_search_requests || 0;
      return { data: parseJson(textOf(res)), usage: res.usage, searches };
    },
  };
}
