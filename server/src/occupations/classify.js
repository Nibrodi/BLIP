/* Профессии: название вакансии или должность из радара → ключ профессии.
   Florist, Fleuriste, Blumenbinder и «флорист» дают один ключ, поэтому радар на русском находит вакансии на любом языке. */
import { OCCUPATIONS } from '../../data/occupations.seed.js';
import { normText, normTitle } from '../catalog/normalize.js';
import { ure } from '../util/re.js';

const LEVEL_WORDS = ure(/\b(senior|sr|junior|jr|middle|mid|lead|principal|staff|head of|head|chief|intern|trainee|старшии|младшии|ведущии|главныи|старшая|ведущая|младшая|главная|стажер|руководитель|лид|tech|team|ii|iii|iv|i)\b/g);
export const coreTitle = s => normTitle(s).replace(LEVEL_WORDS, ' ').replace(/\s+/g, ' ').trim();

export function buildIndex(occs = OCCUPATIONS) {
  const labels = [];
  const byKey = new Map();
  for (const o of occs) {
    byKey.set(o.key, o);
    for (const [lang, arr] of Object.entries(o.labels || {})) for (const l of arr) {
      const n = coreTitle(l);
      if (n) labels.push({ key: o.key, lang, label: l, norm: n, toks: new Set(n.split(' ')) });
    }
  }
  /* длинные метки первыми: «ux researcher» должно победить «researcher» */
  labels.sort((a, b) => b.norm.length - a.norm.length);
  return { labels, byKey };
}

let DEFAULT_INDEX = null;
export const defaultIndex = () => (DEFAULT_INDEX ??= buildIndex());

export function classify(title, index = defaultIndex()) {
  const n = coreTitle(title);
  if (!n) return null;
  const padded = ` ${n} `;
  let best = null;
  for (const l of index.labels) {
    if (n === l.norm) return { key: l.key, conf: 1, label: l.label };
    if (padded.includes(` ${l.norm} `)) {
      const conf = 0.75 + 0.2 * (l.norm.length / n.length);
      if (!best || conf > best.conf) best = { key: l.key, conf: Math.min(0.95, conf), label: l.label };
    }
  }
  if (best) return best;
  /* немецкие сложные слова и окончания: Softwareentwicklerin ⊃ softwareentwickler */
  for (const l of index.labels) {
    if (l.norm.length >= 6 && !l.norm.includes(' ') && n.split(' ').some(w => w.startsWith(l.norm) && w.length - l.norm.length <= 3)) return { key: l.key, conf: 0.8, label: l.label };
  }
  const toks = n.split(' ');
  for (const l of index.labels) {
    if (l.toks.size < 2) continue;
    const common = toks.filter(t => l.toks.has(t)).length;
    const j = common / (l.toks.size + toks.length - common);
    if (j >= 0.5 && (!best || j > best.conf)) best = { key: l.key, conf: j * 0.8, label: l.label };
  }
  return best;
}

/* Языки стран: на них радар ищет названия должности */
export const COUNTRY_LANGS = { DE: ['de'], AT: ['de'], CH: ['de', 'fr'], FR: ['fr'], BE: ['fr', 'nl'], ES: ['es'], MX: ['es'], AR: ['es'], CO: ['es'], CL: ['es'], SE: ['sv'], NO: ['nb'], PL: ['pl'], RU: ['ru'], KZ: ['ru'], UZ: ['ru'], AM: ['ru'], GE: ['ru'], RS: ['en'], ME: ['en'] };
export function langsFor(countries) {
  const s = new Set(['en']);
  for (const c of countries || []) for (const l of COUNTRY_LANGS[c] || []) s.add(l);
  return [...s];
}

/* Должность радара → профессия и названия для поиска. Сначала словарь, потом общая память переводов, потом нейросеть. */
export async function translateRole(db, ai, role, { index = defaultIndex() } = {}) {
  const norm = normText(role).slice(0, 120);
  if (!norm) return null;
  const cached = await db.query('SELECT occupation_key, titles, source FROM role_translations WHERE norm=$1', [norm]);
  if (cached.rows[0]) return { key: cached.rows[0].occupation_key, titles: cached.rows[0].titles, source: cached.rows[0].source };
  const hit = classify(role, index);
  let key = null, titles = {}, source = 'seed';
  if (hit && hit.conf >= 0.75) {
    key = hit.key;
    titles = index.byKey.get(key).labels;
  } else if (ai && (ai.available || ai.canTranslate)) {
    try {
      const r = await ai.translateRole({ role, occupations: [...index.byKey.values()].map(o => ({ key: o.key, en: o.labels.en?.[0] })) });
      key = r.occupation_key && index.byKey.has(r.occupation_key) ? r.occupation_key : null;
      titles = sanitizeTitles(r.titles);
      if (!titles.en?.length && key) titles = index.byKey.get(key).labels;
      source = 'ai';
    } catch { /* нейросеть недоступна: ищем по словам должности, перевод попробуем в следующий раз */
      return { key: hit?.key || null, titles: { xx: [role] }, source: 'raw' };
    }
  } else {
    return { key: hit?.key || null, titles: { xx: [role] }, source: 'raw' };
  }
  await db.query(`INSERT INTO role_translations(norm, occupation_key, titles, source) VALUES ($1,$2,$3,$4) ON CONFLICT (norm) DO NOTHING`,
    [norm, key, JSON.stringify(titles), source]);
  return { key, titles, source };
}

function sanitizeTitles(t) {
  const out = {};
  for (const [lang, arr] of Object.entries(t || {})) {
    if (!/^[a-z]{2}$/.test(lang) || !Array.isArray(arr)) continue;
    out[lang] = arr.filter(x => typeof x === 'string' && x.length <= 80).slice(0, 5);
  }
  return out;
}

export async function seedOccupations(db, occs = OCCUPATIONS) {
  for (const o of occs) {
    await db.query(`INSERT INTO occupations(key, isco, labels, skills, related) VALUES ($1,$2,$3,$4,$5)
      ON CONFLICT (key) DO UPDATE SET isco=EXCLUDED.isco, labels=EXCLUDED.labels, skills=EXCLUDED.skills, related=EXCLUDED.related`,
    [o.key, o.isco, JSON.stringify(o.labels), o.skills || [], o.related || []]);
  }
}
