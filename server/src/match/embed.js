/* Смысловая похожесть. Резюме никуда не уходит: эмбеддинги считает своя модель на сервере
   (EMBED_PROVIDER=local, например multilingual-e5-small в text-embeddings-inference по EMBED_URL).
   Запасной вариант без модели — hash: вектор из буквенных триграмм. Он ловит общие корни на разных языках хуже модели,
   но работает сразу и бесплатно. */
import { createHash } from 'node:crypto';
import { fold } from '../catalog/normalize.js';

export function hashEmbed(text, dim = 256) {
  const v = new Float32Array(dim);
  const s = ` ${fold(text).replace(/[^\p{L}\p{N}]+/gu, ' ')} `.slice(0, 8000);
  for (let i = 0; i + 3 <= s.length; i++) {
    const g = s.slice(i, i + 3);
    if (g.trim().length < 2) continue;
    const h = createHash('md5').update(g).digest();
    const idx = h.readUInt32LE(0) % dim, sign = h[4] & 1 ? 1 : -1;
    v[idx] += sign;
  }
  return normalize(v);
}

function normalize(v) {
  let n = 0;
  for (const x of v) n += x * x;
  n = Math.sqrt(n) || 1;
  return Array.from(v, x => Math.round((x / n) * 1e4) / 1e4);
}

export function cosine(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

export function makeEmbedder(cfg) {
  if (cfg.provider === 'local' && cfg.url) {
    return {
      kind: 'local',
      async embed(texts, kind = 'passage') {
        /* e5 ждёт префиксы query: / passage: */
        const inputs = texts.map(t => `${kind}: ${String(t).slice(0, 4000)}`);
        const r = await fetch(cfg.url.replace(/\/$/, '') + '/embed', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ inputs, normalize: true, truncate: true }) });
        if (!r.ok) throw new Error(`embed ${r.status}`);
        return (await r.json()).map(v => v.map(x => Math.round(x * 1e4) / 1e4));
      },
    };
  }
  return { kind: 'hash', async embed(texts) { return texts.map(t => hashEmbed(t, cfg.dim || 256)); } };
}
